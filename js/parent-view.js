// ============================================================================
// STEALTH PARENT VIEW (PIN 0000)
// Clean, warm HopeCCC Sunday School site with ZERO mention of any other view.
// Shows: Schedule (dates & titles), Video, BibleGateway link, Big Truth,
//        Memory Verse, Family Discussion Qs, Coloring & Activity PDFs.
// ============================================================================

import { VOLUMES } from "./config.js";
import { openPresentMode } from "./present-mode.js";
import { navigate } from "./router.js";
import { getLessonScheduleItem, getNextSundayContext, groupTimelineByTerm } from "./schedule-engine.js";
import { store } from "./store.js";
import {
  ageGroupLabel,
  escapeHtml,
  formatAgeLabel,
  formatDate,
  formatShortDate,
  formatStoryBadge,
  formatStoryPrefix,
  getAgeLabels,
  getLocalIsoDate,
  getStoryKeywords,
  ICONS,
  prefersReducedMotion,
} from "./utils.js";
import { openVideoModal } from "./video-modal.js";

function matchesParentSearch(lesson, q) {
  if (!q) return true;
  const hay = [
    lesson.story,
    `story ${lesson.story}`,
    lesson.title,
    lesson.passage,
    lesson.volume,
    lesson.bigTruth,
    lesson.memoryVerse,
    lesson.memoryVerseRef,
    getStoryKeywords(lesson.story),
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((tok) => hay.includes(tok));
}

function getParentAdjacent(lesson) {
  if (store.lastBrowseContext === "schedule" && store.schedule) {
    const teaching = store.schedule.timeline.filter((t) => t.kind !== "blockout" && t.lesson);
    const idx = teaching.findIndex((t) => Number(t.lesson.id) === Number(lesson.id));
    if (idx >= 0) {
      return {
        prev: idx > 0 ? { lesson: teaching[idx - 1].lesson, date: teaching[idx - 1].date } : null,
        next: idx < teaching.length - 1 ? { lesson: teaching[idx + 1].lesson, date: teaching[idx + 1].date } : null,
      };
    }
  }
  const idx = store.lessonsIndex.findIndex((l) => Number(l.id) === Number(lesson.id));
  return {
    prev: idx > 0 ? { lesson: store.lessonsIndex[idx - 1], date: null } : null,
    next: idx >= 0 && idx < store.lessonsIndex.length - 1 ? { lesson: store.lessonsIndex[idx + 1], date: null } : null,
  };
}

export function renderParentHome(container) {
  const ctx = getNextSundayContext(store.schedule);
  const heroItem = ctx.nextTeaching;
  const pastItem = ctx.pastTeaching;
  const isSched = store.homeTab === "schedule";
  const labels = getAgeLabels(store.config);

  const useHeroLoop = Boolean(heroItem?.lesson?.videoLoop && !prefersReducedMotion());
  const heroHtml = heroItem?.lesson
    ? `<section class="hero-card">
        ${
          ctx.isBreakThisWeek
            ? `<div class="hero-break-banner">
                <strong>This Sunday (${escapeHtml(formatShortDate(ctx.nextAny.date))}):</strong>
                ${escapeHtml(ctx.nextAny.label)} &mdash; next story is on ${escapeHtml(formatDate(heroItem.date))}.
              </div>`
            : ""
        }
        <div class="hero-grid">
          <div class="hero-art-wrap" data-play-video="${heroItem.lesson.id}" role="button" tabindex="0" aria-label="Watch ${escapeHtml(heroItem.lesson.title)} story video">
            ${
              useHeroLoop
                ? `<video class="hero-art" autoplay loop muted playsinline poster="${escapeHtml(heroItem.lesson.cardImage)}">
                    <source src="${escapeHtml(heroItem.lesson.videoLoop)}" type="video/mp4" />
                  </video>`
                : `<img class="hero-art" src="${escapeHtml(heroItem.lesson.cardImage)}" alt="${escapeHtml(heroItem.lesson.title)}" />`
            }
            <span class="hero-art-badge">${escapeHtml(formatStoryBadge(heroItem.lesson.story))}</span>
            <span class="thumb-play-pill" aria-hidden="true">${ICONS.play} Watch</span>
          </div>
          <div class="hero-body">
            <div class="hero-meta-row">
              <span class="hero-kicker">${ctx.isBreakThisWeek ? "Coming Up Next" : "Up Next"}</span>
              <span class="hero-date">${ICONS.calendar} ${escapeHtml(formatDate(heroItem.date, true))}</span>
            </div>
            <h2 class="hero-title">
              <a href="/lesson/${heroItem.lesson.id}" data-open-lesson="${heroItem.lesson.id}" data-ctx="schedule">${escapeHtml(heroItem.lesson.title)}</a>
            </h2>
            <p class="hero-passage">
              <a href="${escapeHtml(heroItem.lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="passage-link">
                Read ${escapeHtml(heroItem.lesson.passage)} on BibleGateway ${ICONS.external}
              </a>
            </p>
            ${heroItem.lesson.bigTruth ? `<p class="hero-truth"><strong>Big Truth:</strong> ${escapeHtml(heroItem.lesson.bigTruth)}</p>` : ""}
            <div class="hero-actions">
              <button type="button" class="btn btn-primary" data-play-video="${heroItem.lesson.id}">
                ${ICONS.play} Watch Video
              </button>
              <button type="button" class="btn" data-open-lesson="${heroItem.lesson.id}" data-ctx="schedule">
                ${ICONS.book} Discussion &amp; Sheets
              </button>
              ${
                pastItem?.lesson
                  ? `<button type="button" class="btn" data-open-lesson="${pastItem.lesson.id}" data-ctx="schedule">
                      Last Week: ${escapeHtml(pastItem.lesson.title)}
                    </button>`
                  : ""
              }
            </div>
          </div>
        </div>
      </section>`
    : "";

  const renderContent = () => {
    const q = store.searchQuery.trim();
    if (isSched) {
      const todayIso = getLocalIsoDate();
      const allTimeline = store.schedule?.timeline || [];
      const hasPastDates = allTimeline.some((item) => item.date < todayIso);
      const timeline = allTimeline.filter((item) => {
        if (store.scheduleScope === "upcoming" && item.date < todayIso) return false;
        if (item.kind === "blockout") return !q;
        return item.lesson && matchesParentSearch(item.lesson, q);
      });

      const teachingCount = timeline.filter((i) => i.kind !== "blockout" && i.lesson).length;
      const { groups, defaultExpandedKeys } = groupTimelineByTerm(timeline, todayIso);
      const autoExpandAll = Boolean(q);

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
                <span class="badge-holiday">Holiday Break</span>
                <strong>${escapeHtml(item.label)}</strong>
              </div>
            </div>`;
        }
        const l = item.lesson;
        return `
          <article class="sched-row ${item.kind === "special" ? "is-special" : ""}">
            <div class="sched-date-col">
              <span class="sched-day">${escapeHtml(formatShortDate(item.date))}</span>
              <span class="sched-year">${escapeHtml(yr)}</span>
            </div>
            <button type="button" class="sched-thumb" data-play-video="${l.id}" title="Watch ${escapeHtml(l.title)} video">
              <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
              <span class="thumb-play-dot" aria-hidden="true">${ICONS.play}</span>
            </button>
            <div class="sched-main">
              <div class="sched-title-row">
                <span class="story-num">${escapeHtml(formatStoryPrefix(l.story))}</span>
                <a href="/lesson/${l.id}" class="sched-title" data-open-lesson="${l.id}" data-ctx="schedule">${escapeHtml(l.title)}</a>
                <a href="${escapeHtml(l.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="sched-passage passage-link">${escapeHtml(l.passage)} ${ICONS.external}</a>
              </div>
              ${l.bigTruth ? `<p class="sched-truth">${escapeHtml(l.bigTruth)}</p>` : ""}
              <div class="sched-bottom-row">
                <div class="parent-file-pills">
                  ${(l.parentFiles || [])
                    .filter((f) => store.ageFilter === "all" || f.age === store.ageFilter)
                    .map(
                      (f) =>
                        `<a class="file-pill" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf} ${escapeHtml(formatAgeLabel(f.label, store.config))}</a>`
                    )
                    .join("")}
                </div>
                <div class="sched-row-actions">
                  <button type="button" class="btn btn-xs" data-play-video="${l.id}">${ICONS.play} Video</button>
                  <button type="button" class="btn btn-xs btn-primary" data-open-lesson="${l.id}" data-ctx="schedule">Open Story</button>
                </div>
              </div>
            </div>
          </article>`;
      };

      const groupsHtml = groups
        .map((group) => {
          const open = isGroupOpen(group);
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

      return {
        meta: { autoExpandAll, defaultExpandedKeys },
        html: `
          <div class="sched-summary-line">
            <span class="sched-summary-left">
              Showing <strong>${teachingCount}</strong> ${teachingCount === 1 ? "story" : "stories"}${
                groups.length > 1 ? ` across <strong>${groups.length}</strong> terms` : ""
              }
            </span>
            <span class="sched-summary-actions">
              ${
                hasPastDates || store.scheduleScope === "all"
                  ? `<button type="button" class="link-btn" id="parent-toggle-past">${store.scheduleScope === "all" ? "Upcoming only" : "Show past dates"}</button>`
                  : ""
              }
              ${
                showToggleAll
                  ? `<button type="button" class="link-btn" id="parent-toggle-all-terms">${allExpanded ? "Collapse to current term" : "Expand all terms"}</button>`
                  : ""
              }
            </span>
          </div>
          <div class="schedule-timeline">${groupsHtml || `<div class="empty-state">No stories matched your search.</div>`}</div>
        `,
      };
    }

    const lessons = store.lessonsIndex.filter((l) => {
      if (store.homeTab !== "all" && l.volume !== store.homeTab) return false;
      return matchesParentSearch(l, q);
    });

    if (!lessons.length) {
      return {
        meta: {},
        html: `<div class="empty-state">No stories matched "${escapeHtml(q)}".</div>`,
      };
    }

    return {
      meta: {},
      html: `
        <div class="lesson-grid">
          ${lessons
            .map((l) => {
              const sched = getLessonScheduleItem(l, store.schedule);
              return `
                <article class="story-card">
                  <a href="/lesson/${l.id}" class="story-card-media" data-open-lesson="${l.id}" data-ctx="volume">
                    <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
                    <span class="story-card-badge">${escapeHtml(formatStoryPrefix(l.story))}</span>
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
                      <button type="button" class="btn btn-xs btn-primary" data-open-lesson="${l.id}" data-ctx="volume">Open Story</button>
                      <button type="button" class="btn btn-xs" data-play-video="${l.id}">${ICONS.play} Video</button>
                    </div>
                  </div>
                </article>`;
            })
            .join("")}
        </div>
      `,
    };
  };

  const initialContent = renderContent();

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
      </div>`
    : "";

  container.innerHTML = `
    ${heroHtml}
    <section class="controls">
      <div class="nav-bar nav-bar-compact">
        <div class="pill-group mode-switch" role="tablist" aria-label="Homepage view">
          <button type="button" class="pill-btn ${isSched ? "active" : ""}" role="tab" aria-selected="${isSched}" data-home-mode="schedule">Schedule</button>
          <button type="button" class="pill-btn ${!isSched ? "active" : ""}" role="tab" aria-selected="${!isSched}" data-home-mode="browse">Browse</button>
        </div>
        <div class="search-wrap search-wrap-grow">
          ${ICONS.search}
          <input type="search" id="parent-search" placeholder="Search story, Bible book, or verse..." value="${escapeHtml(store.searchQuery)}" aria-label="Search stories" />
        </div>
      </div>
      ${browseSubbarHtml}
      ${
        store.ageFilter !== "all"
          ? `<div class="active-filter-banner">
              Showing activity &amp; coloring sheets for <strong>${escapeHtml(ageGroupLabel(store.ageFilter, store.config))}</strong>
              <button type="button" class="link-btn" id="parent-clear-age">Show all ${escapeHtml(labels.all)}</button>
            </div>`
          : ""
      }
    </section>
    <section id="parent-home-area">${initialContent.html}</section>
  `;

  const bindArea = (root, meta = {}) => {
    const { autoExpandAll = false, defaultExpandedKeys = new Set() } = meta;
    const termGroups = [...root.querySelectorAll(".term-group")];
    const toggleAllBtn = root.querySelector("#parent-toggle-all-terms");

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

    root.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        store.lastBrowseContext = el.dataset.ctx || "schedule";
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });
    root.querySelector("#parent-toggle-past")?.addEventListener("click", () => {
      store.scheduleScope = store.scheduleScope === "all" ? "upcoming" : "all";
      renderParentHome(container);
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
  };

  bindArea(container, initialContent.meta);

  container.querySelectorAll("[data-home-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.homeMode === "schedule") {
        store.homeTab = "schedule";
      } else {
        store.homeTab = store.lastBrowseTab || "all";
      }
      renderParentHome(container);
    });
  });

  container.querySelectorAll("[data-vol]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.homeTab = btn.dataset.vol;
      store.lastBrowseTab = btn.dataset.vol;
      renderParentHome(container);
    });
  });

  container.querySelector("#parent-clear-age")?.addEventListener("click", () => {
    store.setAgeFilter("all");
  });

  const inp = container.querySelector("#parent-search");
  if (inp) {
    inp.addEventListener("input", () => {
      store.searchQuery = inp.value;
      const area = container.querySelector("#parent-home-area");
      if (area) {
        const next = renderContent();
        area.innerHTML = next.html;
        bindArea(area, next.meta);
      }
    });
  }
}

export async function renderParentLessonView(container, lessonIdToken) {
  const meta = store.findLessonMetaByIdOrStory(lessonIdToken);
  if (!meta) {
    container.innerHTML = `<div class="empty-state">Story not found. <button type="button" class="btn btn-primary" id="p-nf-home">Back to Schedule</button></div>`;
    container.querySelector("#p-nf-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  container.innerHTML = `<div class="loading-state">Loading ${escapeHtml(meta.title)}...</div>`;

  let lesson;
  try {
    lesson = await store.loadLesson(meta.id);
  } catch {
    container.innerHTML = `<div class="empty-state">Could not load this story.</div>`;
    return;
  }

  let playingHeroVideo = false;

  function paint() {
    const sched = getLessonScheduleItem(lesson, store.schedule);
    const adj = getParentAdjacent(lesson);
    const useLoopVideo = Boolean(lesson.videoLoop && !prefersReducedMotion());
    const ageFilter = store.ageFilter;
    const files = (lesson.parentFiles || []).filter(
      (f) => ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter
    );
    const questions = lesson.discussion?.questions || [];

    container.innerHTML = `
      <div class="lesson-page parent-lesson-page">
        <div class="lesson-breadcrumb-bar">
          <button type="button" class="btn btn-sm" id="parent-back-btn">${ICONS.back} Back to Schedule</button>
          ${sched ? `<span class="context-date">${ICONS.calendar} <strong>${escapeHtml(formatDate(sched.date, true))}</strong></span>` : ""}
        </div>

        <section class="lesson-hero">
          ${
            playingHeroVideo
              ? `<div class="lesson-hero-video-embed">
                  <iframe
                    src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?autoplay=1&rel=0"
                    title="${escapeHtml(lesson.title)}"
                    allow="autoplay; fullscreen; picture-in-picture; web-share"
                    allowfullscreen
                  ></iframe>
                  <button type="button" class="hero-video-close" id="p-close-video">&times; Close Video</button>
                </div>`
              : `<div class="lesson-hero-media">
                  ${
                    useLoopVideo
                      ? `<video class="lesson-hero-loop" autoplay loop muted playsinline poster="${escapeHtml(lesson.artwork?.banner || lesson.artwork?.card || "")}">
                          <source src="${escapeHtml(lesson.videoLoop)}" type="video/mp4" />
                        </video>`
                      : `<img class="lesson-hero-img" src="${escapeHtml(lesson.artwork?.banner || lesson.artwork?.card || "")}" alt="${escapeHtml(lesson.title)}" />`
                  }
                  <div class="lesson-hero-scrim"></div>
                  <div class="lesson-hero-content">
                    <div class="lesson-hero-meta">
                      <span class="hero-pill">${escapeHtml(formatStoryBadge(lesson.story))}</span>
                      <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="hero-passage-link">
                        Read ${escapeHtml(lesson.passage)} on BibleGateway ${ICONS.external}
                      </a>
                    </div>
                    <h1 class="lesson-hero-title">${escapeHtml(lesson.title)}</h1>
                    <div class="lesson-hero-cta">
                      <button type="button" class="btn btn-play-hero" id="p-play-video">${ICONS.play} Watch Story Video</button>
                      <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-glass">
                        ${ICONS.book} Read ${escapeHtml(lesson.passage)} ${ICONS.external}
                      </a>
                    </div>
                  </div>
                </div>`
          }
        </section>

        <div class="parent-cards-stack">
          <div class="overview-truth-grid">
            <div class="callout-card callout-teach">
              <div class="callout-head">
                <span class="phase-pill phase-teach">The Big Truth</span>
                <button type="button" class="btn btn-xs" data-p-present="big-truth">${ICONS.present} Full Screen</button>
              </div>
              <blockquote class="callout-quote">${escapeHtml(lesson.bigTruth?.text || "")}</blockquote>
            </div>
            <div class="callout-card callout-engage">
              <div class="callout-head">
                <span class="phase-pill phase-engage">Memory Verse</span>
                <button type="button" class="btn btn-xs" data-p-present="memory-verse">${ICONS.present} Full Screen</button>
              </div>
              <blockquote class="callout-quote">“${escapeHtml(lesson.memoryVerse?.text || "")}”</blockquote>
              <p class="callout-ref">${escapeHtml(lesson.memoryVerse?.reference || "")}</p>
            </div>
          </div>

          <section class="lesson-article phase-accent-engage">
            <div class="article-head">
              <div>
                <span class="phase-pill phase-engage">Talk Together</span>
                <h2>Family Discussion Questions</h2>
                <p class="article-meta">Great for the drive home, dinner table, or bedtime.</p>
              </div>
              <div class="article-head-actions">
                <button type="button" class="btn btn-sm" id="p-disc-expand">Show All Takeaways</button>
                <button type="button" class="btn btn-sm" id="p-disc-collapse">Hide All</button>
              </div>
            </div>
            <ol class="discussion-list">
              ${questions
                .map(
                  (q, i) => `
                  <li class="discussion-item">
                    <div class="discussion-q-row">
                      <span class="disc-num-badge">${i + 1}</span>
                      <div class="discussion-q-text">${escapeHtml(q.question)}</div>
                    </div>
                    ${
                      q.takeaway
                        ? `<details class="takeaway-drawer">
                            <summary>Takeaway</summary>
                            <p>${escapeHtml(q.takeaway)}</p>
                          </details>`
                        : ""
                    }
                  </li>`
                )
                .join("")}
            </ol>
          </section>

          <section class="lesson-article">
            <span class="phase-pill">At-Home Printables</span>
            <h2>Coloring &amp; Activity Sheets</h2>
            <p class="article-meta">Download and print at home for coloring time or catching up.</p>
            <div class="pdf-grid">
              ${files
                .map(
                  (f) => `
                  <a class="pdf-card" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">
                    <span class="pdf-card-icon">${ICONS.pdf}</span>
                    <span class="pdf-card-info">
                      <strong>${escapeHtml(formatAgeLabel(f.label, store.config))}</strong>
                      <small>${escapeHtml(ageGroupLabel(f.age || "all", store.config))}</small>
                    </span>
                    <span class="pdf-card-dl">${ICONS.download}</span>
                  </a>`
                )
                .join("")}
            </div>
          </section>
        </div>

        <nav class="lesson-prev-next" aria-label="Adjacent stories">
          <div class="prev-next-grid">
            ${
              adj.prev
                ? `<button type="button" class="prev-next-card" data-p-jump="${adj.prev.lesson.id}">
                    <small>&larr; Previous${adj.prev.date ? ` &bull; ${escapeHtml(formatDate(adj.prev.date))}` : ""}</small>
                    <strong>${escapeHtml(formatStoryBadge(adj.prev.lesson.story))}: ${escapeHtml(adj.prev.lesson.title)}</strong>
                  </button>`
                : `<div></div>`
            }
            ${
              adj.next
                ? `<button type="button" class="prev-next-card align-right" data-p-jump="${adj.next.lesson.id}">
                    <small>Next${adj.next.date ? ` &bull; ${escapeHtml(formatDate(adj.next.date))}` : ""} &rarr;</small>
                    <strong>${escapeHtml(formatStoryBadge(adj.next.lesson.story))}: ${escapeHtml(adj.next.lesson.title)}</strong>
                  </button>`
                : `<div></div>`
            }
          </div>
        </nav>
      </div>
    `;

    container.querySelector("#parent-back-btn")?.addEventListener("click", () => navigate("/"));
    container.querySelector("#p-play-video")?.addEventListener("click", () => {
      playingHeroVideo = true;
      paint();
    });
    container.querySelector("#p-close-video")?.addEventListener("click", () => {
      playingHeroVideo = false;
      paint();
    });
    container.querySelectorAll("[data-p-present]").forEach((btn) => {
      btn.addEventListener("click", () => openPresentMode(lesson, btn.dataset.pPresent));
    });
    container.querySelector("#p-disc-expand")?.addEventListener("click", () => {
      container.querySelectorAll(".takeaway-drawer").forEach((d) => {
        d.open = true;
      });
    });
    container.querySelector("#p-disc-collapse")?.addEventListener("click", () => {
      container.querySelectorAll(".takeaway-drawer").forEach((d) => {
        d.open = false;
      });
    });
    container.querySelectorAll("[data-p-jump]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(`/lesson/${btn.dataset.pJump}`));
    });
  }

  paint();
}
