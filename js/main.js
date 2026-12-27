// ============================================================================
// MAIN APPLICATION ENTRYPOINT (Crossway-Native Role-Aware Shell + SPA Router)
// ============================================================================

import { renderTeacherHome } from "./home-view.js";
import { renderTeacherLessonView } from "./lesson-view.js";
import { renderLessonsGalleryView } from "./lessons-gallery-view.js";
import { renderGuideView, renderPrintablesView } from "./libraries-view.js";
import { renderParentHome, renderParentLessonView } from "./parent-view.js";
import { closeTermPackModal } from "./pdf-pack.js";
import { navigate, onRouteChange, parseRoute } from "./router.js";
import { initSchedulerModalEvents, openSchedulerModal } from "./scheduler-modal.js";
import { store } from "./store.js";
import { renderSuppliesView } from "./supplies-view.js";
import { closeTeacherPicker } from "./teacher-picker.js";
import { escapeHtml, ICONS } from "./utils.js";
import { closeVideoModal } from "./video-modal.js";

let currentRoute = parseRoute();

function renderHeader(route) {
  const headerEl = document.getElementById("site-header");
  if (!headerEl) return;

  const isTeacher = store.isTeacher();

  const navItems = isTeacher
    ? [
        { path: "/", name: "lessons", label: "All Lessons" },
        { path: "/printables", name: "printables", label: "Printables" },
        { path: "/schedule", name: "schedule", label: "Schedule" },
        { path: "/supplies", name: "supplies", label: "Supplies" },
        { path: "/guide", name: "guide", label: "Guide" },
      ]
    : [
        { path: "/", name: "lessons", label: "All Stories" },
        { path: "/schedule", name: "schedule", label: "Schedule" },
        { path: "/guide", name: "guide", label: "For Families" },
      ];

  const isNavActive = (item) => {
    if (route.name === item.name) return true;
    if (route.name === "lesson") {
      if (store.lastBrowseContext === "schedule" && item.name === "schedule") return true;
      if (store.lastBrowseContext !== "schedule" && item.name === "lessons") return true;
    }
    return false;
  };

  headerEl.innerHTML = `
    <div class="site-header-inner">
      <a href="/" class="tbs-brand-link" id="brand-home-link" aria-label="${escapeHtml(store.config.churchName)} — The Biggest Story">
        <img class="tbs-brand-logo" src="/assets/tbs/logo-en.webp" alt="The Biggest Story" height="26" />
      </a>

      <nav class="tbs-site-nav" id="tbs-site-nav" aria-label="Main navigation">
        <button type="button" class="tbs-nav-close" id="tbs-nav-close" aria-label="Close menu">
          ${ICONS.close}
        </button>
        <ul class="tbs-nav-list">
          ${navItems
            .map(
              (n) => `
                <li>
                  <a
                    href="${n.path}"
                    class="tbs-nav-link ${isNavActive(n) ? "is-active" : ""}"
                    data-nav="${n.path}"
                    ${isNavActive(n) ? 'aria-current="page"' : ""}
                  >${escapeHtml(n.label)}</a>
                </li>
              `
            )
            .join("")}
        </ul>
        <img class="tbs-nav-mobile-crossway" src="/assets/tbs/crossway.svg" alt="Crossway" height="11" width="100" />
      </nav>

      <div class="tbs-header-mobile-right">
        <button type="button" class="tbs-nav-hamburger" id="tbs-nav-open" aria-label="Open menu" aria-expanded="false">
          ${ICONS.menu}
        </button>
      </div>
    </div>
  `;

  const navEl = headerEl.querySelector("#tbs-site-nav");
  const openBtn = headerEl.querySelector("#tbs-nav-open");
  const closeBtn = headerEl.querySelector("#tbs-nav-close");

  const closeMenu = () => {
    navEl?.classList.remove("is-open");
    openBtn?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("nav-menu-open");
  };

  openBtn?.addEventListener("click", () => {
    navEl?.classList.add("is-open");
    openBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("nav-menu-open");
  });

  closeBtn?.addEventListener("click", closeMenu);

  headerEl.querySelector("#brand-home-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    closeMenu();
    navigate("/");
  });

  headerEl.querySelectorAll("[data-nav]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      closeMenu();
      navigate(a.dataset.nav);
    });
  });

  headerEl.querySelector("#open-scheduler-btn")?.addEventListener("click", () => {
    closeMenu();
    openSchedulerModal("timeline");
  });
  headerEl.querySelector("#open-scheduler-btn-mobile")?.addEventListener("click", () => {
    closeMenu();
    openSchedulerModal("timeline");
  });
}

function renderFooter() {
  const footerEl = document.getElementById("site-footer");
  if (!footerEl) return;
  const isTeacher = store.isTeacher();

  const footerLinks = isTeacher
    ? [
        { path: "/", label: "All Lessons" },
        { path: "/printables", label: "Printables" },
        { path: "/schedule", label: "Schedule" },
        { path: "/supplies", label: "Supplies" },
        { path: "/guide", label: "Guide" },
      ]
    : [
        { path: "/", label: "All Stories" },
        { path: "/schedule", label: "Schedule" },
        { path: "/guide", label: "For Families" },
      ];

  footerEl.innerHTML = `
    <div class="tbs-footer-inner">
      <div class="tbs-footer-brand">
        <img src="/assets/tbs/crossway.svg" alt="Crossway" height="12" width="108" />
        <span class="tbs-footer-church">${escapeHtml(store.config.churchName)}</span>
      </div>
      <nav class="tbs-footer-nav" aria-label="Footer navigation">
        <ul>
          ${footerLinks
            .map(
              (l) => `<li><a href="${l.path}" data-footer-nav="${l.path}">${escapeHtml(l.label)}</a></li>`
            )
            .join("")}
          ${
            isTeacher
              ? `<li><button type="button" class="tbs-footer-btn" id="footer-scheduler-btn">Scheduler</button></li>`
              : ""
          }
          <li><button type="button" class="tbs-footer-btn" id="signout-btn">Sign Out</button></li>
        </ul>
      </nav>
      <div class="tbs-footer-right">
        <span class="tbs-footer-credit">The Biggest Story</span>
      </div>
    </div>
  `;

  footerEl.querySelectorAll("[data-footer-nav]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(a.dataset.footerNav);
    });
  });

  footerEl.querySelector("#footer-scheduler-btn")?.addEventListener("click", () => openSchedulerModal("timeline"));
  footerEl.querySelector("#signout-btn")?.addEventListener("click", async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch {}
    window.location.replace("/");
  });
}

async function renderActiveRoute(route) {
  currentRoute = route;

  // Handle legacy #story-* links
  if (route.name === "legacy-story") {
    const meta = store.findLessonMetaByIdOrStory(route.token);
    if (meta) {
      navigate(`/lesson/${meta.id}`, { replace: true });
      return;
    }
    navigate("/", { replace: true });
    return;
  }

  const main = document.getElementById("app-main");
  const footer = document.getElementById("site-footer");
  if (!main) return;

  const isTeacher = store.isTeacher();

  // Full-bleed routes (dark lessons gallery & lesson pages with full-bleed banner)
  const isFullBleed = route.name === "lessons" || route.name === "lesson";
  main.className = isFullBleed ? "app-main is-full-bleed" : "app-main container";
  document.body.classList.toggle("is-dark-gallery", route.name === "lessons");
  if (footer) footer.hidden = route.name === "lessons";

  renderHeader(route);
  renderFooter();

  if (route.name === "lessons") {
    renderLessonsGalleryView(main, route.section);
    return;
  }

  if (route.name === "schedule") {
    if (isTeacher) renderTeacherHome(main);
    else renderParentHome(main);
    return;
  }

  if (route.name === "lesson") {
    if (isTeacher) await renderTeacherLessonView(main, route.id, route.section);
    else await renderParentLessonView(main, route.id);
    return;
  }

  if (route.name === "videos") {
    navigate("/", { replace: true });
    return;
  }

  if (route.name === "printables") {
    if (isTeacher) renderPrintablesView(main);
    else navigate("/", { replace: true });
    return;
  }

  if (route.name === "supplies") {
    if (isTeacher) await renderSuppliesView(main);
    else navigate("/", { replace: true });
    return;
  }

  if (route.name === "guide") {
    await renderGuideView(main);
    return;
  }

  // Fallback: All Lessons dark gallery
  renderLessonsGalleryView(main, null);
}

function initModals() {
  initSchedulerModalEvents();

  document.getElementById("teacher-picker-close")?.addEventListener("click", closeTeacherPicker);
  document.getElementById("teacher-picker-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "teacher-picker-modal") closeTeacherPicker();
  });

  document.getElementById("term-pack-close")?.addEventListener("click", closeTermPackModal);
  document.getElementById("term-pack-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "term-pack-modal") closeTermPackModal();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeTeacherPicker();
      closeTermPackModal();
    }
  });
}

function injectTeacherModals() {
  if (document.getElementById("scheduler-modal")) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <div id="scheduler-modal" class="modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="scheduler-title">
      <div class="modal-card scheduler-card">
        <div class="scheduler-header">
          <div>
            <div class="scheduler-title-row">
              <h2 id="scheduler-title">Scheduler</h2>
              <span class="live-sync-pill" id="live-sync-pill" hidden>&#9679; Live Sync On</span>
            </div>
            <p class="scheduler-sub">Manage holiday blockouts, special Sundays, teacher roster &amp; age group labels.</p>
          </div>
          <button type="button" class="modal-close scheduler-close" id="scheduler-close" aria-label="Close scheduler">&times;</button>
        </div>
        <div id="scheduler-draft-banner" class="draft-banner" hidden>
          <span><strong>Local preview mode:</strong> Changes are saved in this browser.</span>
          <div class="draft-banner-actions">
            <button type="button" class="btn btn-primary btn-xs" id="banner-download-btn">Download Backup</button>
            <button type="button" class="btn btn-xs" id="banner-reset-btn">Discard Draft</button>
          </div>
        </div>
        <div class="scheduler-tabs" role="tablist" aria-label="Scheduler sections">
          <button type="button" class="sched-tab-btn active" role="tab" aria-selected="true" data-sched-tab="timeline">Sundays &amp; Blockouts</button>
          <button type="button" class="sched-tab-btn" role="tab" aria-selected="false" data-sched-tab="teachers">Teacher Roster</button>
          <button type="button" class="sched-tab-btn" role="tab" aria-selected="false" data-sched-tab="settings">Settings</button>
        </div>
        <div id="scheduler-body" class="scheduler-body"></div>
        <div class="scheduler-footer">
          <span class="scheduler-footer-note">Changes save automatically.</span>
          <button type="button" class="btn btn-primary" id="scheduler-done-btn">Done</button>
        </div>
      </div>
    </div>

    <div id="teacher-picker-modal" class="modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="teacher-picker-title">
      <div class="modal-card teacher-picker-card">
        <button type="button" class="modal-close" id="teacher-picker-close" aria-label="Close picker">&times;</button>
        <div id="teacher-picker-content"></div>
      </div>
    </div>

    <div id="term-pack-modal" class="modal-backdrop" hidden role="dialog" aria-modal="true" aria-labelledby="term-pack-title">
      <div class="modal-card teacher-picker-card">
        <button type="button" class="modal-close" id="term-pack-close" aria-label="Close Term PDF Pack">&times;</button>
        <div id="term-pack-content"></div>
      </div>
    </div>
  `;
  while (wrap.firstElementChild) {
    document.body.appendChild(wrap.firstElementChild);
  }
}

async function boot() {
  const main = document.getElementById("app-main");
  if (main) main.innerHTML = `<div class="loading-state">Loading...</div>`;

  try {
    await store.init();
  } catch (err) {
    if (main) main.innerHTML = `<div class="empty-state">Could not connect to server. Please refresh.</div>`;
    console.error(err);
    return;
  }

  document.getElementById("video-modal-close")?.addEventListener("click", closeVideoModal);
  document.getElementById("video-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "video-modal") closeVideoModal();
  });

  if (store.isTeacher()) {
    injectTeacherModals();
    initModals();
  }

  document.title = `${store.config.churchName} — The Biggest Story`;

  store.subscribe((reason) => {
    if (reason === "sync") {
      const dot = document.getElementById("draft-dot");
      if (dot) dot.hidden = !store.hasUnsavedDraft;
      return;
    }
    renderActiveRoute(parseRoute());
  });

  onRouteChange((route) => renderActiveRoute(route));
  await renderActiveRoute(parseRoute());
}

boot();
