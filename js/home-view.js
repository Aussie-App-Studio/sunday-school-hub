// ============================================================================
// TEACHER SCHEDULE PAGE (/schedule) — Clean Crossway Editorial Table
// Modeled on Biggest Story Ukrainian's calm /planner/ layout, backed by
// HopeCCC's live KV sync, Teacher Picker, Scheduler modal, WhatsApp & .ics.
// ============================================================================

import { downloadWeeklyLessonPack, openTermPackModal } from "./pdf-pack.js";
import { openPresentMode } from "./present-mode.js";
import { navigate } from "./router.js";
import { getNextSundayContext, groupTimelineByTerm } from "./schedule-engine.js";
import { openSchedulerModal } from "./scheduler-modal.js";
import {
  buildWhatsAppRosterText,
  copyParentBlurb,
  copyTeacherPrep,
  downloadIcsEvents,
} from "./share.js";
import { store } from "./store.js";
import { bindTeacherChipButtons, renderTeacherChips } from "./teacher-picker.js";
import {
  copyTextToClipboard,
  escapeHtml,
  formatShortDate,
  formatStoryPrefix,
  getLocalIsoDate,
  getNswTerm,
  getStoryKeywords,
  ICONS,
} from "./utils.js";
import { openVideoModal } from "./video-modal.js";

function matchesSearch(lesson, scheduleItem, q) {
  if (!q) return true;
  const teacherStr = scheduleItem
    ? `${scheduleItem.teachers?.k2 || ""} ${scheduleItem.teachers?.["36"] || ""} ${scheduleItem.note || ""}`
    : "";
  const haystack = [
    lesson.story,
    `story ${lesson.story}`,
    lesson.title,
    lesson.passage,
    lesson.volume,
    lesson.bigTruth,
    lesson.memoryVerse,
    lesson.memoryVerseRef,
    ...(lesson.craftNames || []),
    ...(lesson.activityNames || []),
    getStoryKeywords(lesson.story),
    teacherStr,
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((tok) => haystack.includes(tok));
}

function isUnassigned(item) {
  if (!item || item.kind === "blockout") return false;
  if (store.isSplitMode()) {
    return (item.teachers?.k2 || "TBA") === "TBA" || (item.teachers?.["36"] || "TBA") === "TBA";
  }
  const c = item.teachers?.k2 || item.teachers?.["36"] || "TBA";
  return c === "TBA";
}

function getTeacherGuideHref(lesson) {
  const slug = String(lesson.slug || `story-${String(lesson.id).padStart(3, "0")}`);
  return `/media/teacher-guides/${encodeURIComponent(`${slug}-teacher-guide.pdf`)}`;
}

function countActiveFilters() {
  let n = 0;
  if (store.scheduleScope !== "upcoming") n++;
  if (store.scheduleYearFilter !== "all") n++;
  if (store.scheduleTermFilter !== "all") n++;
  if (store.scheduleTeacherFilter !== "all") n++;
  if (store.scheduleOnlyTba) n++;
  if (store.searchQuery.trim()) n++;
  return n;
}

function resetScheduleFilters() {
  store.scheduleScope = "upcoming";
  store.scheduleYearFilter = "all";
  store.scheduleTermFilter = "all";
  store.scheduleTeacherFilter = "all";
  store.scheduleOnlyTba = false;
  store.searchQuery = "";
}

function buildFilteredSchedule() {
  const timeline = store.schedule?.timeline || [];
  const todayIso = getLocalIsoDate();
  const q = store.searchQuery.trim();
  const years = [...new Set(timeline.map((i) => i.date.slice(0, 4)))];
  const teachers = store.getAllKnownTeachers();
  const nextCtx = getNextSundayContext(store.schedule);
  const nextTeachingDate = nextCtx?.nextTeaching?.date || null;

  const filtered = timeline.filter((item) => {
    if (store.scheduleScope === "upcoming" && item.date < todayIso) return false;
    if (store.scheduleYearFilter !== "all" && !item.date.startsWith(store.scheduleYearFilter)) return false;
    if (store.scheduleTermFilter !== "all" && String(getNswTerm(item.date)) !== store.scheduleTermFilter) {
      return false;
    }
    if (item.kind === "blockout") {
      if (q || store.scheduleTeacherFilter !== "all" || store.scheduleOnlyTba) return false;
      return true;
    }
    if (!item.lesson) return false;
    if (store.scheduleOnlyTba && !isUnassigned(item)) return false;
    if (store.scheduleTeacherFilter !== "all") {
      const t = item.teachers || {};
      if (t.k2 !== store.scheduleTeacherFilter && t["36"] !== store.scheduleTeacherFilter) {
        return false;
      }
    }
    return matchesSearch(item.lesson, item, q);
  });

  const teachingCount = filtered.filter((i) => i.kind !== "blockout").length;
  const unassignedCount = filtered.filter((i) => isUnassigned(i)).length;
  const { groups } = groupTimelineByTerm(filtered, todayIso);

  return { filtered, groups, years, teachers, teachingCount, unassignedCount, nextTeachingDate };
}

function renderTableRows(groups, nextTeachingDate) {
  if (!groups.length) {
    return `
      <tr>
        <td colspan="4" class="tbs-planner-empty">
          No Sundays match your current filters.
          <button type="button" class="link-btn" id="sched-empty-clear">Reset filters</button>
        </td>
      </tr>
    `;
  }

  const rows = [];
  for (const group of groups) {
    rows.push(`
      <tr class="tbs-planner-term-row">
        <td colspan="4">
          <div class="tbs-planner-term-bar">
            <strong>${escapeHtml(group.label)}</strong>
            ${
              group.statusTag === "current"
                ? `<span class="tbs-term-tag is-current">This Term</span>`
                : group.statusTag === "next"
                  ? `<span class="tbs-term-tag is-current">Next Term</span>`
                  : ""
            }
            <span class="tbs-planner-term-meta">
              ${group.teachingCount} ${group.teachingCount === 1 ? "Sunday" : "Sundays"}${
                group.dateRange ? ` &bull; ${escapeHtml(group.dateRange)}` : ""
              }${group.storySummary ? ` &bull; ${escapeHtml(group.storySummary)}` : ""}
            </span>
          </div>
        </td>
      </tr>
    `);

    for (const item of group.items) {
      const yr = item.date.slice(0, 4);
      if (item.kind === "blockout") {
        rows.push(`
          <tr class="is-skipped">
            <td class="col-date">
              <span class="date-main">${escapeHtml(formatShortDate(item.date))}</span>
              <span class="date-year">${escapeHtml(yr)}</span>
            </td>
            <td colspan="3">
              <span class="skip-readonly">${escapeHtml(item.label)}</span>
            </td>
          </tr>
        `);
        continue;
      }

      const l = item.lesson;
      const isNext = item.date === nextTeachingDate;
      const isSpecial = item.kind === "special";
      const trCls = [isSpecial ? "is-special" : "", isNext ? "is-next-sunday" : ""].filter(Boolean).join(" ");

      rows.push(`
        <tr class="${trCls}">
          <td class="col-date">
            <span class="date-main">${escapeHtml(formatShortDate(item.date))}</span>
            <span class="date-year">${escapeHtml(yr)}</span>
            ${isNext ? `<span class="tbs-row-next-pill">Next Sunday</span>` : ""}
          </td>
          <td class="col-lesson">
            <div class="lesson-cell">
              <div class="lesson-top-row">
                <span class="lesson-badge">${escapeHtml(formatStoryPrefix(l.story))}</span>
                <a href="/lesson/${l.id}" class="lesson-link" data-open-lesson="${l.id}">${escapeHtml(l.title)}</a>
              </div>
              <div class="lesson-meta-row">
                <span>${escapeHtml(l.passage)}</span>
                <button type="button" class="lesson-inline-link" data-play-video="${l.id}">Video</button>
                <a class="lesson-inline-link" href="${escapeHtml(getTeacherGuideHref(l))}" target="_blank" rel="noopener">Guide PDF</a>
                <button type="button" class="lesson-inline-link" data-pack-id="${l.id}">Pack PDF</button>
              </div>
              ${item.note ? `<div class="lesson-note-line">${ICONS.note} ${escapeHtml(item.note)}</div>` : ""}
            </div>
          </td>
          <td class="col-teacher">
            ${renderTeacherChips(item.teachers, item.date, l.title)}
          </td>
          <td class="col-actions no-print">
            <div class="row-actions">
              <button type="button" class="row-btn" data-share-teacher="${l.id}" data-share-date="${escapeHtml(item.date)}" title="Copy Teacher Reminder">Share</button>
              <button type="button" class="row-btn" data-present-id="${l.id}" title="Open Classroom Mode">Present</button>
            </div>
          </td>
        </tr>
      `);
    }
  }
  return rows.join("");
}

function buildPrintQrSvg(url) {
  if (typeof window.qrcode !== "function") return "";
  try {
    const qr = window.qrcode(0, "L");
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ scalable: true, margin: 0 });
  } catch {
    return "";
  }
}

function buildDateRangeLabel(items) {
  if (!items.length) return "";
  const first = items[0].date;
  const last = items[items.length - 1].date;
  const fmt = (iso) => `${formatShortDate(iso)} ${iso.slice(0, 4)}`;
  return first === last ? fmt(first) : `${fmt(first)} – ${fmt(last)}`;
}

export function renderTeacherHome(container) {
  const data = buildFilteredSchedule();
  let latestFiltered = data.filtered;
  const activeFilters = countActiveFilters();
  const qrSvg = buildPrintQrSvg(window.location.origin);
  const subtitleParts = [];
  if (store.scheduleYearFilter !== "all") subtitleParts.push(store.scheduleYearFilter);
  if (store.scheduleTermFilter !== "all") subtitleParts.push(`Term ${store.scheduleTermFilter}`);
  const printTitle = subtitleParts.length
    ? `Sunday School Schedule (${subtitleParts.join(" · ")})`
    : "Sunday School Schedule";

  container.innerHTML = `
    <section class="tbs-planner-wrap">
      <!-- Print-only A4 Roster Header with Scannable QR Code -->
      <div class="tbs-sched-print-header">
        <div class="tbs-sched-print-left">
          <div class="tbs-sched-print-eyebrow">${escapeHtml(store.config.churchName)} &bull; The Biggest Story</div>
          <h1 class="tbs-sched-print-title">${escapeHtml(printTitle)}</h1>
          <div class="tbs-sched-print-range" id="sched-print-range">${escapeHtml(buildDateRangeLabel(data.filtered))}</div>
        </div>
        ${
          qrSvg
            ? `<div class="tbs-sched-print-qr">
                <div class="tbs-sched-print-qr-svg">${qrSvg}</div>
                <span class="tbs-sched-print-qr-caption">Scan for online<br>lessons &amp; PDFs</span>
              </div>`
            : ""
        }
      </div>

      <div class="tbs-planner-head no-print">
        <div>
          <span class="tbs-kicker-meta is-teach">${escapeHtml(store.config.churchName)}</span>
          <h1 class="tbs-planner-title">Sunday School Schedule</h1>
          <p class="tbs-planner-sub">
            Live church teaching calendar and teacher roster. Click any teacher chip to assign, or open Edit Schedule to adjust dates and school holidays.
          </p>
        </div>
        <div class="tbs-planner-actions">
          <button type="button" class="tbs-pill-btn is-teach" id="sched-edit-btn">
            ${ICONS.calendar}
            <span>Edit Schedule</span>
            <span class="draft-dot" id="draft-dot" ${store.hasUnsavedDraft ? "" : "hidden"}></span>
          </button>
          <button type="button" class="tbs-pill-btn" id="sched-print-btn">
            ${ICONS.print}
            <span>Print / PDF</span>
          </button>
          <button type="button" class="tbs-pill-btn" id="sched-whatsapp-btn">
            ${ICONS.copy}
            <span>WhatsApp</span>
          </button>
          <button type="button" class="tbs-pill-btn" id="sched-ics-btn">
            ${ICONS.download}
            <span>.ics</span>
          </button>
          <button type="button" class="tbs-pill-btn" id="sched-term-pack-btn">
            ${ICONS.pdf}
            <span>Term Pack</span>
          </button>
        </div>
      </div>

      <section class="tbs-planner-filters no-print" aria-label="Filter schedule">
        <div class="tbs-planner-filter-grid">
          <div class="search-wrap tbs-planner-search">
            ${ICONS.search}
            <input
              type="search"
              id="sched-search-input"
              value="${escapeHtml(store.searchQuery)}"
              placeholder="Search lesson, Bible passage, or teacher..."
              aria-label="Search schedule"
            />
          </div>
          <div class="pill-group" role="group" aria-label="Time scope">
            <button type="button" class="pill-btn ${store.scheduleScope === "upcoming" ? "active" : ""}" data-sched-scope="upcoming">Upcoming</button>
            <button type="button" class="pill-btn ${store.scheduleScope === "all" ? "active" : ""}" data-sched-scope="all">All Dates</button>
          </div>
          <select id="sched-year-select" class="tbs-planner-select" aria-label="Filter by year">
            <option value="all" ${store.scheduleYearFilter === "all" ? "selected" : ""}>All Years</option>
            ${data.years.map((y) => `<option value="${y}" ${store.scheduleYearFilter === y ? "selected" : ""}>${y}</option>`).join("")}
          </select>
          <select id="sched-term-select" class="tbs-planner-select" aria-label="Filter by term">
            <option value="all" ${store.scheduleTermFilter === "all" ? "selected" : ""}>All Terms</option>
            <option value="1" ${store.scheduleTermFilter === "1" ? "selected" : ""}>Term 1</option>
            <option value="2" ${store.scheduleTermFilter === "2" ? "selected" : ""}>Term 2</option>
            <option value="3" ${store.scheduleTermFilter === "3" ? "selected" : ""}>Term 3</option>
            <option value="4" ${store.scheduleTermFilter === "4" ? "selected" : ""}>Term 4</option>
          </select>
          ${
            data.teachers.length
              ? `<select id="sched-teacher-select" class="tbs-planner-select" aria-label="Filter by teacher">
                  <option value="all" ${store.scheduleTeacherFilter === "all" ? "selected" : ""}>All Teachers</option>
                  ${data.teachers
                    .map(
                      (t) =>
                        `<option value="${escapeHtml(t)}" ${store.scheduleTeacherFilter === t ? "selected" : ""}>${escapeHtml(t)}</option>`
                    )
                    .join("")}
                </select>`
              : ""
          }
          <button type="button" class="tbs-planner-tba-btn ${store.scheduleOnlyTba ? "is-active" : ""}" id="sched-tba-btn">
            TBA (${data.unassignedCount})
          </button>
        </div>
        <div class="tbs-planner-meta-line">
          <span id="sched-count-text">Showing <strong>${data.teachingCount}</strong> teaching ${data.teachingCount === 1 ? "Sunday" : "Sundays"}</span>
          ${activeFilters > 0 ? `<button type="button" class="link-btn" id="sched-clear-btn">Clear filters</button>` : ""}
        </div>
      </section>

      <div class="tbs-planner-table-wrap">
        <table class="tbs-planner-table">
          <thead>
            <tr>
              <th class="col-date">Date</th>
              <th class="col-lesson">Lesson</th>
              <th class="col-teacher">Teacher</th>
              <th class="col-actions no-print">Actions</th>
            </tr>
          </thead>
          <tbody id="sched-tbody">
            ${renderTableRows(data.groups, data.nextTeachingDate)}
          </tbody>
        </table>
      </div>

      <p class="tbs-sched-print-footer">
        ${escapeHtml(store.config.churchName)} &bull; The Biggest Story Curriculum (Crossway)
      </p>
    </section>
  `;

  function bindTableEvents(root) {
    bindTeacherChipButtons(root);

    root.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        store.lastBrowseContext = "schedule";
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });

    root.querySelectorAll("[data-play-video]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = store.lessonsIndex.find((l) => Number(l.id) === Number(btn.dataset.playVideo));
        if (lesson) openVideoModal(lesson);
      });
    });

    root.querySelectorAll("[data-pack-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = store.lessonsIndex.find((l) => Number(l.id) === Number(btn.dataset.packId));
        if (lesson) downloadWeeklyLessonPack(lesson, btn);
      });
    });

    root.querySelectorAll("[data-present-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = store.lessonsIndex.find((l) => Number(l.id) === Number(btn.dataset.presentId));
        if (lesson) openPresentMode(lesson, "big-truth");
      });
    });

    root.querySelectorAll("[data-share-teacher]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = store.lessonsIndex.find((l) => Number(l.id) === Number(btn.dataset.shareTeacher));
        const item = store.schedule?.dateToItem.get(btn.dataset.shareDate);
        if (lesson) copyTeacherPrep(lesson, item);
      });
    });

    root.querySelectorAll("[data-share-parent]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.shareParent);
        const item = store.schedule?.dateToItem.get(btn.dataset.shareDate);
        try {
          const full = await store.loadLesson(id);
          copyParentBlurb(full, item);
        } catch {
          const meta = store.lessonsIndex.find((l) => Number(l.id) === id);
          if (meta) copyParentBlurb(meta, item);
        }
      });
    });

    root.querySelector("#sched-empty-clear")?.addEventListener("click", () => {
      resetScheduleFilters();
      renderTeacherHome(container);
    });
  }

  const tbody = container.querySelector("#sched-tbody");
  if (tbody) bindTableEvents(tbody);

  // Header actions
  container.querySelector("#sched-edit-btn")?.addEventListener("click", () => openSchedulerModal("timeline"));
  container.querySelector("#sched-print-btn")?.addEventListener("click", () => window.print());
  container.querySelector("#sched-whatsapp-btn")?.addEventListener("click", () => {
    copyTextToClipboard(buildWhatsAppRosterText(latestFiltered), "WhatsApp roster copied!");
  });
  container.querySelector("#sched-ics-btn")?.addEventListener("click", () => {
    downloadIcsEvents(latestFiltered, "HopeCCC-Sunday-School.ics");
  });
  container.querySelector("#sched-term-pack-btn")?.addEventListener("click", () => {
    openTermPackModal(latestFiltered);
  });

  // Filters
  container.querySelectorAll("[data-sched-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.scheduleScope = btn.dataset.schedScope;
      renderTeacherHome(container);
    });
  });

  container.querySelector("#sched-year-select")?.addEventListener("change", (e) => {
    store.scheduleYearFilter = e.target.value;
    renderTeacherHome(container);
  });

  container.querySelector("#sched-term-select")?.addEventListener("change", (e) => {
    store.scheduleTermFilter = e.target.value;
    renderTeacherHome(container);
  });

  container.querySelector("#sched-teacher-select")?.addEventListener("change", (e) => {
    store.scheduleTeacherFilter = e.target.value;
    renderTeacherHome(container);
  });

  container.querySelector("#sched-tba-btn")?.addEventListener("click", () => {
    store.scheduleOnlyTba = !store.scheduleOnlyTba;
    renderTeacherHome(container);
  });

  container.querySelector("#sched-clear-btn")?.addEventListener("click", () => {
    resetScheduleFilters();
    renderTeacherHome(container);
  });

  // Instant search
  const searchInput = container.querySelector("#sched-search-input");
  const countEl = container.querySelector("#sched-count-text");
  if (searchInput && tbody) {
    searchInput.addEventListener("input", () => {
      store.searchQuery = searchInput.value;
      const next = buildFilteredSchedule();
      latestFiltered = next.filtered;
      tbody.innerHTML = renderTableRows(next.groups, next.nextTeachingDate);
      if (countEl) {
        countEl.innerHTML = `Showing <strong>${next.teachingCount}</strong> teaching ${next.teachingCount === 1 ? "Sunday" : "Sundays"}`;
      }
      bindTableEvents(tbody);
    });
  }
}
