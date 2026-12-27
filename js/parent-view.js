// ============================================================================
// STEALTH PARENT VIEW (PIN 0000) — Crossway Parchment & Full-Bleed Lesson Look
// Clean, warm HopeCCC Sunday School site with ZERO mention of any other view.
// Shows: Schedule (dates & titles), Video, BibleGateway link, Big Truth,
//        Memory Verse, Family Discussion Qs, Coloring & Activity PDFs.
// ============================================================================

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

function buildParentQrSvg(url) {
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

export function renderParentHome(container) {
  const ctx = getNextSundayContext(store.schedule);
  const nextTeachingDate = ctx?.nextTeaching?.date || null;

  function buildParentFiltered() {
    const q = store.searchQuery.trim();
    const todayIso = getLocalIsoDate();
    const allTimeline = store.schedule?.timeline || [];
    const hasPastDates = allTimeline.some((item) => item.date < todayIso);
    const timeline = allTimeline.filter((item) => {
      if (store.scheduleScope === "upcoming" && item.date < todayIso) return false;
      if (item.kind === "blockout") return !q;
      return item.lesson && matchesParentSearch(item.lesson, q);
    });
    const teachingCount = timeline.filter((i) => i.kind !== "blockout" && i.lesson).length;
    const { groups } = groupTimelineByTerm(timeline, todayIso);
    return { timeline, groups, teachingCount, hasPastDates };
  }

  function renderParentRows(groups) {
    if (!groups.length) {
      return `<tr><td colspan="3" class="tbs-planner-empty">No stories matched your search.</td></tr>`;
    }
    const rows = [];
    for (const group of groups) {
      rows.push(`
        <tr class="tbs-planner-term-row">
          <td colspan="3">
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
                }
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
              <td colspan="2"><span class="skip-readonly">${escapeHtml(item.label)}</span></td>
            </tr>
          `);
          continue;
        }
        const l = item.lesson;
        const isNext = item.date === nextTeachingDate;
        const files = l.parentFiles || [];
        rows.push(`
          <tr class="${item.kind === "special" ? "is-special" : ""} ${isNext ? "is-next-sunday" : ""}">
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
                  <a href="${escapeHtml(l.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="lesson-inline-link">${escapeHtml(l.passage)} ${ICONS.external}</a>
                  <button type="button" class="lesson-inline-link" data-play-video="${l.id}">Watch Video</button>
                </div>
              </div>
            </td>
            <td class="col-parent-files no-print">
              <div class="tbs-parent-row-files">
                ${files
                  .map(
                    (f) =>
                      `<a class="tbs-pdf-chip" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(formatAgeLabel(f.label, store.config))}</span></a>`
                  )
                  .join("")}
              </div>
            </td>
          </tr>
        `);
      }
    }
    return rows.join("");
  }

  const data = buildParentFiltered();
  const qrSvg = buildParentQrSvg(window.location.origin);
  const rangeStr = data.timeline.length
    ? `${formatShortDate(data.timeline[0].date)} ${data.timeline[0].date.slice(0, 4)} – ${formatShortDate(data.timeline[data.timeline.length - 1].date)} ${data.timeline[data.timeline.length - 1].date.slice(0, 4)}`
    : "";

  container.innerHTML = `
    <section class="tbs-planner-wrap">
      <div class="tbs-sched-print-header">
        <div class="tbs-sched-print-left">
          <div class="tbs-sched-print-eyebrow">${escapeHtml(store.config.churchName)} &bull; The Biggest Story</div>
          <h1 class="tbs-sched-print-title">Sunday School Story Schedule</h1>
          <div class="tbs-sched-print-range">${escapeHtml(rangeStr)}</div>
        </div>
        ${
          qrSvg
            ? `<div class="tbs-sched-print-qr">
                <div class="tbs-sched-print-qr-svg">${qrSvg}</div>
                <span class="tbs-sched-print-qr-caption">Scan to watch videos<br>&amp; print sheets</span>
              </div>`
            : ""
        }
      </div>

      <div class="tbs-planner-head no-print">
        <div>
          <span class="tbs-kicker-meta is-teach">${escapeHtml(store.config.churchName)}</span>
          <h1 class="tbs-planner-title">Sunday School Schedule</h1>
          <p class="tbs-planner-sub">
            See what Bible story your kids are learning each Sunday, watch the video together, and download coloring or activity pages.
          </p>
        </div>
        <div class="tbs-planner-actions">
          <button type="button" class="tbs-pill-btn" id="parent-print-btn">
            ${ICONS.print}
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      <section class="tbs-planner-filters no-print" aria-label="Filter schedule">
        <div class="tbs-planner-filter-grid">
          <div class="search-wrap tbs-planner-search">
            ${ICONS.search}
            <input
              type="search"
              id="parent-search"
              value="${escapeHtml(store.searchQuery)}"
              placeholder="Search scheduled stories by title, Bible book, or verse..."
              aria-label="Search stories"
            />
          </div>
          ${
            data.hasPastDates || store.scheduleScope === "all"
              ? `<div class="pill-group" role="group" aria-label="Time scope">
                  <button type="button" class="pill-btn ${store.scheduleScope === "upcoming" ? "active" : ""}" data-p-scope="upcoming">Upcoming</button>
                  <button type="button" class="pill-btn ${store.scheduleScope === "all" ? "active" : ""}" data-p-scope="all">All Dates</button>
                </div>`
              : ""
          }
        </div>
        <div class="tbs-planner-meta-line">
          <span id="parent-count-text">Showing <strong>${data.teachingCount}</strong> ${data.teachingCount === 1 ? "story" : "stories"}</span>
        </div>
      </section>

      <div class="tbs-planner-table-wrap">
        <table class="tbs-planner-table">
          <thead>
            <tr>
              <th class="col-date">Date</th>
              <th class="col-lesson">Story</th>
              <th class="col-parent-files no-print">At Home</th>
            </tr>
          </thead>
          <tbody id="parent-tbody">
            ${renderParentRows(data.groups)}
          </tbody>
        </table>
      </div>

      <p class="tbs-sched-print-footer">
        ${escapeHtml(store.config.churchName)} &bull; The Biggest Story (Crossway)
      </p>
    </section>
  `;

  function bindRows(root) {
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
  }

  const tbody = container.querySelector("#parent-tbody");
  if (tbody) bindRows(tbody);

  container.querySelector("#parent-print-btn")?.addEventListener("click", () => window.print());

  container.querySelectorAll("[data-p-scope]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.scheduleScope = btn.dataset.pScope;
      renderParentHome(container);
    });
  });

  const inp = container.querySelector("#parent-search");
  const countEl = container.querySelector("#parent-count-text");
  if (inp && tbody) {
    inp.addEventListener("input", () => {
      store.searchQuery = inp.value;
      const next = buildParentFiltered();
      tbody.innerHTML = renderParentRows(next.groups);
      if (countEl) {
        countEl.innerHTML = `Showing <strong>${next.teachingCount}</strong> ${next.teachingCount === 1 ? "story" : "stories"}`;
      }
      bindRows(tbody);
    });
  }
}

export async function renderParentLessonView(container, lessonIdToken) {
  const meta = store.findLessonMetaByIdOrStory(lessonIdToken);
  if (!meta) {
    container.innerHTML = `<div class="container"><div class="empty-state">Story not found. <button type="button" class="btn btn-primary" id="p-nf-home">Back to Schedule</button></div></div>`;
    container.querySelector("#p-nf-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  container.innerHTML = `<div class="container"><div class="loading-state">Loading ${escapeHtml(meta.title)}...</div></div>`;

  let lesson;
  try {
    lesson = await store.loadLesson(meta.id);
  } catch {
    container.innerHTML = `<div class="container"><div class="empty-state">Could not load this story.</div></div>`;
    return;
  }

  let playingHeroVideo = false;

  function paint() {
    const sched = getLessonScheduleItem(lesson, store.schedule);
    const adj = getParentAdjacent(lesson);
    const useLoopVideo = Boolean(lesson.videoLoop && !prefersReducedMotion());
    const files = lesson.parentFiles || [];
    const questions = lesson.discussion?.questions || [];

    container.innerHTML = `
      <div class="tbs-lesson-landing parent-lesson-page">
        <div class="tbs-graphic-banner">
          ${
            playingHeroVideo
              ? `<div class="tbs-banner-video-embed">
                  <iframe
                    src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?autoplay=1&rel=0"
                    title="${escapeHtml(lesson.title)}"
                    allow="autoplay; fullscreen; picture-in-picture; web-share"
                    allowfullscreen
                  ></iframe>
                  <button type="button" class="hero-video-close" id="p-close-video">&times; Close Video</button>
                </div>`
              : `${
                  useLoopVideo
                    ? `<video class="tbs-banner-media" autoplay loop muted playsinline poster="${escapeHtml(lesson.artwork?.banner || lesson.artwork?.card || "")}">
                        <source src="${escapeHtml(lesson.videoLoop)}" type="video/mp4" />
                      </video>`
                    : `<img class="tbs-banner-media" src="${escapeHtml(lesson.artwork?.banner || lesson.artwork?.card || "")}" alt="${escapeHtml(lesson.title)}" />`
                }
                <div class="tbs-graphic-overlay">
                  <span class="tbs-banner-meta">
                    ${escapeHtml(formatStoryBadge(lesson.story))} &bull; ${escapeHtml(lesson.passage)}${sched ? ` &bull; ${escapeHtml(formatDate(sched.date))}` : ""}
                  </span>
                  <h1 class="tbs-banner-title">${escapeHtml(lesson.title)}</h1>
                  <div class="tbs-banner-cta">
                    <button type="button" class="tbs-banner-btn is-play" id="p-play-video">
                      ${ICONS.play} <span>Watch Story Video</span>
                    </button>
                    <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="tbs-banner-btn">
                      ${ICONS.book} <span>Read ${escapeHtml(lesson.passage)}</span> ${ICONS.external}
                    </a>
                  </div>
                </div>`
          }
        </div>

        <section class="tbs-marketing-row tbs-parent-content">
          <div class="tbs-overview-strip">
            <div class="tbs-overview-card is-truth">
              <div class="tbs-overview-card-head">
                <span class="tbs-overview-kicker">The Big Truth</span>
                <button type="button" class="tbs-mini-present" data-p-present="big-truth">
                  ${ICONS.present} Full Screen
                </button>
              </div>
              <p class="tbs-overview-quote">${escapeHtml(lesson.bigTruth?.text || "")}</p>
            </div>
            <div class="tbs-overview-card is-verse">
              <div class="tbs-overview-card-head">
                <span class="tbs-overview-kicker">Memory Verse</span>
                <button type="button" class="tbs-mini-present" data-p-present="memory-verse">
                  ${ICONS.present} Full Screen
                </button>
              </div>
              <p class="tbs-overview-quote">“${escapeHtml(lesson.memoryVerse?.text || "")}”</p>
              <span class="tbs-overview-ref">${escapeHtml(lesson.memoryVerse?.reference || "")}</span>
            </div>
          </div>

          <div class="tbs-parent-sections">
            <section class="tbs-parent-card">
              <div class="tbs-article-head">
                <div>
                  <span class="tbs-kicker-meta is-engage">Talk Together</span>
                  <h2>Family Discussion Questions</h2>
                  <p class="tbs-article-meta">Great for the drive home, dinner table, or bedtime.</p>
                </div>
                <div class="article-head-actions">
                  <button type="button" class="tbs-pill-btn" id="p-disc-expand">Show Takeaways</button>
                  <button type="button" class="tbs-pill-btn" id="p-disc-collapse">Hide All</button>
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

            ${
              files.length
                ? `<section class="tbs-parent-card">
                    <span class="tbs-kicker-meta is-read">At-Home Printables</span>
                    <h2>Coloring &amp; Activity Sheets</h2>
                    <p class="tbs-article-meta">Download and print at home for coloring time or catching up.</p>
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
                  </section>`
                : ""
            }
          </div>

          ${
            adj.prev || adj.next
              ? `<nav class="tbs-lesson-nav" aria-label="Adjacent stories">
                  ${
                    adj.prev
                      ? `<a href="/lesson/${adj.prev.lesson.id}" class="tbs-lesson-nav-link is-prev" data-p-jump="${adj.prev.lesson.id}">
                          <span class="tbs-lesson-nav-dir">&larr; Previous${adj.prev.date ? ` • ${escapeHtml(formatDate(adj.prev.date))}` : ""}</span>
                          <span class="tbs-lesson-nav-title">${escapeHtml(formatStoryBadge(adj.prev.lesson.story))}: ${escapeHtml(adj.prev.lesson.title)}</span>
                        </a>`
                      : `<span></span>`
                  }
                  ${
                    adj.next
                      ? `<a href="/lesson/${adj.next.lesson.id}" class="tbs-lesson-nav-link is-next" data-p-jump="${adj.next.lesson.id}">
                          <span class="tbs-lesson-nav-dir">Next${adj.next.date ? ` • ${escapeHtml(formatDate(adj.next.date))}` : ""} &rarr;</span>
                          <span class="tbs-lesson-nav-title">${escapeHtml(formatStoryBadge(adj.next.lesson.story))}: ${escapeHtml(adj.next.lesson.title)}</span>
                        </a>`
                      : ""
                  }
                </nav>`
              : ""
          }
        </section>
      </div>
    `;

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
    container.querySelectorAll("[data-p-jump]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(`/lesson/${el.dataset.pJump}`);
      });
    });
  }

  paint();
}
