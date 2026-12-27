// ============================================================================
// FULL DEDICATED TEACHER LESSON PAGE (/lesson/:id & /lesson/:id/:section)
// Crossway-native layout:
//   - Overview: Full-bleed video banner, Big Truth + Verse strip, Action Bar,
//     Printables drawer, 3 illustrated Read / Teach / Engage columns, Ocean band
//   - Sub-pages: Slim 70px artwork banner, clean 2-col sticky sidebar with
//     inline 30/45/60m pacing toggle, and wide Lora serif reading column.
// ============================================================================

import { downloadWeeklyLessonPack } from "./pdf-pack.js";
import { openPresentMode } from "./present-mode.js";
import { navigate } from "./router.js";
import { getLessonScheduleItem } from "./schedule-engine.js";
import { copyParentBlurb, copyTeacherPrep, formatTeachersLine } from "./share.js";
import { store } from "./store.js";
import { bindTeacherChipButtons, renderTeacherChips } from "./teacher-picker.js";
import {
  ageGroupLabel,
  copyTextToClipboard,
  escapeHtml,
  formatAgeLabel,
  formatDate,
  formatStoryBadge,
  getAgeLabels,
  ICONS,
  prefersReducedMotion,
  renderAgePills,
} from "./utils.js";

const SECTIONS = [
  { id: "overview", phase: "overview", label: "Overview", time: "", min30: true, min45: true, min60: true },
  { id: "read", phase: "read", label: "Bible Text (ESV)", time: "Prep", min30: true, min45: true, min60: true },
  { id: "storybook", phase: "read", label: "The Biggest Story", time: "Prep", min30: true, min45: true, min60: true },
  { id: "big-picture", phase: "teach", label: "The Big Picture", time: "5 min", min30: false, min45: true, min60: true },
  { id: "tell", phase: "teach", label: "Tell the Story", time: "5–10 min", min30: true, min45: true, min60: true },
  { id: "teach", phase: "teach", label: "Teach the Story", time: "10 min", min30: false, min45: true, min60: true },
  { id: "big-truth", phase: "teach", label: "The Big Truth", time: "Core", min30: true, min45: true, min60: true },
  { id: "gospel", phase: "teach", label: "Gospel Connection", time: "5 min", min30: true, min45: true, min60: true },
  { id: "discussion", phase: "engage", label: "Discussion", time: "10 min", min30: false, min45: false, min60: true },
  { id: "memory-verse", phase: "engage", label: "Memory Verse", time: "5 min", min30: true, min45: true, min60: true },
  { id: "activities", phase: "engage", label: "Activities", time: "10–15 min", min30: true, min45: true, min60: true },
  { id: "crafts", phase: "engage", label: "Crafts", time: "10–15 min", min30: false, min45: false, min60: true },
  { id: "printables", phase: "printables", label: "Printables", time: "PDFs", min30: true, min45: true, min60: true },
];

function isRecommendedForPacing(sec, pacing) {
  if (pacing === "full") return true;
  if (pacing === "30") return sec.min30;
  if (pacing === "45") return sec.min45;
  if (pacing === "60") return sec.min60;
  return true;
}

function getAdjacentLessons(lesson) {
  if (store.lastBrowseContext === "schedule" && store.schedule) {
    const teaching = store.schedule.timeline.filter((t) => t.kind !== "blockout" && t.lesson);
    const idx = teaching.findIndex((t) => Number(t.lesson.id) === Number(lesson.id));
    if (idx >= 0) {
      return {
        contextLabel: "Scheduled Order",
        prev: idx > 0 ? { lesson: teaching[idx - 1].lesson, date: teaching[idx - 1].date } : null,
        next: idx < teaching.length - 1 ? { lesson: teaching[idx + 1].lesson, date: teaching[idx + 1].date } : null,
      };
    }
  }
  const idx = store.lessonsIndex.findIndex((l) => Number(l.id) === Number(lesson.id));
  return {
    contextLabel: "Curriculum Order",
    prev: idx > 0 ? { lesson: store.lessonsIndex[idx - 1], date: null } : null,
    next: idx >= 0 && idx < store.lessonsIndex.length - 1 ? { lesson: store.lessonsIndex[idx + 1], date: null } : null,
  };
}

function getTeacherGuideMeta(lesson) {
  const slug = String(lesson.slug || `story-${String(lesson.id).padStart(3, "0")}`);
  const filename = `${slug}-teacher-guide.pdf`;
  return {
    filename,
    href: `/media/teacher-guides/${encodeURIComponent(filename)}`,
  };
}

function formatEsvWithCollapsibleFootnotes(html) {
  if (!html || !html.includes("footnotes")) return html || "";
  const idx = html.indexOf('<div class="footnotes');
  if (idx < 0) return html;
  const main = html.slice(0, idx);
  const foot = html.slice(idx);
  const count = (foot.match(/class="footnote-ref"/g) || []).length;
  const label = count ? `Show ESV Footnotes (${count})` : "Show ESV Footnotes";
  return `${main}<details class="esv-footnotes-drawer"><summary>${label}</summary>${foot}</details>`;
}

function formatTeacherInline(teachers) {
  if (!teachers) return "";
  if (store.isSplitMode()) {
    const k2 = teachers.k2 && teachers.k2 !== "TBA" ? teachers.k2 : "";
    const g36 = teachers["36"] && teachers["36"] !== "TBA" ? teachers["36"] : "";
    if (k2 && g36 && k2 !== g36) return `${k2} / ${g36}`;
    return k2 || g36 || "";
  }
  const c = teachers.k2 || teachers["36"] || "";
  return c && c !== "TBA" ? c : "";
}

function renderPrevNextNav(adj) {
  if (!adj.prev && !adj.next) return "";
  return `
    <nav class="tbs-lesson-nav" aria-label="${escapeHtml(adj.contextLabel)}">
      ${
        adj.prev
          ? `<a href="/lesson/${adj.prev.lesson.id}" class="tbs-lesson-nav-link is-prev" data-jump-lesson="${adj.prev.lesson.id}">
              <span class="tbs-lesson-nav-dir">&larr; Previous${adj.prev.date ? ` • ${escapeHtml(formatDate(adj.prev.date))}` : ""}</span>
              <span class="tbs-lesson-nav-title">${escapeHtml(formatStoryBadge(adj.prev.lesson.story))}: ${escapeHtml(adj.prev.lesson.title)}</span>
            </a>`
          : `<span></span>`
      }
      ${
        adj.next
          ? `<a href="/lesson/${adj.next.lesson.id}" class="tbs-lesson-nav-link is-next" data-jump-lesson="${adj.next.lesson.id}">
              <span class="tbs-lesson-nav-dir">Next${adj.next.date ? ` • ${escapeHtml(formatDate(adj.next.date))}` : ""} &rarr;</span>
              <span class="tbs-lesson-nav-title">${escapeHtml(formatStoryBadge(adj.next.lesson.story))}: ${escapeHtml(adj.next.lesson.title)}</span>
            </a>`
          : ""
      }
    </nav>
  `;
}

function renderOptionCardsHtml(items, kind, scheduleItem) {
  const ageFilter = store.ageFilter;
  const filtered = ageFilter === "all" ? items : items.filter((it) => it.ageGroup === ageFilter);
  const pickedTitle = scheduleItem?.craftPick?.[kind] || "";

  const cardsHtml = filtered
    .map((item) => {
      const ageLabel = ageGroupLabel(item.ageGroup, store.config);
      const isPicked = pickedTitle && pickedTitle === item.title;
      return `
        <div class="option-card ${isPicked ? "is-picked" : ""}">
          <div class="option-card-top">
            <div class="option-badges">
              <span class="age-badge age-${item.ageGroup}">${escapeHtml(ageLabel)}</span>
              <span class="opt-num">Option ${item.optionNum}</span>
              ${isPicked ? `<span class="picked-badge">${ICONS.check} Picked for Sunday</span>` : ""}
            </div>
            ${
              scheduleItem
                ? `<button type="button" class="btn btn-xs ${isPicked ? "btn-primary" : ""}" data-pick-kind="${kind}" data-pick-title="${escapeHtml(item.title)}">
                    ${isPicked ? `${ICONS.check} Selected` : "Pick for Sunday"}
                  </button>`
                : ""
            }
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <div class="option-meta-grid">
            <div class="option-meta-box">
              <span class="meta-label">Supplies</span>
              <p>${escapeHtml(item.supplies || "None")}</p>
            </div>
            ${
              item.beforeClass
                ? `<div class="option-meta-box">
                    <span class="meta-label">Before Class</span>
                    <p>${escapeHtml(item.beforeClass)}</p>
                  </div>`
                : ""
            }
          </div>
          <div class="option-instructions prose">${item.instructionsHtml}</div>
          ${
            item.previewImage || item.templatePdf
              ? `<div class="option-media-row">
                  ${
                    item.previewImage
                      ? `<a href="${escapeHtml(item.templatePdf || item.previewImage)}" target="_blank" rel="noopener" class="option-preview-thumb">
                          <img src="${escapeHtml(item.previewImage)}" alt="${escapeHtml(item.title)} preview" loading="lazy" />
                        </a>`
                      : ""
                  }
                  ${
                    item.templatePdf
                      ? `<a class="btn btn-sm" href="${escapeHtml(item.templatePdf)}" target="_blank" rel="noopener">
                          ${ICONS.pdf} Download Template PDF
                        </a>`
                      : ""
                  }
                </div>`
              : ""
          }
        </div>
      `;
    })
    .join("");

  return `<div class="option-cards-grid">${cardsHtml || `<p class="muted-note">No options listed for this age group.</p>`}</div>`;
}

function renderSubpageArticle(lesson, sectionId, scheduleItem, state) {
  const ageFilter = store.ageFilter;

  if (sectionId === "read") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Bible Text — ${escapeHtml(lesson.passage)}</h2>
          <p class="tbs-article-meta">Before the lesson, read or listen to ${escapeHtml(lesson.passage)} (ESV) and pray for the kids in your class.</p>
        </div>
        <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="tbs-pill-btn">
          <span>BibleGateway</span> ${ICONS.external}
        </a>
      </div>
      <hr class="tbs-article-hr" />
      ${
        lesson.read.bibleAudio
          ? `<div class="audio-bar">
              <span class="audio-label">${ICONS.headphones} Listen to ${escapeHtml(lesson.passage)}</span>
              <audio controls preload="none" src="${escapeHtml(lesson.read.bibleAudio)}"></audio>
            </div>`
          : ""
      }
      <div class="prose esv-prose">${formatEsvWithCollapsibleFootnotes(lesson.read.esvHtml)}</div>
    `;
  }

  if (sectionId === "storybook") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>The Biggest Story</h2>
          <p class="tbs-article-meta">Familiarize yourself with Kevin DeYoung’s storybook chapter before class.</p>
        </div>
      </div>
      <hr class="tbs-article-hr" />
      ${
        lesson.read.storybookAudio
          ? `<div class="audio-bar">
              <span class="audio-label">${ICONS.headphones} Storybook Audio Narration</span>
              <audio controls preload="none" src="${escapeHtml(lesson.read.storybookAudio)}"></audio>
            </div>`
          : ""
      }
      ${lesson.artwork?.card ? `<img class="storybook-art" src="${escapeHtml(lesson.artwork.card)}" alt="${escapeHtml(lesson.title)}" />` : ""}
      <div class="prose storybook-prose">${lesson.read.storybookHtml}</div>
    `;
  }

  if (sectionId === "big-picture") {
    return `
      <h2>The Big Picture</h2>
      <p class="tbs-article-meta">${escapeHtml(lesson.teach.bigPicture.meta)}</p>
      <hr class="tbs-article-hr" />
      <div class="prose teaching-prose">${lesson.teach.bigPicture.html}</div>
    `;
  }

  if (sectionId === "tell") {
    const mode = state.tellMode || "video";
    return `
      <h2>Tell the Story</h2>
      <p class="tbs-article-meta">Share the story with your class in whichever way best fits your room today.</p>
      <hr class="tbs-article-hr" />
      <div class="tbs-tell-tabs" role="tablist" aria-label="Choose how to tell the story">
        <button type="button" class="tbs-tell-tab ${mode === "video" ? "is-active" : ""}" role="tab" aria-selected="${mode === "video"}" data-tell-mode="video">
          <span class="tbs-tell-circle">
            <img src="/assets/tbs/tab-video.webp" width="92" height="92" alt="" aria-hidden="true" />
          </span>
          <span class="tbs-tell-label">Watch the Video</span>
        </button>
        <button type="button" class="tbs-tell-tab ${mode === "esv" ? "is-active" : ""}" role="tab" aria-selected="${mode === "esv"}" data-tell-mode="esv">
          <span class="tbs-tell-circle">
            <img src="/assets/tbs/tab-esv.webp" width="92" height="92" alt="" aria-hidden="true" />
          </span>
          <span class="tbs-tell-label">Read Bible Passage</span>
        </button>
        <button type="button" class="tbs-tell-tab ${mode === "story" ? "is-active" : ""}" role="tab" aria-selected="${mode === "story"}" data-tell-mode="story">
          <span class="tbs-tell-circle">
            <img src="/assets/tbs/tab-story.webp" width="92" height="92" alt="" aria-hidden="true" />
          </span>
          <span class="tbs-tell-label">Read Storybook</span>
        </button>
      </div>
      <hr class="tbs-article-hr" />
      <div class="tell-panel">
        ${
          mode === "video"
            ? `<div class="video-embed-box">
                <iframe
                  src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?rel=0"
                  title="${escapeHtml(lesson.title)}"
                  allow="autoplay; fullscreen; picture-in-picture; web-share"
                  allowfullscreen
                ></iframe>
              </div>`
            : mode === "esv"
            ? `<div class="prose esv-prose">${formatEsvWithCollapsibleFootnotes(lesson.read.esvHtml)}</div>`
            : `${lesson.artwork?.card ? `<img class="storybook-art" src="${escapeHtml(lesson.artwork.card)}" alt="${escapeHtml(lesson.title)}" />` : ""}
               <div class="prose storybook-prose">${lesson.read.storybookHtml}</div>`
        }
      </div>
    `;
  }

  if (sectionId === "teach") {
    return `
      <h2>Teach the Story</h2>
      <p class="tbs-article-meta">${escapeHtml(lesson.teach.teachTheStory.meta)}</p>
      <hr class="tbs-article-hr" />
      <div class="inline-truth-strip">
        <strong>Big Truth:</strong> ${escapeHtml(lesson.teach.bigTruth.text)}
      </div>
      <div class="prose teaching-prose">${lesson.teach.teachTheStory.html}</div>
    `;
  }

  if (sectionId === "big-truth") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>The Big Truth</h2>
          <p class="tbs-article-meta">${escapeHtml(lesson.teach.bigTruth.meta)}</p>
        </div>
        <button type="button" class="tbs-pill-btn is-teach" data-present-slide="big-truth">${ICONS.present}<span>Present</span></button>
      </div>
      <hr class="tbs-article-hr" />
      <blockquote class="hero-blockquote">${escapeHtml(lesson.teach.bigTruth.text)}</blockquote>
    `;
  }

  if (sectionId === "gospel") {
    return `
      <h2>Gospel Connection</h2>
      <p class="tbs-article-meta">${escapeHtml(lesson.teach.gospelConnection.meta)}</p>
      <hr class="tbs-article-hr" />
      <div class="prose teaching-prose">${lesson.teach.gospelConnection.html}</div>
    `;
  }

  if (sectionId === "discussion") {
    const qs = lesson.engage.discussion.questions || [];
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Discussion Questions</h2>
          <p class="tbs-article-meta">${escapeHtml(lesson.engage.discussion.meta)}</p>
        </div>
        <div class="article-head-actions">
          <button type="button" class="tbs-pill-btn" id="disc-expand-all">Show Takeaways</button>
          <button type="button" class="tbs-pill-btn" id="disc-collapse-all">Hide All</button>
        </div>
      </div>
      <hr class="tbs-article-hr" />
      <ol class="discussion-list">
        ${qs
          .map(
            (q, i) => `
            <li class="discussion-item ${state.checkedQs.has(i) ? "is-done" : ""}">
              <div class="discussion-q-row">
                <button type="button" class="disc-check-btn" data-disc-check="${i}" aria-label="Mark question ${i + 1} covered">
                  ${state.checkedQs.has(i) ? ICONS.check : `<span>${i + 1}</span>`}
                </button>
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
    `;
  }

  if (sectionId === "memory-verse") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Memory Verse</h2>
          <p class="tbs-article-meta">${escapeHtml(lesson.engage.memoryVerse.meta)}</p>
        </div>
        <button type="button" class="tbs-pill-btn is-engage" data-present-slide="memory-verse">${ICONS.present}<span>Present</span></button>
      </div>
      <hr class="tbs-article-hr" />
      <blockquote class="hero-blockquote">“${escapeHtml(lesson.engage.memoryVerse.text)}”</blockquote>
      <p class="hero-blockquote-ref">${escapeHtml(lesson.engage.memoryVerse.reference)}</p>
    `;
  }

  if (sectionId === "activities") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Activities &amp; Games</h2>
          <p class="tbs-article-meta">${escapeHtml(lesson.engage.activities.meta)}</p>
        </div>
        ${renderAgePills(ageFilter, store.config)}
      </div>
      <hr class="tbs-article-hr" />
      ${renderOptionCardsHtml(lesson.engage.activities.items || [], "activity", scheduleItem)}
    `;
  }

  if (sectionId === "crafts") {
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Crafts</h2>
          <p class="tbs-article-meta">${escapeHtml(lesson.engage.crafts.meta)}</p>
        </div>
        ${renderAgePills(ageFilter, store.config)}
      </div>
      <hr class="tbs-article-hr" />
      ${renderOptionCardsHtml(lesson.engage.crafts.items || [], "craft", scheduleItem)}
    `;
  }

  if (sectionId === "printables") {
    const files = (lesson.files || []).filter(
      (f) => ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter
    );
    const extras = lesson.extras || [];
    return `
      <div class="tbs-article-head">
        <div>
          <h2>Printable Sheets &amp; Templates</h2>
          <p class="tbs-article-meta">Download individual PDFs or merge them into one ready-to-print Weekly Lesson Pack.</p>
        </div>
        <div class="article-head-actions">
          ${renderAgePills(ageFilter, store.config)}
          <button type="button" class="tbs-pill-btn is-engage" id="printables-pack-btn">
            ${ICONS.download}<span>Merge Pack (${escapeHtml(ageGroupLabel(ageFilter, store.config))})</span>
          </button>
        </div>
      </div>
      <hr class="tbs-article-hr" />
      ${
        lesson.artwork?.printablesPreview
          ? `<div class="printables-preview-box">
              <img src="${escapeHtml(lesson.artwork.printablesPreview)}" alt="Printable sheet preview" loading="lazy" />
            </div>`
          : ""
      }
      <h3 class="sub-heading">Teacher Prep Guide</h3>
      <div class="pdf-grid">
        <a class="pdf-card" href="${escapeHtml(getTeacherGuideMeta(lesson).href)}" target="_blank" rel="noopener">
          <span class="pdf-card-icon">${ICONS.book}</span>
          <span class="pdf-card-info">
            <strong>Teacher Prep Guide (A4 PDF)</strong>
            <small>Storybook, Teach scripts, Discussion, Activities &amp; Crafts</small>
          </span>
          <span class="pdf-card-dl">${ICONS.external}</span>
        </a>
      </div>
      <h3 class="sub-heading">Student &amp; Craft PDFs</h3>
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
      ${
        extras.length
          ? `<h3 class="sub-heading">Classroom Extras</h3>
            <div class="pdf-grid">
              ${extras
                .map(
                  (f) => `
                  <a class="pdf-card" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">
                    <span class="pdf-card-icon">${ICONS.pdf}</span>
                    <span class="pdf-card-info">
                      <strong>${escapeHtml(formatAgeLabel(f.label, store.config))}</strong>
                      <small>Classroom Resource</small>
                    </span>
                    <span class="pdf-card-dl">${ICONS.download}</span>
                  </a>`
                )
                .join("")}
            </div>`
          : ""
      }
    `;
  }

  return "";
}

function renderPrintCheatSheet(lesson, scheduleItem) {
  const ageFilter = store.ageFilter;
  const pacing = store.pacingMode;
  const pickAct = scheduleItem?.craftPick?.activity;
  const pickCraft = scheduleItem?.craftPick?.craft;

  const filterOpts = (items, picked) => {
    if (picked) {
      const match = items.find((i) => i.title === picked);
      if (match) return [match];
    }
    if (ageFilter !== "all") return items.filter((i) => i.ageGroup === ageFilter);
    return items;
  };

  const acts = filterOpts(lesson.engage.activities.items || [], pickAct);
  const crafts = filterOpts(lesson.engage.crafts.items || [], pickCraft);
  const incBigPic = pacing !== "30";
  const incTeach = pacing !== "30";
  const incDisc = pacing === "full" || pacing === "60";
  const incCrafts = pacing === "full" || pacing === "60";
  const pacingLabel = pacing === "full" ? "Full Lesson Plan" : `${pacing}-Minute Plan`;

  return `
    <div class="print-only-sheet">
      <div class="print-header">
        <div>
          <div class="print-eyebrow">${escapeHtml(store.config.churchName)} &bull; Teacher Lesson Sheet (${escapeHtml(pacingLabel)})</div>
          <h1>${escapeHtml(formatStoryBadge(lesson.story))}: ${escapeHtml(lesson.title)}</h1>
          <div class="print-meta">
            <strong>Passage:</strong> ${escapeHtml(lesson.passage)}
            ${scheduleItem ? ` &bull; <strong>Date:</strong> ${escapeHtml(formatDate(scheduleItem.date, true))}` : ""}
            ${scheduleItem ? ` &bull; <strong>${escapeHtml(formatTeachersLine(scheduleItem.teachers))}</strong>` : ""}
          </div>
          ${scheduleItem?.note ? `<div class="print-note"><strong>Prep Note:</strong> ${escapeHtml(scheduleItem.note)}</div>` : ""}
        </div>
      </div>

      <div class="print-callout-row">
        <div class="print-callout">
          <strong>The Big Truth:</strong> ${escapeHtml(lesson.teach.bigTruth.text)}
        </div>
        <div class="print-callout">
          <strong>Memory Verse (${escapeHtml(lesson.engage.memoryVerse.reference)}):</strong> “${escapeHtml(lesson.engage.memoryVerse.text)}”
        </div>
      </div>

      ${
        incBigPic
          ? `<section class="print-sec">
              <h2>The Big Picture (5 min)</h2>
              ${lesson.teach.bigPicture.html}
            </section>`
          : ""
      }

      ${
        incTeach
          ? `<section class="print-sec">
              <h2>Teach the Story (10 min)</h2>
              ${lesson.teach.teachTheStory.html}
            </section>`
          : ""
      }

      <section class="print-sec">
        <h2>Gospel Connection (5 min)</h2>
        ${lesson.teach.gospelConnection.html}
      </section>

      ${
        incDisc
          ? `<section class="print-sec">
              <h2>Discussion Questions</h2>
              <ol>
                ${(lesson.engage.discussion.questions || [])
                  .map(
                    (q) =>
                      `<li><strong>${escapeHtml(q.question)}</strong>${q.takeaway ? `<br/><em>Takeaway: ${escapeHtml(q.takeaway)}</em>` : ""}</li>`
                  )
                  .join("")}
              </ol>
            </section>`
          : ""
      }

      <section class="print-sec">
        <h2>${incCrafts ? "Activities &amp; Crafts" : "Activities"} (${escapeHtml(ageGroupLabel(ageFilter, store.config))})</h2>
        ${acts
          .map(
            (a) =>
              `<div class="print-opt"><strong>Activity (${escapeHtml(ageGroupLabel(a.ageGroup, store.config))}): ${escapeHtml(a.title)}</strong> &mdash; <em>Supplies:</em> ${escapeHtml(a.supplies)}. ${escapeHtml(a.instructionsText)}</div>`
          )
          .join("")}
        ${
          incCrafts
            ? crafts
                .map(
                  (c) =>
                    `<div class="print-opt"><strong>Craft (${escapeHtml(ageGroupLabel(c.ageGroup, store.config))}): ${escapeHtml(c.title)}</strong> &mdash; <em>Supplies:</em> ${escapeHtml(c.supplies)}. ${escapeHtml(c.instructionsText)}</div>`
                )
                .join("")
            : ""
        }
      </section>
    </div>
  `;
}

export async function renderTeacherLessonView(container, lessonIdToken, sectionParam = "overview") {
  const meta = store.findLessonMetaByIdOrStory(lessonIdToken);
  if (!meta) {
    container.innerHTML = `<div class="container"><div class="empty-state">Lesson not found. <button type="button" class="btn btn-primary" id="notfound-home">Back to Schedule</button></div></div>`;
    container.querySelector("#notfound-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  container.innerHTML = `<div class="container"><div class="loading-state">Loading ${escapeHtml(formatStoryBadge(meta.story))}: ${escapeHtml(meta.title)}...</div></div>`;

  let lesson;
  try {
    lesson = await store.loadLesson(meta.id);
  } catch (err) {
    container.innerHTML = `<div class="container"><div class="empty-state">Could not load lesson content. <button type="button" class="btn" id="err-home">Go Back</button></div></div>`;
    container.querySelector("#err-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  const validSecIds = new Set(SECTIONS.map((s) => s.id));
  const state = {
    section: validSecIds.has(sectionParam) ? sectionParam : "overview",
    playingHeroVideo: false,
    printablesDrawerOpen: false,
    noteEditorOpen: false,
    mobileSidebarOpen: false,
    tellMode: "video",
    checkedQs: new Set(),
  };

  function goSection(secId) {
    state.section = secId;
    state.mobileSidebarOpen = false;
    state.playingHeroVideo = false;
    const path = secId === "overview" ? `/lesson/${lesson.id}` : `/lesson/${lesson.id}/${secId}`;
    window.history.replaceState({}, "", path);
    paint();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function paint() {
    const scheduleItem = getLessonScheduleItem(lesson, store.schedule);
    const pacing = store.pacingMode;
    const adj = getAdjacentLessons(lesson);
    const useLoopVideo = Boolean(lesson.videoLoop && !prefersReducedMotion());
    const teacherName = scheduleItem ? formatTeacherInline(scheduleItem.teachers) : "";
    const schedMetaInline = scheduleItem
      ? ` • ${formatDate(scheduleItem.date)}${teacherName ? ` (${teacherName})` : ""}`
      : "";

    const totalPrintables = (lesson.files?.length || 0) + (lesson.extras?.length || 0);
    const guideMeta = getTeacherGuideMeta(lesson);

    // ========================================================================
    // MODE A: LESSON LANDING / OVERVIEW (Crossway Full-Bleed Layout)
    // ========================================================================
    if (state.section === "overview") {
      const allPrintableItems = [...(lesson.files || []), ...(lesson.extras || [])];

      container.innerHTML = `
        <div class="tbs-lesson-landing">
          <div class="tbs-graphic-banner">
            ${
              state.playingHeroVideo
                ? `<div class="tbs-banner-video-embed">
                    <iframe
                      src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?autoplay=1&rel=0"
                      title="${escapeHtml(lesson.title)}"
                      allow="autoplay; fullscreen; picture-in-picture; web-share"
                      allowfullscreen
                    ></iframe>
                    <button type="button" class="hero-video-close" id="close-hero-video">&times; Close Video</button>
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
                      ${escapeHtml(formatStoryBadge(lesson.story))} &bull; ${escapeHtml(lesson.passage)}${escapeHtml(schedMetaInline)}
                    </span>
                    <h1 class="tbs-banner-title">${escapeHtml(lesson.title)}</h1>
                    <div class="tbs-banner-cta">
                      <button type="button" class="tbs-banner-btn is-play" id="play-hero-video">
                        ${ICONS.play} <span>Watch Story Video</span>
                      </button>
                      <button type="button" class="tbs-banner-btn" data-present-slide="big-truth">
                        ${ICONS.present} <span>Classroom Mode</span>
                      </button>
                    </div>
                  </div>`
            }
          </div>

          <section class="tbs-marketing-row">
            <span class="tbs-kicker-meta">Lesson Plan &bull; ${escapeHtml(formatStoryBadge(lesson.story))}</span>
            <p class="tbs-marketing-lead">
              Everything you need to teach
              <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lesson.passage)}</a>
              to kids, organized into three clear sections.
            </p>

            <div class="tbs-overview-strip">
              <div class="tbs-overview-card is-truth">
                <div class="tbs-overview-card-head">
                  <span class="tbs-overview-kicker">The Big Truth</span>
                  <button type="button" class="tbs-mini-present" data-present-slide="big-truth" title="Present Big Truth full screen">
                    ${ICONS.present} Present
                  </button>
                </div>
                <p class="tbs-overview-quote">${escapeHtml(lesson.teach.bigTruth.text)}</p>
              </div>
              <div class="tbs-overview-card is-verse">
                <div class="tbs-overview-card-head">
                  <span class="tbs-overview-kicker">Memory Verse</span>
                  <button type="button" class="tbs-mini-present" data-present-slide="memory-verse" title="Present Memory Verse full screen">
                    ${ICONS.present} Present
                  </button>
                </div>
                <p class="tbs-overview-quote">“${escapeHtml(lesson.engage.memoryVerse.text)}”</p>
                <span class="tbs-overview-ref">${escapeHtml(lesson.engage.memoryVerse.reference)}</span>
              </div>
            </div>

            ${
              scheduleItem
                ? `<div class="tbs-church-bar">
                    <span class="tbs-church-date">${ICONS.calendar} <strong>${escapeHtml(formatDate(scheduleItem.date, true))}</strong></span>
                    ${renderTeacherChips(scheduleItem.teachers, scheduleItem.date, lesson.title)}
                    <button type="button" class="tbs-note-toggle-btn ${scheduleItem.note ? "has-note" : ""}" id="tbs-toggle-note">
                      ${ICONS.note} <span>${scheduleItem.note ? "Edit Prep Note" : "Add Prep Note"}</span>
                    </button>
                  </div>
                  ${
                    scheduleItem.note && !state.noteEditorOpen
                      ? `<div class="tbs-note-display">${ICONS.note} <span>${escapeHtml(scheduleItem.note)}</span></div>`
                      : ""
                  }
                  ${
                    state.noteEditorOpen
                      ? `<div class="tbs-note-editor">
                          <input
                            type="text"
                            id="lesson-prep-note-input"
                            value="${escapeHtml(scheduleItem.note || "")}"
                            placeholder="Add a reminder for this Sunday (e.g., Bring extra glue sticks & scissors)..."
                            maxlength="240"
                          />
                          <button type="button" class="tbs-pill-btn is-teach" id="save-prep-note-btn">Save</button>
                        </div>`
                      : ""
                  }`
                : ""
            }

            <div class="tbs-action-bar">
              <a
                class="tbs-pill-btn is-primary"
                href="${escapeHtml(guideMeta.href)}"
                target="_blank"
                rel="noopener"
              >${ICONS.pdf}<span>Teacher Guide (PDF)</span></a>

              <details class="tbs-share-menu" id="lesson-share-details">
                <summary class="tbs-pill-btn">${ICONS.share}<span>Share</span></summary>
                <div class="tbs-share-dropdown">
                  <button type="button" class="tbs-share-option" id="share-parent-opt">
                    <span>Copy for Parents</span>
                    <small>Big Truth, Memory Verse &amp; 3 home questions</small>
                  </button>
                  <button type="button" class="tbs-share-option" id="share-teacher-opt">
                    <span>Copy for Teacher</span>
                    <small>Passage, lesson plan link &amp; prep notes</small>
                  </button>
                  <button type="button" class="tbs-share-option" id="share-link-opt">
                    <span>Copy Direct Link</span>
                    <small>Direct URL to this lesson</small>
                  </button>
                </div>
              </details>

              <button type="button" class="tbs-pill-btn ${state.printablesDrawerOpen ? "is-active" : ""}" id="tbs-toggle-printables">
                ${ICONS.print}<span>Printables (${totalPrintables})</span>
              </button>

              <button type="button" class="tbs-pill-btn" id="lesson-print-btn">
                ${ICONS.book}<span>Print Sheet</span>
              </button>
            </div>

            <div class="tbs-printables-drawer" id="tbs-printables-drawer" ${state.printablesDrawerOpen ? "" : "hidden"}>
              <div class="tbs-printables-drawer-head">
                <span class="tbs-printables-drawer-title">Lesson Printable PDFs</span>
                <div class="tbs-printables-drawer-actions">
                  <button type="button" class="tbs-pdf-chip is-merge" id="lesson-pack-btn">
                    ${ICONS.download}<span>Merge All into 1 PDF</span>
                  </button>
                  <button type="button" class="tbs-pdf-chip" data-sec-go="printables">
                    <span>Full Printables View &rarr;</span>
                  </button>
                </div>
              </div>
              <div class="tbs-pdf-chips">
                ${allPrintableItems
                  .map(
                    (f) =>
                      `<a class="tbs-pdf-chip" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(formatAgeLabel(f.label, store.config))}</span></a>`
                  )
                  .join("")}
              </div>
            </div>

            <div class="tbs-lesson-sections">
              <div class="tbs-sec-col is-read">
                <img src="/assets/tbs/read.webp" height="96" width="54" alt="Read" />
                <span>Before class, read and reflect on the Bible passage</span>
                <button type="button" class="tbs-phase-cta is-read" data-sec-go="read">Read</button>
              </div>
              <div class="tbs-sec-col is-teach">
                <img src="/assets/tbs/teach.webp" height="96" width="68" alt="Teach" />
                <span>Use these materials to help kids understand the story</span>
                <button type="button" class="tbs-phase-cta is-teach" data-sec-go="big-picture">Teach</button>
              </div>
              <div class="tbs-sec-col is-engage">
                <img src="/assets/tbs/engage.webp" height="96" width="70" alt="Engage" />
                <span>Engage kids through discussion, games, crafts, and more</span>
                <button type="button" class="tbs-phase-cta is-engage" data-sec-go="discussion">Engage</button>
              </div>
            </div>

            ${renderPrevNextNav(adj)}
          </section>

          <section class="tbs-ocean-band">
            <div class="tbs-ocean-inner">
              <h2>Need teaching tips?</h2>
              <p>See how every lesson component fits together in 30, 45, or 60 minutes for your classroom.</p>
              <button type="button" class="tbs-phase-cta is-read" id="tbs-open-guide-btn">How to Use</button>
              <img class="tbs-ocean-img" src="/assets/tbs/faqs.webp" alt="Teaching tips illustration" loading="lazy" />
            </div>
          </section>
        </div>

        ${renderPrintCheatSheet(lesson, scheduleItem)}
      `;

      bindOverviewEvents(lesson, scheduleItem);
      return;
    }

    // ========================================================================
    // MODE B: FOCUSED READING / TEACHING SUB-PAGE (Crossway 2-Column Layout)
    // ========================================================================
    const activeSecObj = SECTIONS.find((s) => s.id === state.section) || SECTIONS[1];
    const activePhase = activeSecObj.phase;
    const activeIdx = SECTIONS.findIndex((s) => s.id === state.section);
    const nextSec = activeIdx >= 1 && activeIdx < SECTIONS.length - 1 ? SECTIONS[activeIdx + 1] : null;

    const renderPhaseGroup = (phaseKey, num, title) => {
      const items = SECTIONS.filter((s) => s.phase === phaseKey);
      const isPhaseActive = activePhase === phaseKey;
      return `
        <div class="tbs-aside-group is-${phaseKey} ${isPhaseActive ? "is-current-phase" : ""}">
          <button type="button" class="tbs-aside-phase-btn" data-sec-go="${items[0].id}">
            <span class="tbs-aside-num">${num}</span>
            <span>${title}</span>
          </button>
          <div class="tbs-aside-links">
            ${items
              .map((s) => {
                const isActive = state.section === s.id;
                const rec = isRecommendedForPacing(s, pacing);
                const pacingCls = pacing !== "full" ? (rec ? "tbs-pacing-rec" : "tbs-pacing-dim") : "";
                return `<button type="button" class="tbs-aside-link ${isActive ? "is-active" : ""} ${pacingCls}" data-sec-go="${s.id}">${escapeHtml(s.label)}</button>`;
              })
              .join("")}
          </div>
        </div>
      `;
    };

    container.innerHTML = `
      <div class="tbs-subpage">
        <div class="tbs-lesson-banner">
          <img src="${escapeHtml(lesson.artwork?.banner || lesson.artwork?.card || "")}" alt="" aria-hidden="true" />
        </div>

        <div class="tbs-subpage-header">
          <div class="tbs-subpage-meta-row">
            <span class="tbs-subpage-meta">
              ${escapeHtml(formatStoryBadge(lesson.story))} &bull; ${escapeHtml(lesson.passage)}${
                schedMetaInline ? `<span class="tbs-meta-date-inline">${escapeHtml(schedMetaInline)}</span>` : ""
              }
            </span>
            <button type="button" class="tbs-back-overview-link" data-sec-go="overview">&larr; Lesson Overview</button>
          </div>
          <h1 class="tbs-subpage-title">
            <a href="/lesson/${lesson.id}" data-sec-go="overview" title="Return to Lesson Overview">${escapeHtml(lesson.title)}</a>
          </h1>
          <div class="tbs-subpage-mobile-trigger-wrap">
            <button type="button" class="tbs-subpage-mobile-trigger" id="tbs-subpage-mobile-open">
              ${ICONS.menu}
              <strong>Lesson Plan &bull; ${escapeHtml(activeSecObj.label)}</strong>
            </button>
          </div>
          <hr class="tbs-subpage-hr" />
        </div>

        <section class="tbs-double-column">
          <aside class="tbs-lesson-aside is-${activePhase} ${state.mobileSidebarOpen ? "is-open" : ""}" id="tbs-lesson-aside">
            <div class="tbs-aside-sticky">
              <div class="tbs-aside-mobile-head">
                <h2>Lesson Plan</h2>
                <button type="button" class="tbs-aside-close" id="tbs-subpage-mobile-close" aria-label="Close lesson plan">${ICONS.close}</button>
              </div>

              <div class="tbs-pacing-box">
                <span class="tbs-pacing-label">Class Length</span>
                <div class="tbs-pacing-pills" role="group" aria-label="Lesson duration pacing">
                  ${["full", "30", "45", "60"]
                    .map(
                      (p) =>
                        `<button type="button" class="tbs-pacing-btn ${pacing === p ? "active" : ""}" data-pacing="${p}" aria-pressed="${pacing === p}">${p === "full" ? "Full" : `${p}m`}</button>`
                    )
                    .join("")}
                </div>
              </div>

              ${renderPhaseGroup("read", "1", "Read")}
              ${renderPhaseGroup("teach", "2", "Teach")}
              ${renderPhaseGroup("engage", "3", "Engage")}

              <hr class="tbs-aside-hr" />

              <div class="tbs-sidebar-tools">
                <button type="button" class="tbs-sidebar-tool ${state.section === "printables" ? "is-active" : ""}" data-sec-go="printables">
                  ${ICONS.print}<span>Printables (${totalPrintables})</span>
                </button>
                <a class="tbs-sidebar-tool" href="${escapeHtml(guideMeta.href)}" target="_blank" rel="noopener">
                  ${ICONS.pdf}<span>Teacher Guide (PDF)</span>
                </a>
                <button type="button" class="tbs-sidebar-tool" id="tbs-side-copy-parent">
                  ${ICONS.share}<span>Copy for Parents</span>
                </button>
                <button type="button" class="tbs-sidebar-tool" data-present-slide="big-truth">
                  ${ICONS.present}<span>Classroom Mode</span>
                </button>
                <button type="button" class="tbs-sidebar-tool" id="tbs-side-how-to-use">
                  ${ICONS.book}<span>How to Use</span>
                </button>
              </div>
            </div>
          </aside>

          <hr class="tbs-vertical-rule" />

          <article class="tbs-lesson-article is-${activePhase}">
            ${renderSubpageArticle(lesson, state.section, scheduleItem, state)}

            <hr class="tbs-article-hr" />

            ${
              nextSec
                ? `<div class="tbs-up-next is-${nextSec.phase}">
                    <span class="tbs-up-next-kicker">Up Next</span>
                    <button type="button" class="tbs-up-next-link" data-sec-go="${nextSec.id}">
                      <span>${escapeHtml(nextSec.label)}</span>
                      <span aria-hidden="true">&rarr;</span>
                    </button>
                  </div>`
                : ""
            }

            ${state.section === "crafts" || state.section === "printables" ? renderPrevNextNav(adj) : ""}
          </article>
        </section>
      </div>

      ${renderPrintCheatSheet(lesson, scheduleItem)}
    `;

    bindSubpageEvents(lesson, scheduleItem);
  }

  function bindCommonEvents(lesson, scheduleItem) {
    container.querySelectorAll("[data-sec-go]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        goSection(el.dataset.secGo);
      });
    });

    container.querySelectorAll("[data-present-slide]").forEach((btn) => {
      btn.addEventListener("click", () => openPresentMode(lesson, btn.dataset.presentSlide));
    });

    container.querySelectorAll("[data-jump-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(`/lesson/${el.dataset.jumpLesson}`);
      });
    });

    container.querySelector("#lesson-print-btn")?.addEventListener("click", () => window.print());
  }

  function bindOverviewEvents(lesson, scheduleItem) {
    bindCommonEvents(lesson, scheduleItem);
    bindTeacherChipButtons(container);

    container.querySelector("#play-hero-video")?.addEventListener("click", () => {
      state.playingHeroVideo = true;
      paint();
    });
    container.querySelector("#close-hero-video")?.addEventListener("click", () => {
      state.playingHeroVideo = false;
      paint();
    });

    container.querySelector("#tbs-toggle-printables")?.addEventListener("click", () => {
      state.printablesDrawerOpen = !state.printablesDrawerOpen;
      const drawer = container.querySelector("#tbs-printables-drawer");
      const btn = container.querySelector("#tbs-toggle-printables");
      if (drawer) drawer.hidden = !state.printablesDrawerOpen;
      if (btn) btn.classList.toggle("is-active", state.printablesDrawerOpen);
    });

    container.querySelector("#lesson-pack-btn")?.addEventListener("click", (e) => {
      downloadWeeklyLessonPack(lesson, e.currentTarget);
    });

    const shareDetails = container.querySelector("#lesson-share-details");
    container.querySelector("#share-teacher-opt")?.addEventListener("click", () => {
      if (shareDetails) shareDetails.open = false;
      copyTeacherPrep(lesson, scheduleItem);
    });
    container.querySelector("#share-parent-opt")?.addEventListener("click", () => {
      if (shareDetails) shareDetails.open = false;
      copyParentBlurb(lesson, scheduleItem);
    });
    container.querySelector("#share-link-opt")?.addEventListener("click", () => {
      if (shareDetails) shareDetails.open = false;
      copyTextToClipboard(`${window.location.origin}/lesson/${lesson.id}`, "Direct lesson link copied!");
    });

    container.querySelector("#tbs-toggle-note")?.addEventListener("click", () => {
      state.noteEditorOpen = !state.noteEditorOpen;
      paint();
      if (state.noteEditorOpen) {
        container.querySelector("#lesson-prep-note-input")?.focus();
      }
    });

    const noteInput = container.querySelector("#lesson-prep-note-input");
    const saveNoteBtn = container.querySelector("#save-prep-note-btn");
    if (noteInput && saveNoteBtn && scheduleItem) {
      const doSave = async () => {
        const val = noteInput.value.trim();
        await store.mutateConfig((cfg) => {
          if (!cfg.notes) cfg.notes = {};
          if (val) cfg.notes[scheduleItem.date] = val;
          else delete cfg.notes[scheduleItem.date];
        }, val ? "Sunday prep note saved." : "Prep note cleared.");
        state.noteEditorOpen = false;
        paint();
      };
      saveNoteBtn.addEventListener("click", doSave);
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSave();
        }
      });
    }

    container.querySelector("#tbs-open-guide-btn")?.addEventListener("click", () => navigate("/guide"));
  }

  function bindSubpageEvents(lesson, scheduleItem) {
    bindCommonEvents(lesson, scheduleItem);

    // Mobile sidebar drawer
    const aside = container.querySelector("#tbs-lesson-aside");
    container.querySelector("#tbs-subpage-mobile-open")?.addEventListener("click", () => {
      state.mobileSidebarOpen = true;
      aside?.classList.add("is-open");
    });
    container.querySelector("#tbs-subpage-mobile-close")?.addEventListener("click", () => {
      state.mobileSidebarOpen = false;
      aside?.classList.remove("is-open");
    });
    aside?.addEventListener("click", (e) => {
      if (e.target === aside) {
        state.mobileSidebarOpen = false;
        aside.classList.remove("is-open");
      }
    });

    // Pacing toggle
    container.querySelectorAll("[data-pacing]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setPacingMode(btn.dataset.pacing);
        paint();
      });
    });

    // Sidebar tools
    container.querySelector("#tbs-side-copy-parent")?.addEventListener("click", () => {
      copyParentBlurb(lesson, scheduleItem);
    });
    container.querySelector("#tbs-side-how-to-use")?.addEventListener("click", () => navigate("/guide"));

    // Tell the Story tabs
    container.querySelectorAll("[data-tell-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tellMode = btn.dataset.tellMode;
        paint();
      });
    });

    // Age filter pills
    container.querySelectorAll("[data-age-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setAgeFilter(btn.dataset.ageFilter, { silent: true });
        paint();
      });
    });

    // Pick activity / craft for Sunday
    container.querySelectorAll("[data-pick-kind]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!scheduleItem) return;
        const kind = btn.dataset.pickKind;
        const title = btn.dataset.pickTitle;
        const iso = scheduleItem.date;
        const already = store.config.craftPicks?.[iso]?.[kind] === title;
        await store.mutateConfig((cfg) => {
          if (!cfg.craftPicks) cfg.craftPicks = {};
          const entry = { ...(cfg.craftPicks[iso] || {}) };
          if (already) delete entry[kind];
          else entry[kind] = title;
          if (!entry.activity && !entry.craft) delete cfg.craftPicks[iso];
          else cfg.craftPicks[iso] = entry;
        }, already ? "Selection cleared." : `Picked "${title}" for ${formatDate(iso)}.`);
        paint();
      });
    });

    // Discussion checkable questions & takeaways
    container.querySelectorAll("[data-disc-check]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.discCheck);
        if (state.checkedQs.has(idx)) state.checkedQs.delete(idx);
        else state.checkedQs.add(idx);
        paint();
      });
    });
    container.querySelector("#disc-expand-all")?.addEventListener("click", () => {
      container.querySelectorAll(".takeaway-drawer").forEach((d) => {
        d.open = true;
      });
    });
    container.querySelector("#disc-collapse-all")?.addEventListener("click", () => {
      container.querySelectorAll(".takeaway-drawer").forEach((d) => {
        d.open = false;
      });
    });

    // Printables merged pack
    container.querySelector("#printables-pack-btn")?.addEventListener("click", (e) => {
      downloadWeeklyLessonPack(lesson, e.currentTarget);
    });

    // Auto-open ESV footnotes drawer if user clicks inline footnote superscript
    container.querySelectorAll(".esv-prose a.fn").forEach((a) => {
      a.addEventListener("click", () => {
        const drawer = container.querySelector(".esv-footnotes-drawer");
        if (drawer) drawer.open = true;
      });
    });
  }

  paint();
}
