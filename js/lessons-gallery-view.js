// ============================================================================
// ALL LESSONS DARK GALLERY (/lessons & /lessons/:section)
// Crossway-native dark charcoal gallery with Bible-section sidebar,
// instant search across all 112 stories, Next Sunday badge, and schedule dates.
// Works seamlessly for both Teachers and Parents (zero role leakage).
// ============================================================================

import { BIBLE_SECTIONS, getBibleSectionId } from "./config.js";
import { navigate } from "./router.js";
import { getLessonScheduleItem, getNextSundayContext } from "./schedule-engine.js";
import { store } from "./store.js";
import {
  escapeHtml,
  formatShortDate,
  formatStoryPrefix,
  getStoryKeywords,
  ICONS,
} from "./utils.js";
import { openVideoModal } from "./video-modal.js";

const LAST_SECTION_KEY = "ssh_last_bible_section_v1";
const VALID_SECTION_IDS = new Set(BIBLE_SECTIONS.map((s) => s.id));

function getDefaultSection(nextLesson) {
  try {
    const saved = localStorage.getItem(LAST_SECTION_KEY);
    if (saved && VALID_SECTION_IDS.has(saved)) return saved;
  } catch {}
  if (nextLesson) return getBibleSectionId(nextLesson.id);
  return "pentateuch";
}

function saveLastSection(secId) {
  if (!VALID_SECTION_IDS.has(secId)) return;
  try {
    localStorage.setItem(LAST_SECTION_KEY, secId);
  } catch {}
}

function formatTeacherShort(teachers) {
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

function matchesGallerySearch(lesson, schedItem, isTeacher, q) {
  if (!q) return true;
  const teacherStr =
    isTeacher && schedItem
      ? `${schedItem.teachers?.k2 || ""} ${schedItem.teachers?.["36"] || ""} ${schedItem.note || ""}`
      : "";
  const haystack = [
    lesson.id,
    lesson.story,
    `story ${lesson.story}`,
    lesson.title,
    lesson.passage,
    lesson.volume,
    lesson.bigTruth,
    lesson.memoryVerse,
    lesson.memoryVerseRef,
    ...(isTeacher ? lesson.craftNames || [] : []),
    ...(isTeacher ? lesson.activityNames || [] : []),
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

function renderStoryCard(lesson, schedItem, isNext, isTeacher) {
  const numLabel =
    typeof lesson.story === "number" ? `${lesson.story}. ${lesson.passage}` : `${lesson.story} • ${lesson.passage}`;
  const teacherText = isTeacher && schedItem ? formatTeacherShort(schedItem.teachers) : "";
  const dateParts = [];
  if (schedItem) dateParts.push(formatShortDate(schedItem.date));
  if (teacherText) dateParts.push(teacherText);

  return `
    <article class="tbs-story-card ${isNext ? "is-next" : ""}">
      <div class="tbs-story-media">
        <a href="/lesson/${lesson.id}" class="tbs-story-img-link" data-open-lesson="${lesson.id}">
          <img src="${escapeHtml(lesson.cardImage)}" alt="${escapeHtml(lesson.title)}" loading="lazy" />
        </a>
        ${
          lesson.youtubeId
            ? `<button type="button" class="tbs-story-play" data-play-video="${lesson.id}" title="Watch ${escapeHtml(lesson.title)} video" aria-label="Watch ${escapeHtml(lesson.title)} video">
                ${ICONS.play}
              </button>`
            : ""
        }
      </div>
      <a href="/lesson/${lesson.id}" class="tbs-story-meta-link" data-open-lesson="${lesson.id}">
        <span class="tbs-story-meta">${escapeHtml(numLabel)}</span>
      </a>
      <a href="/lesson/${lesson.id}" class="tbs-story-title-link" data-open-lesson="${lesson.id}">
        <span class="tbs-story-title">${escapeHtml(lesson.title)}</span>
      </a>
      ${
        dateParts.length || isNext
          ? `<div class="tbs-card-schedule">
              ${isNext ? `<span class="tbs-next-badge">Next Sunday</span>` : ""}
              ${dateParts.length ? `<span class="tbs-card-date">${escapeHtml(dateParts.join(" • "))}</span>` : ""}
            </div>`
          : ""
      }
    </article>
  `;
}

export function renderLessonsGalleryView(container, sectionParam = null) {
  const isTeacher = store.isTeacher();
  const nextCtx = getNextSundayContext(store.schedule);
  const nextTeaching = nextCtx?.nextTeaching || null;
  const nextLessonId = nextTeaching?.lesson ? Number(nextTeaching.lesson.id) : null;
  const nextSectionId = nextLessonId ? getBibleSectionId(nextLessonId) : null;

  let activeSection =
    sectionParam && VALID_SECTION_IDS.has(sectionParam)
      ? sectionParam
      : getDefaultSection(nextTeaching?.lesson);
  saveLastSection(activeSection);

  let searchQuery = "";
  let mobileMenuOpen = false;

  function renderGridHtml() {
    const q = searchQuery.trim();
    if (q) {
      const matches = store.lessonsIndex.filter((l) => {
        const sched = getLessonScheduleItem(l, store.schedule);
        return matchesGallerySearch(l, sched, isTeacher, q);
      });
      if (!matches.length) {
        return `<p class="tbs-gallery-empty">No stories matched “${escapeHtml(q)}”. Try a Bible book, story name, number, or keyword.</p>`;
      }
      return `
        <p class="tbs-gallery-status">Found <strong>${matches.length}</strong> ${matches.length === 1 ? "story" : "stories"} across all 112 lessons</p>
        <div class="tbs-story-grid">
          ${matches
            .map((l) => {
              const sched = getLessonScheduleItem(l, store.schedule);
              const isNext = nextLessonId !== null && Number(l.id) === nextLessonId;
              return renderStoryCard(l, sched, isNext, isTeacher);
            })
            .join("")}
        </div>
      `;
    }

    const sectionLessons = store.lessonsIndex.filter((l) => getBibleSectionId(l.id) === activeSection);
    if (activeSection === "special") {
      const easter = sectionLessons.filter((l) => String(l.story).startsWith("Easter"));
      const christmas = sectionLessons.filter((l) => String(l.story).startsWith("Christmas"));
      return `
        ${
          easter.length
            ? `<h3 class="tbs-gallery-subheading">Easter Lessons</h3>
               <div class="tbs-story-grid">
                 ${easter
                   .map((l) =>
                     renderStoryCard(
                       l,
                       getLessonScheduleItem(l, store.schedule),
                       nextLessonId !== null && Number(l.id) === nextLessonId,
                       isTeacher
                     )
                   )
                   .join("")}
               </div>`
            : ""
        }
        ${easter.length && christmas.length ? `<hr class="tbs-gallery-divider" />` : ""}
        ${
          christmas.length
            ? `<h3 class="tbs-gallery-subheading">Christmas Lessons</h3>
               <div class="tbs-story-grid">
                 ${christmas
                   .map((l) =>
                     renderStoryCard(
                       l,
                       getLessonScheduleItem(l, store.schedule),
                       nextLessonId !== null && Number(l.id) === nextLessonId,
                       isTeacher
                     )
                   )
                   .join("")}
               </div>`
            : ""
        }
      `;
    }

    return `
      <div class="tbs-story-grid">
        ${sectionLessons
          .map((l) => {
            const sched = getLessonScheduleItem(l, store.schedule);
            const isNext = nextLessonId !== null && Number(l.id) === nextLessonId;
            return renderStoryCard(l, sched, isNext, isTeacher);
          })
          .join("")}
      </div>
    `;
  }

  function bindGridEvents(root) {
    root.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        store.lastBrowseContext = "volume";
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });

    root.querySelectorAll("[data-play-video]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const lesson = store.lessonsIndex.find((l) => Number(l.id) === Number(btn.dataset.playVideo));
        if (lesson) openVideoModal(lesson);
      });
    });
  }

  function paint() {
    const activeMeta = BIBLE_SECTIONS.find((s) => s.id === activeSection) || BIBLE_SECTIONS[0];

    container.innerHTML = `
      <div class="tbs-gallery-mobile-bar">
        <button type="button" class="tbs-gallery-mobile-trigger" id="tbs-gallery-mobile-open" aria-expanded="${mobileMenuOpen}">
          ${ICONS.menu}
          <strong>${escapeHtml(activeMeta.label)}</strong>
        </button>
      </div>

      <section class="tbs-gallery-layout">
        <aside class="tbs-gallery-sidebar ${mobileMenuOpen ? "is-open" : ""}" id="tbs-gallery-sidebar">
          <div class="tbs-gallery-sidebar-inner">
            <div class="tbs-gallery-sidebar-head">
              <h2 class="tbs-gallery-heading">${isTeacher ? "Lessons" : "Stories"}</h2>
              <button type="button" class="tbs-gallery-sidebar-close" id="tbs-gallery-mobile-close" aria-label="Close sections">
                ${ICONS.close}
              </button>
            </div>
            <nav class="tbs-section-filter" aria-label="Bible sections">
              ${BIBLE_SECTIONS.map((sec) => {
                const isActive = sec.id === activeSection;
                const hasNext = sec.id === nextSectionId;
                return `
                  <a
                    href="/lessons/${sec.id}"
                    class="tbs-section-btn ${isActive ? "is-active" : ""} ${hasNext ? "has-dot" : ""}"
                    data-sec-id="${sec.id}"
                    ${isActive ? 'aria-current="page"' : ""}
                  >
                    <span>${escapeHtml(sec.label)}</span>
                  </a>
                `;
              }).join("")}
            </nav>
            <hr class="tbs-gallery-sidebar-hr" />
            <div class="tbs-gallery-sidebar-links">
              <a href="/schedule" class="tbs-gallery-icon-link" data-nav-go="/schedule">
                ${ICONS.calendar}
                <span>Church Schedule</span>
              </a>
              ${
                isTeacher
                  ? `<a href="/printables" class="tbs-gallery-icon-link" data-nav-go="/printables">
                      ${ICONS.pdf}
                      <span>Printables</span>
                    </a>
                    <a href="/supplies" class="tbs-gallery-icon-link" data-nav-go="/supplies">
                      ${ICONS.scissors}
                      <span>Supply List</span>
                    </a>`
                  : ""
              }
              <button type="button" class="tbs-gallery-icon-link tbs-gallery-signout" id="tbs-gallery-signout">
                ${ICONS.lock}
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        <div class="tbs-gallery-content">
          <div class="tbs-search-bar">
            <div class="tbs-search-input-wrap">
              <span class="tbs-search-icon" aria-hidden="true">${ICONS.search}</span>
              <input
                type="search"
                class="tbs-search-input"
                id="tbs-gallery-search"
                value="${escapeHtml(searchQuery)}"
                placeholder="Search all 112 stories (title, Bible book, verse, number)..."
                aria-label="Search all stories"
                autocomplete="off"
              />
              <button type="button" class="tbs-search-clear" id="tbs-gallery-search-clear" aria-label="Clear search" ${searchQuery ? "" : "hidden"}>&times;</button>
            </div>
            ${
              nextTeaching?.lesson
                ? `<div class="tbs-sched-chip">
                    <a href="/lesson/${nextTeaching.lesson.id}" class="tbs-sched-chip-link" data-open-next="${nextTeaching.lesson.id}">
                      ${ICONS.calendar}
                      <span>Next: <strong>${escapeHtml(formatShortDate(nextTeaching.date))}</strong> · ${escapeHtml(formatStoryPrefix(nextTeaching.lesson.story))} ${escapeHtml(nextTeaching.lesson.title)}</span>
                    </a>
                  </div>`
                : ""
            }
          </div>

          <div id="tbs-gallery-grid-mount">
            ${renderGridHtml()}
          </div>
        </div>
      </section>
    `;

    const gridMount = container.querySelector("#tbs-gallery-grid-mount");
    if (gridMount) bindGridEvents(gridMount);

    // Sidebar section switching
    container.querySelectorAll("[data-sec-id]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        activeSection = a.dataset.secId;
        saveLastSection(activeSection);
        searchQuery = "";
        mobileMenuOpen = false;
        window.history.replaceState({}, "", `/lessons/${activeSection}`);
        paint();
        window.scrollTo({ top: 0, behavior: "instant" });
      });
    });

    // Sidebar cross-page links
    container.querySelectorAll("[data-nav-go]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(a.dataset.navGo);
      });
    });

    container.querySelector("#tbs-gallery-signout")?.addEventListener("click", async () => {
      try {
        await fetch("/api/logout", { method: "POST" });
      } catch {}
      window.location.replace("/");
    });

    // Next Sunday chip
    container.querySelector("[data-open-next]")?.addEventListener("click", (e) => {
      e.preventDefault();
      store.lastBrowseContext = "schedule";
      navigate(`/lesson/${e.currentTarget.dataset.openNext}`);
    });

    // Mobile drawer open/close
    container.querySelector("#tbs-gallery-mobile-open")?.addEventListener("click", () => {
      mobileMenuOpen = !mobileMenuOpen;
      container.querySelector("#tbs-gallery-sidebar")?.classList.toggle("is-open", mobileMenuOpen);
    });
    container.querySelector("#tbs-gallery-mobile-close")?.addEventListener("click", () => {
      mobileMenuOpen = false;
      container.querySelector("#tbs-gallery-sidebar")?.classList.remove("is-open");
    });
    container.querySelector("#tbs-gallery-sidebar")?.addEventListener("click", (e) => {
      if (e.target.id === "tbs-gallery-sidebar") {
        mobileMenuOpen = false;
        e.currentTarget.classList.remove("is-open");
      }
    });

    // Instant search
    const input = container.querySelector("#tbs-gallery-search");
    const clearBtn = container.querySelector("#tbs-gallery-search-clear");
    if (input && clearBtn && gridMount) {
      const updateSearch = () => {
        searchQuery = input.value;
        clearBtn.hidden = !searchQuery.trim();
        gridMount.innerHTML = renderGridHtml();
        bindGridEvents(gridMount);
      };
      input.addEventListener("input", updateSearch);
      clearBtn.addEventListener("click", () => {
        input.value = "";
        updateSearch();
        input.focus();
      });
    }
  }

  paint();
}
