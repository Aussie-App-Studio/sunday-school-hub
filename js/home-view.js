// ============================================================================
// TEACHER HOME VIEW: Up Next Hero, Schedule Timeline, Volume Grids, Full Search
// ============================================================================

import { VOLUMES } from "./config.js";
import { downloadWeeklyLessonPack, openTermPackModal } from "./pdf-pack.js";
import { openPresentMode } from "./present-mode.js";
import { navigate } from "./router.js";
import { getLessonScheduleItem, getNextSundayContext, groupTimelineByTerm } from "./schedule-engine.js";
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
  formatAgeLabel,
  formatDate,
  formatShortDate,
  formatStoryBadge,
  formatStoryPrefix,
  getAgeLabels,
  getLocalIsoDate,
  getNswTerm,
  getStoryKeywords,
  ICONS,
  prefersReducedMotion,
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

let toolsDismissBound = false;

function ensureToolsMenuDismiss() {
  if (toolsDismissBound) return;
  toolsDismissBound = true;
  document.addEventListener("click", (e) => {
    document.querySelectorAll("details.tools-menu[open]").forEach((menu) => {
      if (!menu.contains(e.target)) menu.open = false;
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll("details.tools-menu[open]").forEach((menu) => {
        menu.open = false;
      });
    }
  });
}

function countActiveScheduleFilters() {
  let count = 0;
  if (store.scheduleScope !== "upcoming") count++;
  if (store.scheduleYearFilter !== "all") count++;
  if (store.scheduleTermFilter !== "all") count++;
  if (store.scheduleTeacherFilter !== "all") count++;
  if (store.scheduleOnlyTba) count++;
  return count;
}

function resetScheduleFilters() {
  store.scheduleScope = "upcoming";
  store.scheduleYearFilter = "all";
  store.scheduleTermFilter = "all";
  store.scheduleTeacherFilter = "all";
  store.scheduleOnlyTba = false;
}

function isUnassigned(item) {
  if (!item || item.kind === "blockout") return false;
  if (store.isSplitMode()) {
    return (item.teachers?.k2 || "TBA") === "TBA" || (item.teachers?.["36"] || "TBA") === "TBA";
  }
  const c = item.teachers?.k2 || item.teachers?.["36"] || "TBA";
  return c === "TBA";
}

function renderUpNextHero() {
  const ctx = getNextSundayContext(store.schedule);
  const item = ctx.nextTeaching;
  if (!item || !item.lesson) return "";
  const l = item.lesson;
  const useLoop = Boolean(l.videoLoop && !prefersReducedMotion());
  const breakBanner = ctx.isBreakThisWeek
    ? `<div class="hero-break-banner">
        <strong>This Sunday (${escapeHtml(formatShortDate(ctx.nextAny.date))}):</strong>
        ${escapeHtml(ctx.nextAny.label)} &mdash; next lesson resumes ${escapeHtml(formatDate(item.date))}.
      </div>`
    : "";

  return `
    <section class="hero-card" aria-live="polite">
      ${breakBanner}
      <div class="hero-grid">
        <div class="hero-art-wrap" data-play-video="${l.id}" role="button" tabindex="0" aria-label="Watch ${escapeHtml(l.title)} story video">
          ${
            useLoop
              ? `<video class="hero-art" autoplay loop muted playsinline poster="${escapeHtml(l.cardImage)}">
                  <source src="${escapeHtml(l.videoLoop)}" type="video/mp4" />
                </video>`
              : `<img class="hero-art" src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" />`
          }
          <span class="hero-art-badge">${escapeHtml(formatStoryBadge(l.story))}</span>
          <span class="thumb-play-pill" aria-hidden="true">${ICONS.play} Watch</span>
        </div>
        <div class="hero-body">
          <div class="hero-meta-row">
            <span class="hero-kicker">${ctx.isBreakThisWeek ? "Next Teaching Sunday" : "Up Next"}</span>
            <span class="hero-date">${ICONS.calendar} ${escapeHtml(formatDate(item.date, true))}</span>
            ${item.kind === "special" ? `<span class="badge-special">Special</span>` : ""}
          </div>
          <h2 class="hero-title">
            <a href="/lesson/${l.id}" data-open-lesson="${l.id}" data-ctx="schedule">${escapeHtml(l.title)}</a>
          </h2>
          <p class="hero-passage">
            <a href="${escapeHtml(l.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="passage-link">
              ${escapeHtml(l.passage)} ${ICONS.external}
            </a>
            ${l.hasAudio ? `<span class="audio-pill" title="Includes audio narration">${ICONS.headphones} Audio</span>` : ""}
          </p>
          ${l.bigTruth ? `<p class="hero-truth"><strong>Big Truth:</strong> ${escapeHtml(l.bigTruth)}</p>` : ""}
          ${item.note ? `<p class="hero-note">${ICONS.note} ${escapeHtml(item.note)}</p>` : ""}
          ${renderTeacherChips(item.teachers, item.date, l.title)}
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" data-open-lesson="${l.id}" data-ctx="schedule">
              ${ICONS.book} Open Full Lesson
            </button>
            <button type="button" class="btn" data-play-video="${l.id}">
              ${ICONS.play} Watch Video
            </button>
            <button type="button" class="btn" data-hero-pack="${l.id}">
              ${ICONS.pdf} Lesson Pack PDF
            </button>
            <button type="button" class="btn" data-hero-present="${l.id}">
              ${ICONS.present} Present
            </button>
            <button type="button" class="btn" data-share-teacher="${l.id}" data-share-date="${escapeHtml(item.date)}">
              ${ICONS.share} Share Teacher
            </button>
            <button type="button" class="btn" data-share-parent="${l.id}" data-share-date="${escapeHtml(item.date)}">
              ${ICONS.copy} Parent Blurb
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderScheduleSection() {
  const timeline = store.schedule?.timeline || [];
  const todayIso = getLocalIsoDate();
  const q = store.searchQuery.trim();
  const years = [...new Set(timeline.map((i) => i.date.slice(0, 4)))];
  const teachers = store.getAllKnownTeachers();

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
  const { groups, defaultExpandedKeys } = groupTimelineByTerm(filtered, todayIso);
  const autoExpandAll = Boolean(
    q ||
      store.scheduleTermFilter !== "all" ||
      store.scheduleTeacherFilter !== "all" ||
      store.scheduleOnlyTba
  );

  const isGroupOpen = (group) => {
    if (autoExpandAll) return true;
    if (store.termToggleOverrides.has(group.key)) {
      return Boolean(store.termToggleOverrides.get(group.key));
    }
    return defaultExpandedKeys.has(group.key);
  };

  const renderRow = (item) => {
    const yr = item.date.slice(0, 4);
    if (item.kind === "blockout") {
      return `
        <div class="sched-row sched-blockout">
          <div class="sched-date-col">
            <span class="sched-day">${escapeHtml(formatShortDate(item.date))}</span>
            <span class="sched-year">${escapeHtml(yr)}</span>
          </div>
          <div class="sched-blockout-body">
            <span class="badge-holiday">${item.blockoutType === "holiday" ? "School Holidays" : "Break"}</span>
            <strong>${escapeHtml(item.label)}</strong>
          </div>
        </div>`;
    }

    const l = item.lesson;
    const isToday = item.date === todayIso;
    return `
      <article class="sched-row ${item.kind === "special" ? "is-special" : ""} ${isToday ? "is-today" : ""}">
        <div class="sched-date-col">
          <span class="sched-day">${escapeHtml(formatShortDate(item.date))}</span>
          <span class="sched-year">${escapeHtml(yr)}</span>
          ${item.kind === "special" ? `<span class="badge-special-sm">Special</span>` : ""}
        </div>
        <button type="button" class="sched-thumb" data-play-video="${l.id}" title="Watch ${escapeHtml(l.title)} video">
          <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
          <span class="thumb-play-dot" aria-hidden="true">${ICONS.play}</span>
        </button>
        <div class="sched-main">
          <div class="sched-title-row">
            <span class="story-num">${escapeHtml(formatStoryPrefix(l.story))}</span>
            <a href="/lesson/${l.id}" class="sched-title" data-open-lesson="${l.id}" data-ctx="schedule">${escapeHtml(l.title)}</a>
            <span class="sched-passage">${escapeHtml(l.passage)}</span>
          </div>
          ${l.bigTruth ? `<p class="sched-truth">${escapeHtml(l.bigTruth)}</p>` : ""}
          ${item.note ? `<p class="sched-note">${ICONS.note} ${escapeHtml(item.note)}</p>` : ""}
          <div class="sched-bottom-row">
            ${renderTeacherChips(item.teachers, item.date, l.title)}
            <div class="sched-row-actions">
              <button type="button" class="btn btn-xs btn-primary" data-open-lesson="${l.id}" data-ctx="schedule">Lesson</button>
              <button type="button" class="btn btn-xs" data-play-video="${l.id}" title="Watch Story Video">${ICONS.play} Video</button>
              <button type="button" class="btn btn-xs" data-pack-id="${l.id}" title="Download Weekly Lesson Pack PDF">${ICONS.pdf} Pack</button>
              <button type="button" class="btn btn-xs" data-share-teacher="${l.id}" data-share-date="${escapeHtml(item.date)}" title="Copy Teacher Reminder">${ICONS.share}</button>
            </div>
          </div>
        </div>
      </article>`;
  };

  const groupsHtml = groups
    .map((group) => {
      const open = isGroupOpen(group);
      const tbaCount = group.teachingItems.filter((i) => isUnassigned(i)).length;
      const statusBadge =
        group.statusTag === "current"
          ? `<span class="term-status-pill is-current">This Term</span>`
          : group.statusTag === "next"
            ? `<span class="term-status-pill is-current">Next Term</span>`
            : group.statusTag === "past"
              ? `<span class="term-status-pill is-past">Past</span>`
              : "";
      const countLabel =
        group.teachingCount > 0
          ? `${group.teachingCount} ${group.teachingCount === 1 ? "Sunday" : "Sundays"}`
          : `${group.blockoutCount} ${group.blockoutCount === 1 ? "break" : "breaks"}`;

      return `
        <details class="term-group ${group.isPast ? "is-past" : ""}" data-term-key="${escapeHtml(group.key)}" ${open ? "open" : ""}>
          <summary class="term-group-header">
            <span class="term-group-title-wrap">
              <span class="term-chevron" aria-hidden="true">${ICONS.chevron}</span>
              <span class="term-group-title">${escapeHtml(group.label)}</span>
              ${statusBadge}
            </span>
            <span class="term-group-meta">
              <span class="term-meta-dates">${escapeHtml(countLabel)}${group.dateRange ? ` &middot; ${escapeHtml(group.dateRange)}` : ""}</span>
              ${group.storySummary ? `<span class="term-story-pill">${escapeHtml(group.storySummary)}</span>` : ""}
              ${tbaCount > 0 ? `<span class="term-tba-pill">${tbaCount} TBA</span>` : ""}
            </span>
          </summary>
          <div class="term-group-body">
            ${group.items.map(renderRow).join("")}
          </div>
        </details>`;
    })
    .join("");

  const allExpanded = groups.length > 0 && groups.every((g) => isGroupOpen(g));
  const showToggleAll = groups.length > 1 && !autoExpandAll;
  const activeFilterCount = countActiveScheduleFilters();

  return {
    filtered,
    years,
    teachers,
    unassignedCount,
    activeFilterCount,
    meta: { autoExpandAll, defaultExpandedKeys },
    html: `
      <div class="sched-summary-line">
        <span class="sched-summary-left">
          Showing <strong>${teachingCount}</strong> teaching Sunday${teachingCount === 1 ? "" : "s"}${
            groups.length > 1 ? ` across <strong>${groups.length}</strong> terms` : ""
          }${
            activeFilterCount > 0 && !store.scheduleFiltersOpen
              ? ` <span class="summary-sep">&middot;</span> <button type="button" class="link-btn" id="sched-inline-clear-filters">Clear ${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"}</button>`
              : ""
          }
        </span>
        <span class="sched-summary-actions">
          ${
            showToggleAll
              ? `<button type="button" class="link-btn" id="sched-toggle-all-terms">${allExpanded ? "Collapse to current term" : "Expand all terms"}</button>`
              : ""
          }
        </span>
      </div>
      <div class="schedule-timeline">
        ${groupsHtml || `<div class="empty-state">No Sundays match your current filters.${activeFilterCount > 0 ? ` <button type="button" class="link-btn" id="sched-empty-clear-filters">Clear filters</button>` : ""}</div>`}
      </div>
    `,
  };
}

function renderVolumeSection() {
  const q = store.searchQuery.trim();
  const ageFilter = store.ageFilter;
  const lessons = store.lessonsIndex.filter((l) => {
    if (store.homeTab !== "all" && l.volume !== store.homeTab) return false;
    const schedItem = getLessonScheduleItem(l, store.schedule);
    return matchesSearch(l, schedItem, q);
  });

  if (!lessons.length) {
    return `<div class="empty-state">No lessons matched "${escapeHtml(q)}". Try searching a Bible book, story name, Big Truth, Memory Verse, or craft.</div>`;
  }

  if (store.viewMode === "legacy") {
    return `
      <div class="detailed-list">
        ${lessons
          .map((l) => {
            const sched = getLessonScheduleItem(l, store.schedule);
            const filteredFiles = (l.files || []).filter(
              (f) => ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter
            );
            return `
              <article class="detailed-card">
                <button type="button" class="detailed-thumb" data-play-video="${l.id}" title="Watch ${escapeHtml(l.title)} video">
                  <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
                  <span class="thumb-play-dot" aria-hidden="true">${ICONS.play}</span>
                </button>
                <div class="detailed-body">
                  <div class="detailed-meta">
                    <span class="story-num">${escapeHtml(formatStoryBadge(l.story))}</span>
                    <span>${escapeHtml(l.passage)}</span>
                    ${sched ? `<span class="meta-dot">&bull;</span><span>${escapeHtml(formatDate(sched.date, true))}</span>` : ""}
                  </div>
                  <h3><a href="/lesson/${l.id}" data-open-lesson="${l.id}" data-ctx="volume">${escapeHtml(l.title)}</a></h3>
                  ${l.bigTruth ? `<p class="detailed-truth"><strong>Big Truth:</strong> ${escapeHtml(l.bigTruth)}</p>` : ""}
                  ${l.memoryVerse ? `<p class="detailed-verse"><em>“${escapeHtml(l.memoryVerse)}”</em> — ${escapeHtml(l.memoryVerseRef)}</p>` : ""}
                  <div class="detailed-files">
                    ${filteredFiles
                      .map(
                        (f) =>
                          `<a class="file-pill" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf} ${escapeHtml(formatAgeLabel(f.label, store.config))}</a>`
                      )
                      .join("")}
                    <button type="button" class="btn btn-xs" data-play-video="${l.id}">${ICONS.play} Video</button>
                    <button type="button" class="btn btn-xs btn-primary" data-open-lesson="${l.id}" data-ctx="volume">Open Lesson</button>
                  </div>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  return `
    <div class="lesson-grid">
      ${lessons
        .map((l) => {
          const sched = getLessonScheduleItem(l, store.schedule);
          return `
            <article class="story-card">
              <a href="/lesson/${l.id}" class="story-card-media" data-open-lesson="${l.id}" data-ctx="volume">
                <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
                <span class="story-card-badge">${escapeHtml(formatStoryPrefix(l.story))}</span>
                ${l.hasAudio ? `<span class="story-card-audio" title="Audio available">${ICONS.headphones}</span>` : ""}
              </a>
              <div class="story-card-body">
                <div class="story-card-meta">
                  <span>${escapeHtml(l.passage)}</span>
                  ${sched ? `<span class="story-card-date">${escapeHtml(formatShortDate(sched.date))}</span>` : ""}
                </div>
                <h3 class="story-card-title">
                  <a href="/lesson/${l.id}" data-open-lesson="${l.id}" data-ctx="volume">${escapeHtml(l.title)}</a>
                </h3>
                ${l.bigTruth ? `<p class="story-card-truth">${escapeHtml(l.bigTruth)}</p>` : ""}
                <div class="story-card-footer">
                  <button type="button" class="btn btn-xs btn-primary" data-open-lesson="${l.id}" data-ctx="volume">Lesson</button>
                  <button type="button" class="btn btn-xs" data-play-video="${l.id}" title="Watch Story Video">${ICONS.play} Video</button>
                  <button type="button" class="btn btn-xs" data-pack-id="${l.id}" title="Download Lesson Pack PDF">${ICONS.pdf} Pack</button>
                </div>
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

export function renderTeacherHome(container) {
  ensureToolsMenuDismiss();
  const isSched = store.homeTab === "schedule";
  const schedObj = isSched ? renderScheduleSection() : null;
  const labels = getAgeLabels(store.config);
  const activeFilterCount = schedObj ? schedObj.activeFilterCount : 0;
  let latestFilteredItems = schedObj ? schedObj.filtered : [];

  const filtersDrawerHtml =
    isSched && store.scheduleFiltersOpen && schedObj
      ? `<div class="filters-drawer" id="sched-filters-drawer">
          <div class="sched-filters">
            <div class="pill-group" role="group" aria-label="Time scope">
              <button type="button" class="pill-btn ${store.scheduleScope === "upcoming" ? "active" : ""}" data-sched-scope="upcoming">Upcoming</button>
              <button type="button" class="pill-btn ${store.scheduleScope === "all" ? "active" : ""}" data-sched-scope="all">All Dates</button>
            </div>
            <select id="sched-year-select" class="compact-select" aria-label="Filter by year">
              <option value="all" ${store.scheduleYearFilter === "all" ? "selected" : ""}>All Years</option>
              ${schedObj.years.map((y) => `<option value="${y}" ${store.scheduleYearFilter === y ? "selected" : ""}>${y}</option>`).join("")}
            </select>
            <select id="sched-term-select" class="compact-select" aria-label="Filter by NSW term">
              <option value="all" ${store.scheduleTermFilter === "all" ? "selected" : ""}>All Terms</option>
              <option value="1" ${store.scheduleTermFilter === "1" ? "selected" : ""}>Term 1</option>
              <option value="2" ${store.scheduleTermFilter === "2" ? "selected" : ""}>Term 2</option>
              <option value="3" ${store.scheduleTermFilter === "3" ? "selected" : ""}>Term 3</option>
              <option value="4" ${store.scheduleTermFilter === "4" ? "selected" : ""}>Term 4</option>
            </select>
            ${
              schedObj.teachers.length
                ? `<select id="sched-teacher-select" class="compact-select" aria-label="Filter by teacher">
                    <option value="all" ${store.scheduleTeacherFilter === "all" ? "selected" : ""}>All Teachers</option>
                    ${schedObj.teachers
                      .map(
                        (t) =>
                          `<option value="${escapeHtml(t)}" ${store.scheduleTeacherFilter === t ? "selected" : ""}>${escapeHtml(t)}</option>`
                      )
                      .join("")}
                  </select>`
                : ""
            }
            <button type="button" class="pill-btn pill-btn-outline ${store.scheduleOnlyTba ? "active" : ""}" id="sched-tba-btn">
              Needs Teacher (${schedObj.unassignedCount})
            </button>
            ${
              activeFilterCount > 0
                ? `<button type="button" class="link-btn" id="sched-clear-filters">Clear filters</button>`
                : ""
            }
          </div>
        </div>`
      : "";

  const browseSubbarHtml = !isSched
    ? `<div class="browse-subbar">
        <div class="tabs-scroll-wrap">
          <div class="term-tabs" role="tablist" aria-label="Filter by biblical section">
            <button type="button" class="tab-btn ${store.homeTab === "all" ? "active" : ""}" role="tab" data-vol="all">All (112)</button>
            ${VOLUMES.map(
              (v) =>
                `<button type="button" class="tab-btn ${store.homeTab === v.id ? "active" : ""}" role="tab" data-vol="${escapeHtml(v.id)}">${escapeHtml(v.short)}</button>`
            ).join("")}
          </div>
        </div>
        <div class="view-toggle" role="group" aria-label="View mode">
          <button type="button" class="view-btn ${store.viewMode === "grid" ? "active" : ""}" data-view="grid">Grid</button>
          <button type="button" class="view-btn ${store.viewMode === "legacy" ? "active" : ""}" data-view="legacy">Detailed</button>
        </div>
      </div>`
    : "";

  container.innerHTML = `
    ${renderUpNextHero()}
    <section class="controls">
      <div class="nav-bar nav-bar-compact">
        <div class="pill-group mode-switch" role="tablist" aria-label="Homepage view">
          <button type="button" class="pill-btn ${isSched ? "active" : ""}" role="tab" aria-selected="${isSched}" data-home-mode="schedule">Schedule</button>
          <button type="button" class="pill-btn ${!isSched ? "active" : ""}" role="tab" aria-selected="${!isSched}" data-home-mode="browse">Browse</button>
        </div>
        <div class="search-wrap search-wrap-grow">
          ${ICONS.search}
          <input
            type="search"
            id="home-search-input"
            placeholder="${isSched ? "Search story, passage, teacher..." : "Search story, passage, verse, craft..."}"
            value="${escapeHtml(store.searchQuery)}"
            aria-label="Search lessons"
          />
        </div>
        ${
          isSched
            ? `<div class="nav-bar-actions">
                <button
                  type="button"
                  class="btn btn-sm filter-trigger ${store.scheduleFiltersOpen ? "is-open" : ""} ${activeFilterCount > 0 ? "has-active" : ""}"
                  id="sched-filters-toggle"
                  aria-expanded="${store.scheduleFiltersOpen}"
                  aria-controls="sched-filters-drawer"
                >
                  ${ICONS.filter}
                  <span>Filters</span>
                  ${activeFilterCount > 0 ? `<span class="filter-count-badge">${activeFilterCount}</span>` : ""}
                </button>
                <details class="tools-menu" id="sched-tools-menu">
                  <summary class="btn btn-sm tools-trigger">
                    <span>Tools</span>
                    ${ICONS.chevron}
                  </summary>
                  <div class="tools-dropdown" role="menu">
                    <button type="button" class="tools-item" role="menuitem" id="sched-whatsapp-btn">
                      ${ICONS.copy}
                      <span>Copy WhatsApp Roster</span>
                    </button>
                    <button type="button" class="tools-item" role="menuitem" id="sched-ics-btn">
                      ${ICONS.calendar}
                      <span>Download Calendar (.ics)</span>
                    </button>
                    <button type="button" class="tools-item" role="menuitem" id="sched-term-pack-btn">
                      ${ICONS.pdf}
                      <span>Term PDF Pack</span>
                    </button>
                  </div>
                </details>
              </div>`
            : ""
        }
      </div>
      ${filtersDrawerHtml}
      ${browseSubbarHtml}
      ${
        store.ageFilter !== "all"
          ? `<div class="active-filter-banner">
              Filtering printables &amp; packs for <strong>${escapeHtml(store.ageFilter === "k2" ? labels.younger : labels.older)}</strong>
              <button type="button" class="link-btn" id="clear-age-filter">Show all ${escapeHtml(labels.all)}</button>
            </div>`
          : ""
      }
    </section>
    <section id="home-content-area">
      ${isSched ? schedObj.html : renderVolumeSection()}
    </section>
  `;

  // Bind top-level Schedule / Browse switch
  container.querySelectorAll("[data-home-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.homeMode === "schedule") {
        store.homeTab = "schedule";
      } else {
        store.homeTab = store.lastBrowseTab || "all";
      }
      renderTeacherHome(container);
    });
  });

  // Bind Browse volume tabs
  container.querySelectorAll("[data-vol]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.homeTab = btn.dataset.vol;
      store.lastBrowseTab = btn.dataset.vol;
      renderTeacherHome(container);
    });
  });

  // Bind Filters drawer toggle
  container.querySelector("#sched-filters-toggle")?.addEventListener("click", () => {
    store.scheduleFiltersOpen = !store.scheduleFiltersOpen;
    renderTeacherHome(container);
  });

  // Bind Tools menu actions
  const toolsMenu = container.querySelector("#sched-tools-menu");
  container.querySelector("#sched-whatsapp-btn")?.addEventListener("click", () => {
    if (toolsMenu) toolsMenu.open = false;
    copyTextToClipboard(buildWhatsAppRosterText(latestFilteredItems), "WhatsApp roster copied!");
  });

  container.querySelector("#sched-ics-btn")?.addEventListener("click", () => {
    if (toolsMenu) toolsMenu.open = false;
    downloadIcsEvents(latestFilteredItems, "HopeCCC-Sunday-School.ics");
  });

  container.querySelector("#sched-term-pack-btn")?.addEventListener("click", () => {
    if (toolsMenu) toolsMenu.open = false;
    openTermPackModal(latestFilteredItems);
  });

  // Bind view mode
  container.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.setViewMode(btn.dataset.view);
    });
  });

  // Clear age filter
  const clearAgeBtn = container.querySelector("#clear-age-filter");
  if (clearAgeBtn) {
    clearAgeBtn.addEventListener("click", () => store.setAgeFilter("all"));
  }

  // Search input
  const searchInput = container.querySelector("#home-search-input");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      store.searchQuery = searchInput.value;
      const area = container.querySelector("#home-content-area");
      if (area) {
        if (store.homeTab === "schedule") {
          const next = renderScheduleSection();
          latestFilteredItems = next.filtered;
          area.innerHTML = next.html;
          bindScheduleControls(container, next.meta);
        } else {
          area.innerHTML = renderVolumeSection();
          bindLessonLinksAndPacks(area);
        }
      }
    });
  }

  // Hero & shared actions (bind hero separately from #home-content-area to avoid double-binding)
  const heroEl = container.querySelector(".hero-card");
  if (heroEl) {
    bindTeacherChipButtons(heroEl);
    bindLessonLinksAndPacks(heroEl);
  }
  if (!isSched) {
    const area = container.querySelector("#home-content-area");
    if (area) bindLessonLinksAndPacks(area);
  }

  container.querySelectorAll("[data-hero-pack]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.heroPack));
      if (lesson) downloadWeeklyLessonPack(lesson, btn);
    });
  });

  container.querySelectorAll("[data-hero-present]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.heroPresent));
      if (lesson) openPresentMode(lesson, "big-truth");
    });
  });

  container.querySelectorAll("[data-share-teacher]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const lesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.shareTeacher));
      const item = store.schedule?.dateToItem.get(btn.dataset.shareDate);
      if (lesson) copyTeacherPrep(lesson, item);
    });
  });

  container.querySelectorAll("[data-share-parent]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.shareParent);
      const item = store.schedule?.dateToItem.get(btn.dataset.shareDate);
      try {
        const full = await store.loadLesson(id);
        copyParentBlurb(full, item);
      } catch {
        const meta = store.lessonsIndex.find((l) => l.id === id);
        if (meta) copyParentBlurb(meta, item);
      }
    });
  });

  if (isSched && schedObj) {
    bindScheduleFilterControls(container);
    bindScheduleControls(container, schedObj.meta);
  }
}

function bindLessonLinksAndPacks(root) {
  root.querySelectorAll("[data-open-lesson]").forEach((el) => {
    const go = (e) => {
      e.preventDefault();
      store.lastBrowseContext = el.dataset.ctx || (store.homeTab === "schedule" ? "schedule" : "volume");
      navigate(`/lesson/${el.dataset.openLesson}`);
    };
    el.addEventListener("click", go);
    if (el.getAttribute("role") === "button") {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") go(e);
      });
    }
  });

  root.querySelectorAll("[data-pack-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const lesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.packId));
      if (lesson) downloadWeeklyLessonPack(lesson, btn);
    });
  });

  root.querySelectorAll("[data-play-video]").forEach((el) => {
    const play = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const lesson = store.lessonsIndex.find((l) => l.id === Number(el.dataset.playVideo));
      if (lesson) openVideoModal(lesson);
    };
    el.addEventListener("click", play);
    if (el.getAttribute("role") === "button") {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") play(e);
      });
    }
  });
}

function bindScheduleFilterControls(container) {
  container.querySelectorAll("[data-sched-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.scheduleScope = btn.dataset.schedScope;
      renderTeacherHome(container);
    });
  });

  const yrSel = container.querySelector("#sched-year-select");
  if (yrSel) {
    yrSel.addEventListener("change", () => {
      store.scheduleYearFilter = yrSel.value;
      renderTeacherHome(container);
    });
  }

  const termSel = container.querySelector("#sched-term-select");
  if (termSel) {
    termSel.addEventListener("change", () => {
      store.scheduleTermFilter = termSel.value;
      renderTeacherHome(container);
    });
  }

  const tSel = container.querySelector("#sched-teacher-select");
  if (tSel) {
    tSel.addEventListener("change", () => {
      store.scheduleTeacherFilter = tSel.value;
      renderTeacherHome(container);
    });
  }

  const tbaBtn = container.querySelector("#sched-tba-btn");
  if (tbaBtn) {
    tbaBtn.addEventListener("click", () => {
      store.scheduleOnlyTba = !store.scheduleOnlyTba;
      renderTeacherHome(container);
    });
  }

  container.querySelector("#sched-clear-filters")?.addEventListener("click", () => {
    resetScheduleFilters();
    renderTeacherHome(container);
  });
}

function bindScheduleControls(container, scheduleMeta = {}) {
  const area = container.querySelector("#home-content-area") || container;
  bindTeacherChipButtons(area);
  bindLessonLinksAndPacks(area);

  const { autoExpandAll = false, defaultExpandedKeys = new Set() } = scheduleMeta;
  const termGroups = [...area.querySelectorAll(".term-group")];
  const toggleAllBtn = area.querySelector("#sched-toggle-all-terms");

  const syncToggleAllLabel = () => {
    if (!toggleAllBtn || !termGroups.length) return;
    const allOpen = termGroups.every((d) => d.open);
    toggleAllBtn.textContent = allOpen ? "Collapse to current term" : "Expand all terms";
  };

  termGroups.forEach((details) => {
    details.addEventListener("toggle", () => {
      if (!autoExpandAll && details.dataset.termKey) {
        store.termToggleOverrides.set(details.dataset.termKey, details.open);
      }
      syncToggleAllLabel();
    });
  });

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener("click", () => {
      const allOpen = termGroups.every((d) => d.open);
      if (allOpen) {
        store.termToggleOverrides.clear();
        termGroups.forEach((d) => {
          d.open = defaultExpandedKeys.has(d.dataset.termKey);
        });
      } else {
        termGroups.forEach((d) => {
          d.open = true;
          if (d.dataset.termKey) store.termToggleOverrides.set(d.dataset.termKey, true);
        });
      }
      syncToggleAllLabel();
    });
  }

  area.querySelector("#sched-inline-clear-filters")?.addEventListener("click", () => {
    resetScheduleFilters();
    renderTeacherHome(container);
  });

  area.querySelector("#sched-empty-clear-filters")?.addEventListener("click", () => {
    resetScheduleFilters();
    renderTeacherHome(container);
  });
}
