// ============================================================================
// FULL DEDICATED TEACHER LESSON PAGE (/lesson/:id & /lesson/:id/:section)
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
  showToast,
} from "./utils.js";

const SECTIONS = [
  { id: "overview", phase: "overview", label: "Overview", time: "", min30: true, min45: true, min60: true },
  { id: "read", phase: "read", label: "Bible Text (ESV)", time: "Prep", min30: true, min45: true, min60: true },
  { id: "storybook", phase: "read", label: "The Biggest Story", time: "Prep", min30: true, min45: true, min60: true },
  { id: "big-picture", phase: "teach", label: "Big Picture", time: "5 min", min30: false, min45: true, min60: true },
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

function renderOptionCardsHtml(items, kind, scheduleItem) {
  const ageFilter = store.ageFilter;
  const filtered =
    ageFilter === "all"
      ? items
      : items.filter((it) => it.ageGroup === ageFilter);

  const pickedTitle = scheduleItem?.craftPick?.[kind] || "";
  const ageBanner = "";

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

  return `${ageBanner}<div class="option-cards-grid">${cardsHtml || `<p class="muted-note">No options listed for this age group.</p>`}</div>`;
}

let activeShareOutsideClick = null;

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

function getTeacherGuideMeta(lesson) {
  const slug = String(lesson.slug || `story-${String(lesson.id).padStart(3, "0")}`);
  const filename = `${slug}-teacher-guide.pdf`;
  return {
    filename,
    href: `/media/teacher-guides/${encodeURIComponent(filename)}`,
  };
}

function renderSectionBody(lesson, sectionId, scheduleItem, state) {
  const pacing = store.pacingMode;
  const labels = getAgeLabels(store.config);
  const secRec = (id) => {
    const s = SECTIONS.find((x) => x.id === id);
    return s ? isRecommendedForPacing(s, pacing) : true;
  };
  const btnCls = (id) => `btn btn-sm ${secRec(id) ? (pacing !== "full" ? "is-pacing-rec" : "") : "is-dimmed"}`;

  if (sectionId === "overview") {
    return `
      <div class="lesson-overview">
        ${
          pacing !== "full"
            ? `<div class="pacing-overview-banner">
                <span><strong>${escapeHtml(pacing)}-Minute Class Plan active:</strong> Recommended components are highlighted below and used for your Print Sheet.</span>
                <button type="button" class="link-btn" data-pacing="full">Show Full Lesson</button>
              </div>`
            : ""
        }
        <div class="overview-truth-grid">
          <div class="callout-card callout-teach">
            <div class="callout-head">
              <span class="phase-pill phase-teach">The Big Truth</span>
              <button type="button" class="btn btn-xs" data-present-slide="big-truth">${ICONS.present} Present</button>
            </div>
            <blockquote class="callout-quote">${escapeHtml(lesson.teach.bigTruth.text)}</blockquote>
          </div>
          <div class="callout-card callout-engage">
            <div class="callout-head">
              <span class="phase-pill phase-engage">Memory Verse</span>
              <button type="button" class="btn btn-xs" data-present-slide="memory-verse">${ICONS.present} Present</button>
            </div>
            <blockquote class="callout-quote">“${escapeHtml(lesson.engage.memoryVerse.text)}”</blockquote>
            <p class="callout-ref">${escapeHtml(lesson.engage.memoryVerse.reference)}</p>
          </div>
        </div>

        <h2 class="overview-heading">3-Phase Lesson Plan</h2>
        <div class="phase-cards">
          <div class="phase-card phase-card-read">
            <div class="phase-card-num">1</div>
            <h3>Read</h3>
            <p>Read and pray through <strong>${escapeHtml(lesson.passage)}</strong> and Kevin DeYoung’s storybook chapter before Sunday.</p>
            <div class="phase-card-links">
              <button type="button" class="${btnCls("read")}" data-sec-go="read">Bible Text (ESV)</button>
              <button type="button" class="${btnCls("storybook")}" data-sec-go="storybook">Storybook${lesson.read.storybookAudio ? " + Audio" : ""}</button>
            </div>
          </div>
          <div class="phase-card phase-card-teach">
            <div class="phase-card-num">2</div>
            <h3>Teach</h3>
            <p>Walk kids from the Big Picture through the story and straight to Jesus in the Gospel Connection.</p>
            <div class="phase-card-links">
              <button type="button" class="${btnCls("big-picture")}" data-sec-go="big-picture">Big Picture</button>
              <button type="button" class="${btnCls("tell")}" data-sec-go="tell">Tell the Story</button>
              <button type="button" class="${btnCls("teach")}" data-sec-go="teach">Teach Script</button>
              <button type="button" class="${btnCls("gospel")}" data-sec-go="gospel">Gospel</button>
            </div>
          </div>
          <div class="phase-card phase-card-engage">
            <div class="phase-card-num">3</div>
            <h3>Engage</h3>
            <p>Small-group questions, memory verse, hands-on games, and crafts tailored to ${escapeHtml(labels.all)}.</p>
            <div class="phase-card-links">
              <button type="button" class="${btnCls("discussion")}" data-sec-go="discussion">Discussion (${lesson.engage.discussion.questions.length})</button>
              <button type="button" class="${btnCls("activities")}" data-sec-go="activities">Activities (${lesson.engage.activities.items.length})</button>
              <button type="button" class="${btnCls("crafts")}" data-sec-go="crafts">Crafts (${lesson.engage.crafts.items.length})</button>
              <button type="button" class="${btnCls("printables")}" data-sec-go="printables">Printables</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  if (sectionId === "read") {
    return `
      <div class="lesson-article phase-accent-read">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-read">1. Read</span>
            <h2>Bible Text — ${escapeHtml(lesson.passage)} (ESV)</h2>
            <p class="article-meta">Before the lesson, read or listen to the passage and pray for the kids in your class.</p>
          </div>
          <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm">
            BibleGateway ${ICONS.external}
          </a>
        </div>
        ${
          lesson.read.bibleAudio
            ? `<div class="audio-bar">
                <span class="audio-label">${ICONS.headphones} Listen to ${escapeHtml(lesson.passage)}</span>
                <audio controls preload="none" src="${escapeHtml(lesson.read.bibleAudio)}"></audio>
              </div>`
            : ""
        }
        <div class="prose esv-prose">${formatEsvWithCollapsibleFootnotes(lesson.read.esvHtml)}</div>
      </div>
    `;
  }

  if (sectionId === "storybook") {
    return `
      <div class="lesson-article phase-accent-read">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-read">1. Read</span>
            <h2>The Biggest Story Bible Storybook</h2>
            <p class="article-meta">Familiarize yourself with Kevin DeYoung’s storybook chapter before class.</p>
          </div>
        </div>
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
      </div>
    `;
  }

  if (sectionId === "big-picture") {
    return `
      <div class="lesson-article phase-accent-teach">
        <span class="phase-pill phase-teach">2. Teach &bull; 5 min</span>
        <h2>The Big Picture</h2>
        <p class="article-meta">${escapeHtml(lesson.teach.bigPicture.meta)}</p>
        <div class="prose teaching-prose">${lesson.teach.bigPicture.html}</div>
      </div>
    `;
  }

  if (sectionId === "tell") {
    const mode = state.tellMode || "video";
    return `
      <div class="lesson-article phase-accent-teach">
        <span class="phase-pill phase-teach">2. Teach &bull; 5–10 min</span>
        <h2>Tell the Story</h2>
        <p class="article-meta">Share the story with your class in whichever way best fits your room today.</p>
        <div class="tell-switcher" role="tablist">
          <button type="button" class="tell-tab ${mode === "video" ? "active" : ""}" data-tell-mode="video">${ICONS.video} Watch Video</button>
          <button type="button" class="tell-tab ${mode === "esv" ? "active" : ""}" data-tell-mode="esv">${ICONS.book} Read Bible Passage</button>
          <button type="button" class="tell-tab ${mode === "story" ? "active" : ""}" data-tell-mode="story">${ICONS.book} Read Storybook</button>
        </div>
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
      </div>
    `;
  }

  if (sectionId === "teach") {
    return `
      <div class="lesson-article phase-accent-teach">
        <span class="phase-pill phase-teach">2. Teach &bull; 10 min</span>
        <h2>Teach the Story</h2>
        <p class="article-meta">${escapeHtml(lesson.teach.teachTheStory.meta)}</p>
        <div class="inline-truth-strip">
          <strong>Big Truth:</strong> ${escapeHtml(lesson.teach.bigTruth.text)}
        </div>
        <div class="prose teaching-prose">${lesson.teach.teachTheStory.html}</div>
      </div>
    `;
  }

  if (sectionId === "big-truth") {
    return `
      <div class="lesson-article phase-accent-teach">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-teach">2. Teach</span>
            <h2>The Big Truth</h2>
            <p class="article-meta">${escapeHtml(lesson.teach.bigTruth.meta)}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-present-slide="big-truth">${ICONS.present} Present on Screen</button>
        </div>
        <blockquote class="hero-blockquote">${escapeHtml(lesson.teach.bigTruth.text)}</blockquote>
      </div>
    `;
  }

  if (sectionId === "gospel") {
    return `
      <div class="lesson-article phase-accent-teach">
        <span class="phase-pill phase-teach">2. Teach &bull; 5 min</span>
        <h2>Gospel Connection</h2>
        <p class="article-meta">${escapeHtml(lesson.teach.gospelConnection.meta)}</p>
        <div class="prose teaching-prose">${lesson.teach.gospelConnection.html}</div>
      </div>
    `;
  }

  if (sectionId === "discussion") {
    const qs = lesson.engage.discussion.questions || [];
    return `
      <div class="lesson-article phase-accent-engage">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-engage">3. Engage &bull; 10–15 min</span>
            <h2>Discussion Questions</h2>
            <p class="article-meta">${escapeHtml(lesson.engage.discussion.meta)}</p>
          </div>
          <div class="article-head-actions">
            <button type="button" class="btn btn-sm" id="disc-expand-all">Expand All Takeaways</button>
            <button type="button" class="btn btn-sm" id="disc-collapse-all">Hide All</button>
          </div>
        </div>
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
      </div>
    `;
  }

  if (sectionId === "memory-verse") {
    return `
      <div class="lesson-article phase-accent-engage">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-engage">3. Engage &bull; 5–10 min</span>
            <h2>Memory Verse</h2>
            <p class="article-meta">${escapeHtml(lesson.engage.memoryVerse.meta)}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-present-slide="memory-verse">${ICONS.present} Present on Screen</button>
        </div>
        <blockquote class="hero-blockquote">“${escapeHtml(lesson.engage.memoryVerse.text)}”</blockquote>
        <p class="hero-blockquote-ref">${escapeHtml(lesson.engage.memoryVerse.reference)}</p>
      </div>
    `;
  }

  if (sectionId === "activities") {
    return `
      <div class="lesson-article phase-accent-engage">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-engage">3. Engage &bull; 10–15 min</span>
            <h2>Activities &amp; Games</h2>
            <p class="article-meta">${escapeHtml(lesson.engage.activities.meta)}</p>
          </div>
          ${renderAgePills(store.ageFilter, store.config)}
        </div>
        ${renderOptionCardsHtml(lesson.engage.activities.items || [], "activity", scheduleItem)}
      </div>
    `;
  }

  if (sectionId === "crafts") {
    return `
      <div class="lesson-article phase-accent-engage">
        <div class="article-head">
          <div>
            <span class="phase-pill phase-engage">3. Engage &bull; 10–15 min</span>
            <h2>Crafts</h2>
            <p class="article-meta">${escapeHtml(lesson.engage.crafts.meta)}</p>
          </div>
          ${renderAgePills(store.ageFilter, store.config)}
        </div>
        ${renderOptionCardsHtml(lesson.engage.crafts.items || [], "craft", scheduleItem)}
      </div>
    `;
  }

  if (sectionId === "printables") {
    const ageFilter = store.ageFilter;
    const files = (lesson.files || []).filter(
      (f) => ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter
    );
    const extras = lesson.extras || [];
    return `
      <div class="lesson-article">
        <div class="article-head">
          <div>
            <span class="phase-pill">Printables</span>
            <h2>Printable Sheets &amp; Templates</h2>
            <p class="article-meta">Download individual PDFs or merge them into one ready-to-print Weekly Lesson Pack.</p>
          </div>
          <div class="article-head-actions">
            ${renderAgePills(ageFilter, store.config)}
            <button type="button" class="btn btn-primary btn-sm" id="printables-pack-btn">
              ${ICONS.pdf} Download Weekly Pack (${escapeHtml(ageGroupLabel(ageFilter, store.config))})
            </button>
          </div>
        </div>
        ${
          lesson.artwork?.printablesPreview
            ? `<div class="printables-preview-box">
                <img src="${escapeHtml(lesson.artwork.printablesPreview)}" alt="Printable sheet preview" loading="lazy" />
              </div>`
            : ""
        }
        <h3 class="sub-heading">Teacher Prep Guide</h3>
        <div class="pdf-grid">
          <a class="pdf-card" href="${escapeHtml(getTeacherGuideMeta(lesson).href)}" download="${escapeHtml(getTeacherGuideMeta(lesson).filename)}">
            <span class="pdf-card-icon">${ICONS.book}</span>
            <span class="pdf-card-info">
              <strong>Teacher Prep Guide (A4 PDF)</strong>
              <small>Storybook, Teach scripts, Discussion, Activities &amp; Crafts</small>
            </span>
            <span class="pdf-card-dl">${ICONS.download}</span>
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
      </div>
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
    container.innerHTML = `<div class="empty-state">Lesson not found. <button type="button" class="btn btn-primary" id="notfound-home">Back to Schedule</button></div>`;
    container.querySelector("#notfound-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  container.innerHTML = `<div class="loading-state">Loading ${escapeHtml(formatStoryBadge(meta.story))}: ${escapeHtml(meta.title)}...</div>`;

  let lesson;
  try {
    lesson = await store.loadLesson(meta.id);
  } catch (err) {
    container.innerHTML = `<div class="empty-state">Could not load lesson content. <button type="button" class="btn" id="err-home">Go Back</button></div>`;
    container.querySelector("#err-home")?.addEventListener("click", () => navigate("/"));
    return;
  }

  const validSecIds = new Set(SECTIONS.map((s) => s.id));
  const state = {
    section: validSecIds.has(sectionParam) ? sectionParam : "overview",
    playingHeroVideo: false,
    tellMode: "video",
    showAllAges: false,
    checkedQs: new Set(),
  };

  function paint() {
    const scheduleItem = getLessonScheduleItem(lesson, store.schedule);
    const pacing = store.pacingMode;
    const adj = getAdjacentLessons(lesson);
    const useLoopVideo = Boolean(lesson.videoLoop && !prefersReducedMotion());

    const activeIdx = SECTIONS.findIndex((s) => s.id === state.section);
    const nextSec = activeIdx >= 0 && activeIdx < SECTIONS.length - 1 ? SECTIONS[activeIdx + 1] : null;

    const renderSidebarGroup = (phaseKey, num, title) => {
      const items = SECTIONS.filter((s) => s.phase === phaseKey);
      return `
        <div class="sidebar-group sidebar-group-${phaseKey}">
          <div class="sidebar-group-title"><span>${num}</span> ${title}</div>
          ${items
            .map((s) => {
              const rec = isRecommendedForPacing(s, pacing);
              return `<button type="button" class="sidebar-link ${state.section === s.id ? "active" : ""} ${!rec ? "is-dimmed" : ""}" data-sec-go="${s.id}">
                <span>${escapeHtml(s.label)}</span>
                ${s.time ? `<small>${escapeHtml(s.time)}</small>` : ""}
              </button>`;
            })
            .join("")}
        </div>
      `;
    };

    container.innerHTML = `
      <div class="lesson-page">
        <div class="lesson-breadcrumb-bar">
          <button type="button" class="btn btn-sm" id="lesson-back-btn">${ICONS.back} Back to ${store.homeTab === "schedule" ? "Schedule" : "Lessons"}</button>
          <div class="pacing-bar" role="group" aria-label="Lesson duration pacing filter">
            <span class="pacing-label">Pacing:</span>
            ${["full", "30", "45", "60"]
              .map(
                (p) =>
                  `<button type="button" class="pacing-btn ${pacing === p ? "active" : ""}" data-pacing="${p}">${p === "full" ? "Full" : `${p}m`}</button>`
              )
              .join("")}
          </div>
        </div>

        <section class="lesson-hero">
          ${
            state.playingHeroVideo
              ? `<div class="lesson-hero-video-embed">
                  <iframe
                    src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?autoplay=1&rel=0"
                    title="${escapeHtml(lesson.title)}"
                    allow="autoplay; fullscreen; picture-in-picture; web-share"
                    allowfullscreen
                  ></iframe>
                  <button type="button" class="hero-video-close" id="close-hero-video">&times; Close Video</button>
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
                        ${escapeHtml(lesson.passage)} ${ICONS.external}
                      </a>
                      <span class="hero-vol">${escapeHtml(lesson.volume)}</span>
                    </div>
                    <h1 class="lesson-hero-title">${escapeHtml(lesson.title)}</h1>
                    <div class="lesson-hero-cta">
                      <button type="button" class="btn btn-play-hero" id="play-hero-video">${ICONS.play} Watch Story Video</button>
                      <button type="button" class="btn btn-glass" data-present-slide="big-truth">${ICONS.present} Classroom Mode</button>
                    </div>
                  </div>
                </div>`
          }
        </section>

        <section class="lesson-context-bar">
          <div class="context-left">
            ${
              scheduleItem
                ? `<span class="context-date">${ICONS.calendar} <strong>${escapeHtml(formatDate(scheduleItem.date, true))}</strong></span>
                   ${renderTeacherChips(scheduleItem.teachers, scheduleItem.date, lesson.title)}`
                : `<span class="context-date muted">Not currently on the active schedule</span>`
            }
          </div>
          <div class="context-actions">
            <a
              class="btn btn-sm btn-primary"
              id="lesson-guide-pdf-btn"
              href="${escapeHtml(getTeacherGuideMeta(lesson).href)}"
              download="${escapeHtml(getTeacherGuideMeta(lesson).filename)}"
            >${ICONS.download} Teacher Guide PDF</a>
            <button type="button" class="btn btn-sm" id="lesson-pack-btn">${ICONS.pdf} Lesson Pack</button>
            <button type="button" class="btn btn-sm" id="lesson-print-btn">${ICONS.print} Print Sheet</button>
            <div class="share-dropdown">
              <button type="button" class="btn btn-sm" id="lesson-share-toggle">${ICONS.share} Share ${ICONS.chevron}</button>
              <div class="share-menu" id="lesson-share-menu" hidden>
                <button type="button" id="share-teacher-opt">${ICONS.share} Copy Teacher Prep Reminder</button>
                <button type="button" id="share-parent-opt">${ICONS.copy} Copy Parent Take-Home Blurb</button>
                <button type="button" id="share-link-opt">${ICONS.external} Copy Direct Lesson Link</button>
              </div>
            </div>
          </div>
        </section>

        ${
          scheduleItem
            ? `<section class="lesson-note-bar">
                <label for="lesson-prep-note-input">${ICONS.note} Sunday Prep Note:</label>
                <input
                  type="text"
                  id="lesson-prep-note-input"
                  value="${escapeHtml(scheduleItem.note || "")}"
                  placeholder="Add a reminder for this Sunday (e.g., Bring extra glue sticks & scissors)..."
                  maxlength="240"
                />
                <button type="button" class="btn btn-sm" id="save-prep-note-btn">Save Note</button>
              </section>`
            : ""
        }

        <div class="mobile-sec-bar">
          ${SECTIONS.map((s) => {
            const rec = isRecommendedForPacing(s, pacing);
            return `<button type="button" class="mobile-sec-pill ${state.section === s.id ? "active" : ""} ${!rec ? "is-dimmed" : ""}" data-sec-go="${s.id}">${escapeHtml(s.label)}</button>`;
          }).join("")}
        </div>

        <div class="lesson-layout">
          <aside class="lesson-sidebar">
            <button type="button" class="sidebar-overview-btn ${state.section === "overview" ? "active" : ""}" data-sec-go="overview">
              Lesson Overview
            </button>
            ${renderSidebarGroup("read", "1", "Read")}
            ${renderSidebarGroup("teach", "2", "Teach")}
            ${renderSidebarGroup("engage", "3", "Engage")}
            <div class="sidebar-divider"></div>
            <button type="button" class="sidebar-link ${state.section === "printables" ? "active" : ""}" data-sec-go="printables">
              <span>${ICONS.pdf} Printables</span>
              <small>${(lesson.files?.length || 0) + (lesson.extras?.length || 0)}</small>
            </button>
          </aside>

          <div class="lesson-main-col">
            ${renderSectionBody(lesson, state.section, scheduleItem, state)}

            ${
              nextSec
                ? `<div class="section-stepper">
                    <button type="button" class="btn btn-primary" data-sec-go="${nextSec.id}">
                      Up Next: ${escapeHtml(nextSec.label)} &rarr;
                    </button>
                  </div>`
                : ""
            }
          </div>
        </div>

        <nav class="lesson-prev-next" aria-label="Adjacent lessons">
          <div class="prev-next-label">${escapeHtml(adj.contextLabel)}</div>
          <div class="prev-next-grid">
            ${
              adj.prev
                ? `<button type="button" class="prev-next-card" data-jump-lesson="${adj.prev.lesson.id}">
                    <small>&larr; Previous${adj.prev.date ? ` &bull; ${escapeHtml(formatDate(adj.prev.date))}` : ""}</small>
                    <strong>${escapeHtml(formatStoryBadge(adj.prev.lesson.story))}: ${escapeHtml(adj.prev.lesson.title)}</strong>
                  </button>`
                : `<div></div>`
            }
            ${
              adj.next
                ? `<button type="button" class="prev-next-card align-right" data-jump-lesson="${adj.next.lesson.id}">
                    <small>Next${adj.next.date ? ` &bull; ${escapeHtml(formatDate(adj.next.date))}` : ""} &rarr;</small>
                    <strong>${escapeHtml(formatStoryBadge(adj.next.lesson.story))}: ${escapeHtml(adj.next.lesson.title)}</strong>
                  </button>`
                : `<div></div>`
            }
          </div>
        </nav>
      </div>

      ${renderPrintCheatSheet(lesson, scheduleItem)}
    `;

    // Bind events
    bindTeacherChipButtons(container);

    container.querySelector("#lesson-back-btn")?.addEventListener("click", () => navigate("/"));

    container.querySelectorAll("[data-pacing]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setPacingMode(btn.dataset.pacing);
        paint();
      });
    });

    container.querySelector("#play-hero-video")?.addEventListener("click", () => {
      state.playingHeroVideo = true;
      paint();
    });

    container.querySelector("#close-hero-video")?.addEventListener("click", () => {
      state.playingHeroVideo = false;
      paint();
    });

    container.querySelectorAll("[data-present-slide]").forEach((btn) => {
      btn.addEventListener("click", () => openPresentMode(lesson, btn.dataset.presentSlide));
    });

    container.querySelectorAll("[data-sec-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.section = btn.dataset.secGo;
        const path =
          state.section === "overview"
            ? `/lesson/${lesson.id}`
            : `/lesson/${lesson.id}/${state.section}`;
        window.history.replaceState({}, "", path);
        paint();
        const mainCol = container.querySelector(".lesson-main-col");
        if (mainCol && window.innerWidth < 900) {
          mainCol.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    container.querySelectorAll("[data-tell-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tellMode = btn.dataset.tellMode;
        paint();
      });
    });

    container.querySelectorAll("[data-age-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setAgeFilter(btn.dataset.ageFilter, { silent: true });
        paint();
      });
    });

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

    container.querySelector("#lesson-pack-btn")?.addEventListener("click", (e) => {
      downloadWeeklyLessonPack(lesson, e.currentTarget);
    });
    container.querySelector("#printables-pack-btn")?.addEventListener("click", (e) => {
      downloadWeeklyLessonPack(lesson, e.currentTarget);
    });

    container.querySelector("#lesson-print-btn")?.addEventListener("click", () => {
      window.print();
    });

    // Auto-open ESV footnotes drawer if user clicks an inline footnote superscript
    container.querySelectorAll(".esv-prose a.fn").forEach((a) => {
      a.addEventListener("click", () => {
        const drawer = container.querySelector(".esv-footnotes-drawer");
        if (drawer) drawer.open = true;
      });
    });

    // Share dropdown (single clean outside-click listener)
    if (activeShareOutsideClick) {
      document.removeEventListener("click", activeShareOutsideClick);
      activeShareOutsideClick = null;
    }
    const shareToggle = container.querySelector("#lesson-share-toggle");
    const shareMenu = container.querySelector("#lesson-share-menu");
    if (shareToggle && shareMenu) {
      activeShareOutsideClick = () => {
        shareMenu.hidden = true;
      };
      document.addEventListener("click", activeShareOutsideClick);
      shareToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        shareMenu.hidden = !shareMenu.hidden;
      });
    }

    container.querySelector("#share-teacher-opt")?.addEventListener("click", () => {
      if (shareMenu) shareMenu.hidden = true;
      copyTeacherPrep(lesson, scheduleItem);
    });

    container.querySelector("#share-parent-opt")?.addEventListener("click", () => {
      if (shareMenu) shareMenu.hidden = true;
      copyParentBlurb(lesson, scheduleItem);
    });

    container.querySelector("#share-link-opt")?.addEventListener("click", () => {
      if (shareMenu) shareMenu.hidden = true;
      copyTextToClipboard(`${window.location.origin}/lesson/${lesson.id}`, "Direct lesson link copied!");
    });

    // Save prep note
    const noteInput = container.querySelector("#lesson-prep-note-input");
    const saveNoteBtn = container.querySelector("#save-prep-note-btn");
    if (noteInput && saveNoteBtn && scheduleItem) {
      const doSaveNote = async () => {
        const val = noteInput.value.trim();
        await store.mutateConfig((cfg) => {
          if (!cfg.notes) cfg.notes = {};
          if (val) cfg.notes[scheduleItem.date] = val;
          else delete cfg.notes[scheduleItem.date];
        }, val ? "Sunday prep note saved." : "Prep note cleared.");
      };
      saveNoteBtn.addEventListener("click", doSaveNote);
      noteInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          doSaveNote();
        }
      });
    }

    // Prev/Next lesson
    container.querySelectorAll("[data-jump-lesson]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(`/lesson/${btn.dataset.jumpLesson}`));
    });
  }

  paint();
}
