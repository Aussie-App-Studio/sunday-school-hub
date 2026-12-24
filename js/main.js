// ============================================================================
// MAIN APPLICATION ENTRYPOINT (Role-Aware Shell + SPA Router)
// ============================================================================

import { renderTeacherHome } from "./home-view.js";
import { renderTeacherLessonView } from "./lesson-view.js";
import { renderGuideView, renderPrintablesView } from "./libraries-view.js";
import { renderParentHome, renderParentLessonView } from "./parent-view.js";
import { closeTermPackModal } from "./pdf-pack.js";
import { navigate, onRouteChange, parseRoute } from "./router.js";
import { initSchedulerModalEvents, openSchedulerModal } from "./scheduler-modal.js";
import { store } from "./store.js";
import { renderSuppliesView } from "./supplies-view.js";
import { closeTeacherPicker } from "./teacher-picker.js";
import { escapeHtml, getAgeLabels, ICONS } from "./utils.js";
import { closeVideoModal } from "./video-modal.js";

let currentRoute = parseRoute();

function renderHeader(route) {
  const headerEl = document.getElementById("site-header");
  if (!headerEl) return;

  const isTeacher = store.isTeacher();
  const labels = getAgeLabels(store.config);
  const age = store.ageFilter;

  const navItems = isTeacher
    ? [
        { path: "/", name: "home", label: "Schedule" },
        { path: "/printables", name: "printables", label: "Printables" },
        { path: "/supplies", name: "supplies", label: "Supplies" },
        { path: "/guide", name: "guide", label: "Guide" },
      ]
    : [
        { path: "/", name: "home", label: "Schedule" },
        { path: "/guide", name: "guide", label: "For Families" },
      ];

  headerEl.innerHTML = `
    <div class="container header-inner">
      <div class="header-top-row">
        <a href="/" class="brand-lockup" id="brand-home-link">
          <img class="brand-emblem" src="/assets/app-icon.png" alt="" aria-hidden="true" />
          <div class="brand-text">
            <p class="eyebrow">${escapeHtml(store.config.churchName)}</p>
            <h1>The Biggest Story</h1>
          </div>
        </a>
        ${
          isTeacher
            ? `<button type="button" class="scheduler-trigger mobile-only" id="open-scheduler-btn-mobile" aria-haspopup="dialog">
                ${ICONS.calendar}
                <span>Scheduler</span>
              </button>`
            : ""
        }
      </div>

      <nav class="primary-nav" aria-label="Main navigation">
        ${navItems
          .map(
            (n) =>
              `<a href="${n.path}" class="primary-nav-link ${route.name === n.name || (n.name === "home" && route.name === "lesson") ? "active" : ""}" data-nav="${n.path}">${escapeHtml(n.label)}</a>`
          )
          .join("")}
      </nav>

      <div class="header-actions">
        <div class="age-toggle" role="group" aria-label="Age group filter">
          <button type="button" class="toggle-btn ${age === "all" ? "active" : ""}" data-age="all" aria-pressed="${age === "all"}">All ${escapeHtml(labels.all)}</button>
          <button type="button" class="toggle-btn ${age === "k2" ? "active" : ""}" data-age="k2" aria-pressed="${age === "k2"}">${escapeHtml(labels.younger)}</button>
          <button type="button" class="toggle-btn ${age === "36" ? "active" : ""}" data-age="36" aria-pressed="${age === "36"}">${escapeHtml(labels.older)}</button>
        </div>
        ${
          isTeacher
            ? `<button type="button" class="scheduler-trigger desktop-only" id="open-scheduler-btn" aria-haspopup="dialog" title="Manage term dates, blockouts, roster &amp; age labels">
                ${ICONS.calendar}
                <span>Scheduler</span>
                <span class="draft-dot" id="draft-dot" ${store.hasUnsavedDraft ? "" : "hidden"}></span>
              </button>`
            : ""
        }
      </div>
    </div>
  `;

  headerEl.querySelector("#brand-home-link")?.addEventListener("click", (e) => {
    e.preventDefault();
    navigate("/");
  });

  headerEl.querySelectorAll("[data-nav]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(a.dataset.nav);
    });
  });

  headerEl.querySelectorAll("[data-age]").forEach((btn) => {
    btn.addEventListener("click", () => store.setAgeFilter(btn.dataset.age));
  });

  headerEl.querySelector("#open-scheduler-btn")?.addEventListener("click", () => openSchedulerModal("timeline"));
  headerEl.querySelector("#open-scheduler-btn-mobile")?.addEventListener("click", () => openSchedulerModal("timeline"));
}

function renderFooter() {
  const footerEl = document.getElementById("site-footer");
  if (!footerEl) return;
  const isTeacher = store.isTeacher();

  footerEl.innerHTML = `
    <div class="container footer-inner">
      <p>
        ${escapeHtml(store.config.churchName)} &bull; Curriculum: <strong>The Biggest Story</strong> (Crossway)
        ${
          isTeacher
            ? ` &bull; <button type="button" class="footer-link-btn" id="footer-scheduler-btn">Scheduler</button>
               &bull; <button type="button" class="footer-link-btn" id="footer-supplies-btn">Supply List</button>`
            : ""
        }
        &bull; <button type="button" class="footer-link-btn" id="signout-btn">${ICONS.lock} Lock / Sign Out</button>
      </p>
    </div>
  `;

  footerEl.querySelector("#footer-scheduler-btn")?.addEventListener("click", () => openSchedulerModal("timeline"));
  footerEl.querySelector("#footer-supplies-btn")?.addEventListener("click", () => navigate("/supplies"));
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

  renderHeader(route);
  renderFooter();

  const main = document.getElementById("app-main");
  if (!main) return;

  const isTeacher = store.isTeacher();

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

  // Default: Home
  if (isTeacher) renderTeacherHome(main);
  else renderParentHome(main);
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
