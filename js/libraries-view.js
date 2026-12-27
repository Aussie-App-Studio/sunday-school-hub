// ============================================================================
// LIBRARIES & REFERENCE VIEWS:
//   - /videos     (Video Library — works cleanly for BOTH Teacher & Parent)
//   - /printables (Printables Browser — Teacher only)
//   - /guide      (Teacher: How to Use + FAQ | Parent: For Families Tips)
// ============================================================================

import { BIBLE_SECTIONS, getBibleSectionId, VOLUMES } from "./config.js";
import { downloadWeeklyLessonPack } from "./pdf-pack.js";
import { navigate } from "./router.js";
import { store } from "./store.js";
import {
  ageGroupLabel,
  escapeHtml,
  formatAgeLabel,
  formatStoryBadge,
  formatStoryPrefix,
  getStoryKeywords,
  ICONS,
  renderAgePills,
} from "./utils.js";

// ---------------- VIDEO LIBRARY (Teacher & Parent) ----------------
export function renderVideosView(container) {
  let activeVol = "all";
  let query = "";
  let playingLesson = null;

  function paint() {
    const filtered = store.lessonsIndex.filter((l) => {
      if (activeVol !== "all" && l.volume !== activeVol) return false;
      if (!query.trim()) return true;
      const hay = `${l.story} ${l.title} ${l.passage} ${l.bigTruth || ""} ${getStoryKeywords(l.story)}`.toLowerCase();
      return query
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => hay.includes(tok));
    });

    container.innerHTML = `
      <div class="page-head">
        <div>
          <span class="phase-pill">Watch Together</span>
          <h1>Video Library</h1>
          <p class="page-sub">All 112 animated Bible story videos from Genesis to Revelation, plus Easter &amp; Christmas specials.</p>
        </div>
      </div>

      ${
        playingLesson
          ? `<section class="inline-player-card">
              <div class="inline-player-head">
                <div>
                  <span class="story-num">${escapeHtml(formatStoryBadge(playingLesson.story))}</span>
                  <strong>${escapeHtml(playingLesson.title)}</strong>
                  <span class="muted-note">(${escapeHtml(playingLesson.passage)})</span>
                </div>
                <div class="inline-player-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-open-lesson="${playingLesson.id}">Open Story</button>
                  <button type="button" class="btn btn-sm" id="close-video-player">&times; Close</button>
                </div>
              </div>
              <div class="video-embed-box">
                <iframe
                  src="https://www.youtube.com/embed/${encodeURIComponent(playingLesson.youtubeId)}?autoplay=1&rel=0"
                  title="${escapeHtml(playingLesson.title)}"
                  allow="autoplay; fullscreen; picture-in-picture; web-share"
                  allowfullscreen
                ></iframe>
              </div>
            </section>`
          : ""
      }

      <section class="controls">
        <div class="nav-bar">
          <div class="tabs-scroll-wrap">
            <div class="term-tabs">
              <button type="button" class="tab-btn ${activeVol === "all" ? "active" : ""}" data-vvol="all">All (${store.lessonsIndex.length})</button>
              ${VOLUMES.map(
                (v) =>
                  `<button type="button" class="tab-btn ${activeVol === v.id ? "active" : ""}" data-vvol="${escapeHtml(v.id)}">${escapeHtml(v.short)}</button>`
              ).join("")}
            </div>
          </div>
          <div class="search-wrap">
            ${ICONS.search}
            <input type="search" id="vid-search" placeholder="Search videos..." value="${escapeHtml(query)}" aria-label="Search videos" />
          </div>
        </div>
      </section>

      <div class="lesson-grid">
        ${filtered
          .map(
            (l) => `
            <article class="story-card video-card">
              <button type="button" class="story-card-media video-play-trigger" data-play-vid="${l.id}">
                <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" loading="lazy" />
                <span class="story-card-badge">${escapeHtml(formatStoryPrefix(l.story))}</span>
                <span class="video-play-circle">${ICONS.play}</span>
              </button>
              <div class="story-card-body">
                <div class="story-card-meta"><span>${escapeHtml(l.passage)}</span></div>
                <h3 class="story-card-title">
                  <a href="/lesson/${l.id}" data-open-lesson="${l.id}">${escapeHtml(l.title)}</a>
                </h3>
                <div class="story-card-footer">
                  <button type="button" class="btn btn-xs btn-primary" data-play-vid="${l.id}">${ICONS.play} Watch</button>
                  <button type="button" class="btn btn-xs" data-open-lesson="${l.id}">Open Story</button>
                </div>
              </div>
            </article>`
          )
          .join("")}
      </div>
    `;

    container.querySelectorAll("[data-vvol]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeVol = btn.dataset.vvol;
        paint();
      });
    });

    const inp = container.querySelector("#vid-search");
    if (inp) {
      inp.addEventListener("input", () => {
        query = inp.value;
        paint();
        const nextInp = container.querySelector("#vid-search");
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(query.length, query.length);
        }
      });
    }

    container.querySelectorAll("[data-play-vid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        playingLesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.playVid));
        paint();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    container.querySelector("#close-video-player")?.addEventListener("click", () => {
      playingLesson = null;
      paint();
    });

    container.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });
  }

  paint();
}

// ---------------- PRINTABLES BROWSER (Teacher Only) ----------------
export function renderPrintablesView(container) {
  if (!store.isTeacher()) {
    navigate("/", { replace: true });
    return;
  }

  let activeSec = "pentateuch";
  let query = "";

  function paint() {
    const ageFilter = store.ageFilter;
    const q = query.trim();
    const filtered = store.lessonsIndex.filter((l) => {
      if (!q && activeSec !== "all" && getBibleSectionId(l.id) !== activeSec) return false;
      if (!q) return true;
      const hay = `${l.story} ${l.title} ${l.passage} ${(l.craftNames || []).join(" ")} ${getStoryKeywords(l.story)}`.toLowerCase();
      return q
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => hay.includes(tok));
    });

    container.innerHTML = `
      <div class="tbs-single-column">
        <div class="page-head">
          <div>
            <span class="tbs-kicker-meta is-engage">Teacher Resources</span>
            <h1>Printables</h1>
            <p class="page-sub">
              Coloring pages, activity sheets, craft templates, Big Truth &amp; Verse squares, and classroom signs.
            </p>
          </div>
          <div class="page-head-actions">
            ${renderAgePills(ageFilter, store.config)}
          </div>
        </div>

        <div class="tbs-printables-filter-bar" role="tablist" aria-label="Filter printables by Bible section">
          ${BIBLE_SECTIONS.map(
            (sec) =>
              `<button type="button" class="tbs-filter-pill ${activeSec === sec.id && !q ? "is-active" : ""}" data-psec="${sec.id}">${escapeHtml(sec.short)}</button>`
          ).join("")}
          <button type="button" class="tbs-filter-pill ${activeSec === "all" && !q ? "is-active" : ""}" data-psec="all">All (112)</button>
        </div>

        <div class="tbs-printables-search-row">
          <div class="search-wrap search-wrap-grow">
            ${ICONS.search}
            <input type="search" id="pr-search" placeholder="Search all 112 stories or craft templates..." value="${escapeHtml(query)}" aria-label="Search printables" />
          </div>
        </div>

        <div class="printables-browser-list">
          ${filtered
            .map((l, idx) => {
              const files = (l.files || []).filter(
                (f) => ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter
              );
              const extras = l.extras || [];
              return `
                <article class="printable-row-card">
                  <a href="/lesson/${l.id}/printables" class="printable-row-thumb" data-open-lesson="${l.id}">
                    <img src="${escapeHtml(l.cardImage)}" alt="${escapeHtml(l.title)}" ${idx >= 8 ? 'loading="lazy"' : ""} />
                  </a>
                  <div class="printable-row-body">
                    <div class="printable-row-head">
                      <div>
                        <span class="tbs-printable-meta">${escapeHtml(formatStoryBadge(l.story))} &bull; ${escapeHtml(l.passage)}</span>
                        <a href="/lesson/${l.id}" class="printable-row-title" data-open-lesson="${l.id}">${escapeHtml(l.title)}</a>
                      </div>
                    </div>
                    <div class="printable-pills">
                      ${files
                        .map(
                          (f) =>
                            `<a class="tbs-pdf-chip" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(formatAgeLabel(f.label, store.config))}</span></a>`
                        )
                        .join("")}
                      ${extras
                        .map(
                          (f) =>
                            `<a class="tbs-pdf-chip is-extra" href="${escapeHtml(f.path)}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(f.label)}</span></a>`
                        )
                        .join("")}
                      <button type="button" class="tbs-pdf-chip is-merge" data-pr-pack="${l.id}">${ICONS.download}<span>All in 1 PDF</span></button>
                    </div>
                  </div>
                </article>`;
            })
            .join("") || `<div class="empty-state">No printables matched “${escapeHtml(query)}”.</div>`}
        </div>
      </div>
    `;

    container.querySelectorAll("[data-age-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setAgeFilter(btn.dataset.ageFilter, { silent: true });
        paint();
      });
    });

    container.querySelectorAll("[data-psec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSec = btn.dataset.psec;
        query = "";
        paint();
      });
    });

    const inp = container.querySelector("#pr-search");
    if (inp) {
      inp.addEventListener("input", () => {
        query = inp.value;
        paint();
        const nextInp = container.querySelector("#pr-search");
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(query.length, query.length);
        }
      });
    }

    container.querySelectorAll("[data-pr-pack]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lesson = store.lessonsIndex.find((l) => l.id === Number(btn.dataset.prPack));
        if (lesson) downloadWeeklyLessonPack(lesson, btn);
      });
    });

    container.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });
  }

  paint();
}

// ---------------- REFERENCE GUIDE (/guide) ----------------
export async function renderGuideView(container) {
  container.innerHTML = `<div class="loading-state">Loading guide...</div>`;
  let ref;
  try {
    ref = await store.loadReference();
  } catch {
    container.innerHTML = `<div class="empty-state">Could not load guide content.</div>`;
    return;
  }

  if (!store.isTeacher()) {
    // Stealth Parent View: For Families only
    const fam = ref.forFamilies;
    if (!fam) {
      container.innerHTML = `<div class="empty-state">Guide unavailable.</div>`;
      return;
    }
    container.innerHTML = `
      <div class="guide-page">
        <div class="page-head">
          <div>
            <span class="phase-pill">At Home</span>
            <h1>${escapeHtml(fam.title)}</h1>
            <p class="page-sub">${escapeHtml(fam.subtitle)}</p>
          </div>
        </div>

        <div class="guide-video-card">
          <div class="video-embed-box">
            <iframe
              src="https://www.youtube.com/embed/${encodeURIComponent(fam.introVideoId)}?rel=0"
              title="${escapeHtml(fam.title)}"
              allow="autoplay; fullscreen; picture-in-picture; web-share"
              allowfullscreen
            ></iframe>
          </div>
        </div>

        <div class="family-tips-grid">
          ${(fam.tips || [])
            .map(
              (t, i) => `
              <div class="tip-card">
                <div class="tip-num">${i + 1}</div>
                <h3>${escapeHtml(t.title)}</h3>
                <p>${escapeHtml(t.text)}</p>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;
    return;
  }

  // Teacher View: How to Use + 30/45/60m Pacing Matrix + Intro Video + Curated FAQs
  const htu = ref.howToUse;
  const ft = ref.forTeachers;
  const faqs = ref.faq || [];

  container.innerHTML = `
    <div class="guide-page">
      <div class="page-head">
        <div>
          <span class="phase-pill">Teacher Guide</span>
          <h1>How to Use The Biggest Story</h1>
          <p class="page-sub">${escapeHtml(ft?.subtitle || "")}</p>
        </div>
      </div>

      ${
        ft?.introVideoId
          ? `<div class="guide-video-card">
              <div class="video-embed-box">
                <iframe
                  src="https://www.youtube.com/embed/${encodeURIComponent(ft.introVideoId)}?rel=0"
                  title="The Biggest Story for Teachers"
                  allow="autoplay; fullscreen; picture-in-picture; web-share"
                  allowfullscreen
                ></iframe>
              </div>
            </div>`
          : ""
      }

      <section class="guide-card">
        <h2>Modular Classroom Pacing (30 / 45 / 60 Minutes)</h2>
        ${(htu?.intro || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
        <div class="matrix-wrap">
          <table class="pacing-matrix">
            <thead>
              <tr>
                <th>Phase</th>
                <th>Component</th>
                <th>Duration</th>
                <th>30 min</th>
                <th>45 min</th>
                <th>60 min</th>
              </tr>
            </thead>
            <tbody>
              ${(htu?.matrix || [])
                .map(
                  (row) => `
                  <tr>
                    <td><span class="phase-pill phase-${row.phase.toLowerCase()}">${escapeHtml(row.phase)}</span></td>
                    <td><strong>${escapeHtml(row.name)}</strong></td>
                    <td>${escapeHtml(row.time)}</td>
                    <td class="mat-cell">${row.min30 ? "&#10003;" : "&mdash;"}</td>
                    <td class="mat-cell">${row.min45 ? "&#10003;" : "&mdash;"}</td>
                    <td class="mat-cell">${row.min60 ? "&#10003;" : "&mdash;"}</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </section>

      <section class="guide-card">
        <h2>Lesson Components</h2>
        <div class="htu-sections">
          ${(htu?.sections || [])
            .map(
              (sec) => `
              <div class="htu-phase-block">
                <h3>${escapeHtml(sec.phase)}</h3>
                ${sec.items
                  .map(
                    (it) => `
                    <div class="htu-item">
                      <h4>${escapeHtml(it.heading)}</h4>
                      ${it.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
                    </div>`
                  )
                  .join("")}
              </div>`
            )
            .join("")}
        </div>
      </section>

      ${
        faqs.length
          ? `<section class="guide-card">
              <h2>Frequently Asked Questions</h2>
              ${faqs
                .map(
                  (g) => `
                  <div class="faq-group">
                    <h3>${escapeHtml(g.heading)}</h3>
                    ${g.items
                      .map(
                        (item) => `
                        <details class="faq-item">
                          <summary>${escapeHtml(item.question)}</summary>
                          <div class="faq-answer">${item.answerHtml}</div>
                        </details>`
                      )
                      .join("")}
                  </div>`
                )
                .join("")}
            </section>`
          : ""
      }
    </div>
  `;
}
