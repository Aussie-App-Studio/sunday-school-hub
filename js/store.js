// ============================================================================
// CENTRAL APPLICATION STORE (Role, KV Sync, Config, Undo Stack, Caches)
// ============================================================================

import { DEFAULT_AGE_LABELS, DEFAULT_CONFIG } from "./config.js";
import { computeSchedule } from "./schedule-engine.js";
import { loadPref, savePref, setToastUndoHandler, showToast } from "./utils.js";

const PREF_AGE_KEY = "ssh_pref_age_v2";
const PREF_VIEW_KEY = "ssh_pref_view_v2";
const PREF_PACING_KEY = "ssh_pref_pacing_v2";
const DRAFT_KEY = "ssh_schedule_draft_v2";

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function normalizeConfig(raw) {
  const base = clone(DEFAULT_CONFIG);
  if (!raw || typeof raw !== "object") return base;
  return {
    churchName: raw.churchName || base.churchName,
    startDate: raw.startDate || base.startDate,
    startStory: Math.max(1, Math.min(104, Number(raw.startStory) || base.startStory)),
    teacherMode: raw.teacherMode === "split" ? "split" : "combined",
    ageLabels: {
      all: raw.ageLabels?.all || DEFAULT_AGE_LABELS.all,
      younger: raw.ageLabels?.younger || DEFAULT_AGE_LABELS.younger,
      older: raw.ageLabels?.older || DEFAULT_AGE_LABELS.older,
    },
    teachersList: Array.isArray(raw.teachersList) ? raw.teachersList : [],
    blockouts: Array.isArray(raw.blockouts) ? raw.blockouts : base.blockouts,
    specials: Array.isArray(raw.specials) ? raw.specials : [],
    roster: raw.roster && typeof raw.roster === "object" ? raw.roster : {},
    notes: raw.notes && typeof raw.notes === "object" ? raw.notes : {},
    craftPicks: raw.craftPicks && typeof raw.craftPicks === "object" ? raw.craftPicks : {},
    updatedAt: raw.updatedAt || null,
  };
}

class AppStore {
  constructor() {
    this.role = "parent"; // overwritten by /api/me before UI renders
    this.lessonsIndex = [];
    this.lessonCache = new Map();
    this.suppliesIndex = null;
    this.referenceData = null;
    this.config = clone(DEFAULT_CONFIG);
    this.schedule = null;
    this.liveSyncActive = false;
    this.hasUnsavedDraft = false;
    this.undoStack = [];
    this.listeners = new Set();

    // View preferences
    this.ageFilter = loadPref(PREF_AGE_KEY, ["all", "k2", "36"], "all");
    this.viewMode = loadPref(PREF_VIEW_KEY, ["grid", "legacy"], "grid");
    this.pacingMode = loadPref(PREF_PACING_KEY, ["full", "30", "45", "60"], "full");

    // Ephemeral home filters
    this.homeTab = "schedule";
    this.lastBrowseTab = "all";
    this.searchQuery = "";
    this.scheduleScope = "upcoming"; // "upcoming" | "all"
    this.scheduleTermFilter = "all";
    this.scheduleYearFilter = "all";
    this.scheduleTeacherFilter = "all";
    this.scheduleOnlyTba = false;
    this.scheduleFiltersOpen = false;
    this.termToggleOverrides = new Map();
    this.lastBrowseContext = "schedule"; // "schedule" | "volume"

    setToastUndoHandler(() => this.performUndo());
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(reason = "update") {
    for (const fn of this.listeners) {
      try {
        fn(reason);
      } catch (err) {
        console.error("Store listener error:", err);
      }
    }
  }

  isTeacher() {
    return this.role === "teacher";
  }

  isSplitMode() {
    return this.config.teacherMode === "split";
  }

  recomputeSchedule() {
    this.schedule = computeSchedule(this.config, this.lessonsIndex);
  }

  setAgeFilter(val, { silent = false } = {}) {
    if (!["all", "k2", "36"].includes(val)) return;
    this.ageFilter = val;
    savePref(PREF_AGE_KEY, val);
    if (!silent) this.notify("ageFilter");
  }

  setViewMode(val) {
    if (!["grid", "legacy"].includes(val)) return;
    this.viewMode = val;
    savePref(PREF_VIEW_KEY, val);
    this.notify("viewMode");
  }

  setPacingMode(val) {
    if (!["full", "30", "45", "60"].includes(val)) return;
    this.pacingMode = val;
    savePref(PREF_PACING_KEY, val);
    this.notify("pacingMode");
  }

  async init() {
    const [meRes, idxRes, schedRes] = await Promise.all([
      fetch("/api/me", { cache: "no-store" }),
      fetch("/data/lessons-index.json", { cache: "no-store" }),
      fetch("/api/schedule", { cache: "no-store" }).catch(() => null),
    ]);

    if (meRes.ok) {
      const me = await meRes.json();
      this.role = me.role === "teacher" ? "teacher" : "parent";
    }

    if (idxRes.ok) {
      this.lessonsIndex = await idxRes.json();
    }

    if (schedRes && schedRes.ok) {
      const remote = await schedRes.json();
      this.liveSyncActive = true;
      if (remote && !remote.empty) {
        this.config = normalizeConfig(remote);
      } else {
        this.config = normalizeConfig(DEFAULT_CONFIG);
      }
    } else {
      // Fallback to local draft if API unavailable
      try {
        const draft = localStorage.getItem(DRAFT_KEY);
        if (draft) {
          this.config = normalizeConfig(JSON.parse(draft));
          this.hasUnsavedDraft = true;
        }
      } catch {}
    }

    this.recomputeSchedule();
  }

  async loadLesson(id) {
    const numId = Number(id);
    if (this.lessonCache.has(numId)) return this.lessonCache.get(numId);
    const res = await fetch(`/data/lessons/${numId}.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load lesson ${numId}`);
    const data = await res.json();
    this.lessonCache.set(numId, data);
    return data;
  }

  async loadSuppliesIndex() {
    if (this.suppliesIndex) return this.suppliesIndex;
    const res = await fetch("/data/supplies-index.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load supply index");
    this.suppliesIndex = await res.json();
    return this.suppliesIndex;
  }

  async loadReference() {
    if (this.referenceData) return this.referenceData;
    const res = await fetch("/data/reference.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load reference guide");
    this.referenceData = await res.json();
    return this.referenceData;
  }

  findLessonMetaByIdOrStory(token) {
    const str = String(token || "").trim();
    if (/^\d+$/.test(str)) {
      const byId = this.lessonsIndex.find((l) => Number(l.id) === Number(str));
      if (byId) return byId;
    }
    const lower = str.toLowerCase().replace(/[-_]/g, " ");
    return (
      this.lessonsIndex.find(
        (l) =>
          String(l.story).toLowerCase() === lower ||
          String(l.slug).toLowerCase() === str.toLowerCase()
      ) || null
    );
  }

  pushUndoSnapshot() {
    if (!this.isTeacher()) return;
    this.undoStack.push(clone(this.config));
    if (this.undoStack.length > 20) this.undoStack.shift();
  }

  async performUndo() {
    if (!this.isTeacher() || !this.undoStack.length) return;
    this.config = this.undoStack.pop();
    this.recomputeSchedule();
    await this.saveConfig({ silent: true });
    showToast("Change undone.");
    this.notify("config");
  }

  async mutateConfig(mutatorFn, toastMsg, { undoable = true } = {}) {
    if (!this.isTeacher()) return;
    if (undoable) this.pushUndoSnapshot();
    mutatorFn(this.config);
    this.recomputeSchedule();
    this.notify("config");
    const saved = await this.saveConfig({ silent: true });
    if (toastMsg) {
      showToast(saved ? toastMsg : `${toastMsg} (saved locally)`, { undo: undoable });
    }
  }

  async saveConfig({ silent = false } = {}) {
    if (!this.isTeacher()) return false;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(this.config));
    } catch {}

    try {
      const res = await fetch("/api/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(this.config),
      });
      if (res.ok) {
        const data = await res.json();
        this.config.updatedAt = data.updatedAt || new Date().toISOString();
        this.liveSyncActive = true;
        this.hasUnsavedDraft = false;
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {}
        if (!silent) showToast("Schedule synced live!");
        this.notify("sync");
        return true;
      }
    } catch {}

    this.hasUnsavedDraft = true;
    this.notify("sync");
    return false;
  }

  getAllKnownTeachers() {
    const set = new Set(this.config.teachersList || []);
    for (const entry of Object.values(this.config.roster || {})) {
      if (entry?.k2 && entry.k2 !== "TBA") set.add(entry.k2);
      if (entry?.["36"] && entry["36"] !== "TBA") set.add(entry["36"]);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  getTeacherCounts(fromIso = null) {
    const counts = new Map();
    const split = this.isSplitMode();
    for (const item of this.schedule?.timeline || []) {
      if (item.kind === "blockout") continue;
      if (fromIso && item.date < fromIso) continue;
      if (split) {
        for (const g of ["k2", "36"]) {
          const name = item.teachers?.[g];
          if (name && name !== "TBA") counts.set(name, (counts.get(name) || 0) + 1);
        }
      } else {
        const name = item.teachers?.k2 || item.teachers?.["36"];
        if (name && name !== "TBA") counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    return counts;
  }
}

export const store = new AppStore();
