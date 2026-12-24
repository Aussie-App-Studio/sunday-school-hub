// ============================================================================
// VISUAL SCHEDULER MODAL (Blockouts, Specials, Teacher Roster & Settings)
// Includes Adjustable Age Labels (default K–G6 / K–G2 / G3–6)
// ============================================================================

import { DEFAULT_AGE_LABELS, NSW_PRESETS, SPECIAL_PRESETS } from "./config.js";
import { store } from "./store.js";
import {
  escapeHtml,
  formatDate,
  formatShortDate,
  formatStoryPrefix,
  getAgeLabels,
  getLocalIsoDate,
  getSundaysInRange,
  ICONS,
  showToast,
  snapToSunday,
} from "./utils.js";

let activeTab = "timeline";
let yearFilter = "all";

export function openSchedulerModal(tab = "timeline") {
  if (!store.isTeacher()) return;
  activeTab = tab;
  const backdrop = document.getElementById("scheduler-modal");
  if (!backdrop) return;
  backdrop.hidden = false;
  syncSchedulerChrome();
  renderSchedulerTab();
}

export function closeSchedulerModal() {
  const backdrop = document.getElementById("scheduler-modal");
  if (backdrop) backdrop.hidden = true;
}

function syncSchedulerChrome() {
  const syncPill = document.getElementById("live-sync-pill");
  if (syncPill) syncPill.hidden = !store.liveSyncActive;
  const draftBanner = document.getElementById("scheduler-draft-banner");
  if (draftBanner) draftBanner.hidden = !store.hasUnsavedDraft;

  document.querySelectorAll("[data-sched-tab]").forEach((btn) => {
    const isAct = btn.dataset.schedTab === activeTab;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-selected", String(isAct));
  });
}

function renderTimelineTab(body) {
  const timeline = store.schedule?.timeline || [];
  const years = [...new Set(timeline.map((t) => t.date.slice(0, 4)))];
  const visible =
    yearFilter === "all"
      ? timeline
      : timeline.filter((t) => t.date.startsWith(yearFilter));

  const specialChoices = [
    "Easter 1",
    "Easter 2",
    "Easter 3",
    "Easter 4",
    "Christmas 1",
    "Christmas 2",
    "Christmas 3",
    "Christmas 4",
  ];

  body.innerHTML = `
    <div class="sched-panel-card">
      <h3>Quick Presets</h3>
      <div class="preset-row">
        <span class="preset-label">NSW Holidays:</span>
        ${["2027", "2028", "2029"]
          .map(
            (yr) =>
              `<button type="button" class="btn btn-xs" data-nsw-preset="${yr}">+ ${yr} Holidays</button>`
          )
          .join("")}
      </div>
      <div class="preset-row">
        <span class="preset-label">Special Series:</span>
        <button type="button" class="btn btn-xs" data-special-preset="easter2027">+ Easter 2027</button>
        <button type="button" class="btn btn-xs" data-special-preset="christmas2027">+ Christmas 2027</button>
        <button type="button" class="btn btn-xs" data-special-preset="easter2028">+ Easter 2028</button>
        <button type="button" class="btn btn-xs" data-special-preset="christmas2028">+ Christmas 2028</button>
      </div>
    </div>

    <div class="sched-panel-card">
      <h3>Add Blockout or Special Sunday</h3>
      <form id="add-blockout-form" class="inline-form-grid">
        <input type="date" id="bo-from" required aria-label="Start date" />
        <input type="date" id="bo-to" aria-label="End date (optional)" />
        <input type="text" id="bo-label" placeholder="Reason (e.g. Church Camp)" required maxlength="100" />
        <button type="submit" class="btn btn-primary btn-sm">Add Blockout</button>
      </form>
      <form id="add-special-form" class="inline-form-grid" style="margin-top:10px;">
        <input type="date" id="sp-date" required aria-label="Special Sunday date" />
        <select id="sp-story" aria-label="Special story">
          ${specialChoices.map((s) => `<option value="${s}">${s}</option>`).join("")}
        </select>
        <label class="inline-check"><input type="checkbox" id="sp-pause" checked /> Pause regular sequence</label>
        <button type="submit" class="btn btn-sm">Insert Special</button>
      </form>
    </div>

    <div class="sched-list-head">
      <h3>Scheduled Sundays (${visible.length})</h3>
      <select id="modal-year-filter" class="compact-select" aria-label="Filter year">
        <option value="all" ${yearFilter === "all" ? "selected" : ""}>All Years</option>
        ${years.map((y) => `<option value="${y}" ${yearFilter === y ? "selected" : ""}>${y}</option>`).join("")}
      </select>
    </div>

    <div class="sched-mini-list">
      ${visible
        .map((item) => {
          if (item.kind === "blockout") {
            return `
              <div class="sched-mini-row is-blockout">
                <span class="mini-date">${escapeHtml(formatDate(item.date, true))}</span>
                <span class="mini-desc"><strong>Break:</strong> ${escapeHtml(item.label)}</span>
                <button type="button" class="btn btn-xs btn-danger-ghost" data-remove-blockout="${item.date}">Remove</button>
              </div>`;
          }
          if (item.kind === "special") {
            return `
              <div class="sched-mini-row is-special">
                <span class="mini-date">${escapeHtml(formatDate(item.date, true))}</span>
                <span class="mini-desc"><strong>${escapeHtml(item.story)}:</strong> ${escapeHtml(item.lesson?.title || "")}</span>
                <button type="button" class="btn btn-xs btn-danger-ghost" data-remove-special="${item.date}">Remove</button>
              </div>`;
          }
          return `
            <div class="sched-mini-row">
              <span class="mini-date">${escapeHtml(formatDate(item.date, true))}</span>
              <span class="mini-desc">${escapeHtml(formatStoryPrefix(item.story))} ${escapeHtml(item.lesson?.title || "")}</span>
              <button type="button" class="btn btn-xs" data-quick-block="${item.date}">Mark Break</button>
            </div>`;
        })
        .join("")}
    </div>
  `;

  body.querySelectorAll("[data-nsw-preset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const yr = btn.dataset.nswPreset;
      const preset = NSW_PRESETS[yr] || [];
      await store.mutateConfig((cfg) => {
        const existing = new Set((cfg.blockouts || []).map((b) => b.date));
        for (const b of preset) {
          if (!existing.has(b.date)) cfg.blockouts.push({ ...b });
        }
        cfg.blockouts.sort((a, b) => a.date.localeCompare(b.date));
      }, `Added ${yr} NSW school holidays.`);
      renderSchedulerTab();
    });
  });

  body.querySelectorAll("[data-special-preset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const key = btn.dataset.specialPreset;
      const preset = SPECIAL_PRESETS[key] || [];
      await store.mutateConfig((cfg) => {
        const byDate = new Map((cfg.specials || []).map((s) => [s.date, s]));
        for (const s of preset) byDate.set(s.date, { ...s });
        cfg.specials = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      }, `Inserted ${key} special stories.`);
      renderSchedulerTab();
    });
  });

  body.querySelector("#add-blockout-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const from = document.getElementById("bo-from").value;
    const to = document.getElementById("bo-to").value || from;
    const label = document.getElementById("bo-label").value.trim();
    if (!from || !label) return;
    const dates = from === to ? [snapToSunday(from)] : getSundaysInRange(from, to);
    await store.mutateConfig((cfg) => {
      const existing = new Set((cfg.blockouts || []).map((b) => b.date));
      for (const d of dates) {
        if (!existing.has(d)) cfg.blockouts.push({ date: d, label, type: "custom" });
      }
      cfg.blockouts.sort((a, b) => a.date.localeCompare(b.date));
    }, `Added ${dates.length} blockout Sunday${dates.length === 1 ? "" : "s"}.`);
    renderSchedulerTab();
  });

  body.querySelector("#add-special-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawDate = document.getElementById("sp-date").value;
    const story = document.getElementById("sp-story").value;
    const pausesRegular = document.getElementById("sp-pause").checked;
    if (!rawDate) return;
    const iso = snapToSunday(rawDate);
    await store.mutateConfig((cfg) => {
      cfg.specials = (cfg.specials || []).filter((s) => s.date !== iso);
      cfg.specials.push({ date: iso, story, pausesRegular });
      cfg.specials.sort((a, b) => a.date.localeCompare(b.date));
    }, `Scheduled ${story} for ${formatShortDate(iso)}.`);
    renderSchedulerTab();
  });

  body.querySelector("#modal-year-filter")?.addEventListener("change", (e) => {
    yearFilter = e.target.value;
    renderSchedulerTab();
  });

  body.querySelectorAll("[data-remove-blockout]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const d = btn.dataset.removeBlockout;
      await store.mutateConfig((cfg) => {
        cfg.blockouts = (cfg.blockouts || []).filter((b) => b.date !== d);
      }, `Removed blockout on ${formatShortDate(d)}.`);
      renderSchedulerTab();
    });
  });

  body.querySelectorAll("[data-remove-special]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const d = btn.dataset.removeSpecial;
      await store.mutateConfig((cfg) => {
        cfg.specials = (cfg.specials || []).filter((s) => s.date !== d);
      }, `Removed special story on ${formatShortDate(d)}.`);
      renderSchedulerTab();
    });
  });

  body.querySelectorAll("[data-quick-block]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const d = btn.dataset.quickBlock;
      await store.mutateConfig((cfg) => {
        cfg.blockouts = cfg.blockouts || [];
        cfg.blockouts.push({ date: d, label: "No Sunday School", type: "custom" });
        cfg.blockouts.sort((a, b) => a.date.localeCompare(b.date));
      }, `Marked ${formatShortDate(d)} as No Sunday School.`);
      renderSchedulerTab();
    });
  });
}

function renderTeachersTab(body) {
  const labels = getAgeLabels(store.config);
  const split = store.isSplitMode();
  const list = store.getAllKnownTeachers();
  const counts = store.getTeacherCounts(getLocalIsoDate());

  body.innerHTML = `
    <div class="sched-panel-card">
      <h3>Class Roster Mode</h3>
      <div class="mode-toggle-row">
        <button type="button" class="btn ${!split ? "btn-primary" : ""}" data-tmode="combined">
          Combined (${escapeHtml(labels.all)} — 1 Teacher)
        </button>
        <button type="button" class="btn ${split ? "btn-primary" : ""}" data-tmode="split">
          Split (${escapeHtml(labels.younger)} &amp; ${escapeHtml(labels.older)} — 2 Teachers)
        </button>
      </div>
    </div>

    <div class="sched-panel-card">
      <h3>Teacher Roster (${list.length})</h3>
      <form id="add-teacher-form" class="inline-form-row">
        <input type="text" id="new-teacher-name" placeholder="Add teacher name..." maxlength="60" required />
        <button type="submit" class="btn btn-primary btn-sm">${ICONS.plus} Add Teacher</button>
      </form>
      <div class="teacher-roster-list">
        ${
          list.length
            ? list
                .map(
                  (name) => `
                  <div class="roster-person-row">
                    <div>
                      <strong>${escapeHtml(name)}</strong>
                      <small>${counts.get(name) || 0} upcoming Sunday${(counts.get(name) || 0) === 1 ? "" : "s"}</small>
                    </div>
                    <button type="button" class="btn btn-xs btn-danger-ghost" data-del-teacher="${escapeHtml(name)}">Remove</button>
                  </div>`
                )
                .join("")
            : `<p class="muted-note">Add your teachers here so they appear as 1-tap chips whenever you assign a Sunday.</p>`
        }
      </div>
    </div>
  `;

  body.querySelectorAll("[data-tmode]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mode = btn.dataset.tmode;
      await store.mutateConfig((cfg) => {
        cfg.teacherMode = mode;
      }, `Switched to ${mode} class mode.`);
      renderSchedulerTab();
    });
  });

  body.querySelector("#add-teacher-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = document.getElementById("new-teacher-name");
    const name = inp.value.trim();
    if (!name) return;
    await store.mutateConfig((cfg) => {
      cfg.teachersList = [...new Set([...(cfg.teachersList || []), name])].sort((a, b) =>
        a.localeCompare(b)
      );
    }, `Added ${name} to teacher roster.`);
    renderSchedulerTab();
  });

  body.querySelectorAll("[data-del-teacher]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const name = btn.dataset.delTeacher;
      await store.mutateConfig((cfg) => {
        cfg.teachersList = (cfg.teachersList || []).filter((t) => t !== name);
      }, `Removed ${name} from roster list.`);
      renderSchedulerTab();
    });
  });
}

function renderSettingsTab(body) {
  const cfg = store.config;
  const labels = getAgeLabels(cfg);

  body.innerHTML = `
    <form id="settings-form" class="settings-form">
      <div class="sched-panel-card">
        <h3>Church &amp; Starting Point</h3>
        <div class="form-grid-2">
          <label class="field">
            <span>Church / Ministry Name</span>
            <input type="text" id="set-church" value="${escapeHtml(cfg.churchName)}" maxlength="120" required />
          </label>
          <label class="field">
            <span>First Sunday Date</span>
            <input type="date" id="set-start-date" value="${escapeHtml(cfg.startDate)}" required />
          </label>
          <label class="field">
            <span>Starting Story (1–104)</span>
            <input type="number" id="set-start-story" min="1" max="104" value="${Number(cfg.startStory) || 1}" required />
          </label>
        </div>
      </div>

      <div class="sched-panel-card">
        <h3>Adjustable Age Group Labels</h3>
        <p class="muted-note">
          Customize how age groups appear across the header filter, lessons, crafts, activities, printables, and split rosters.
        </p>
        <div class="form-grid-3">
          <label class="field">
            <span>All Ages Label</span>
            <input type="text" id="set-age-all" value="${escapeHtml(labels.all)}" placeholder="${DEFAULT_AGE_LABELS.all}" maxlength="24" required />
          </label>
          <label class="field">
            <span>Younger Group (Crossway K–2nd)</span>
            <input type="text" id="set-age-younger" value="${escapeHtml(labels.younger)}" placeholder="${DEFAULT_AGE_LABELS.younger}" maxlength="24" required />
          </label>
          <label class="field">
            <span>Older Group (Crossway 3rd–5th)</span>
            <input type="text" id="set-age-older" value="${escapeHtml(labels.older)}" placeholder="${DEFAULT_AGE_LABELS.older}" maxlength="24" required />
          </label>
        </div>
      </div>

      <div class="settings-save-row">
        <button type="submit" class="btn btn-primary">Save Settings</button>
      </div>
    </form>

    <div class="sched-panel-card">
      <h3>Backup &amp; Restore</h3>
      <div class="backup-row">
        <button type="button" class="btn btn-sm" id="export-json-btn">${ICONS.download} Download Backup JSON</button>
        <label class="btn btn-sm">
          ${ICONS.upload} Restore from Backup
          <input type="file" id="import-json-input" accept=".json" hidden />
        </label>
      </div>
    </div>
  `;

  body.querySelector("#settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const churchName = document.getElementById("set-church").value.trim() || "HopeCCC Sunday School";
    const startDate = snapToSunday(document.getElementById("set-start-date").value);
    const startStory = Math.max(1, Math.min(104, Number(document.getElementById("set-start-story").value) || 1));
    const ageAll = document.getElementById("set-age-all").value.trim() || DEFAULT_AGE_LABELS.all;
    const ageYounger = document.getElementById("set-age-younger").value.trim() || DEFAULT_AGE_LABELS.younger;
    const ageOlder = document.getElementById("set-age-older").value.trim() || DEFAULT_AGE_LABELS.older;

    await store.mutateConfig((c) => {
      c.churchName = churchName;
      c.startDate = startDate;
      c.startStory = startStory;
      c.ageLabels = { all: ageAll, younger: ageYounger, older: ageOlder };
    }, "Settings updated & synced!");
    renderSchedulerTab();
  });

  body.querySelector("#export-json-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(store.config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hopeccc-schedule-backup-${getLocalIsoDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast("Backup JSON downloaded.");
  });

  body.querySelector("#import-json-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      await store.mutateConfig((c) => {
        Object.assign(c, parsed);
      }, "Schedule restored from backup!");
      renderSchedulerTab();
    } catch {
      showToast("Invalid backup JSON file.");
    }
  });
}

export function renderSchedulerTab() {
  const body = document.getElementById("scheduler-body");
  if (!body) return;
  syncSchedulerChrome();
  if (activeTab === "timeline") renderTimelineTab(body);
  else if (activeTab === "teachers") renderTeachersTab(body);
  else renderSettingsTab(body);
}

export function initSchedulerModalEvents() {
  document.querySelectorAll("[data-sched-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.schedTab;
      renderSchedulerTab();
    });
  });

  document.getElementById("scheduler-close")?.addEventListener("click", closeSchedulerModal);
  document.getElementById("scheduler-done-btn")?.addEventListener("click", closeSchedulerModal);
  document.getElementById("scheduler-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "scheduler-modal") closeSchedulerModal();
  });

  document.getElementById("banner-download-btn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(store.config, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hopeccc-schedule-backup-${getLocalIsoDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast("Backup JSON downloaded.");
  });

  document.getElementById("banner-reset-btn")?.addEventListener("click", async () => {
    try {
      localStorage.removeItem("ssh_schedule_draft_v2");
    } catch {}
    await store.init();
    store.notify("config");
    renderSchedulerTab();
    showToast("Local draft discarded.");
  });
}
