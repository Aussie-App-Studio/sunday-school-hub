// ============================================================================
// INLINE VIDEO LIGHTBOX (1-click Watch from Schedule, Cards & Hero)
// Works identically for both Teacher & Parent with zero role leakage.
// ============================================================================

import { navigate } from "./router.js";
import { store } from "./store.js";
import { escapeHtml, formatStoryBadge, ICONS } from "./utils.js";

let escHandler = null;

export function openVideoModal(lesson) {
  const backdrop = document.getElementById("video-modal");
  const content = document.getElementById("video-modal-content");
  if (!backdrop || !content || !lesson || !lesson.youtubeId) return;

  const isTeacher = store.isTeacher();
  const openLabel = isTeacher ? "Open Full Lesson" : "Open Story";

  content.innerHTML = `
    <div class="video-modal-head">
      <div>
        <div class="video-modal-meta">
          <span class="story-num">${escapeHtml(formatStoryBadge(lesson.story))}</span>
          <a href="${escapeHtml(lesson.bibleGatewayUrl)}" target="_blank" rel="noopener noreferrer" class="passage-link">
            ${escapeHtml(lesson.passage)} ${ICONS.external}
          </a>
        </div>
        <h2 id="video-modal-title">${escapeHtml(lesson.title)}</h2>
      </div>
      <div class="video-modal-actions">
        <button type="button" class="btn btn-primary btn-sm" id="vm-open-lesson">${ICONS.book} ${openLabel}</button>
      </div>
    </div>
    <div class="video-embed-box">
      <iframe
        src="https://www.youtube.com/embed/${encodeURIComponent(lesson.youtubeId)}?autoplay=1&rel=0"
        title="${escapeHtml(lesson.title)}"
        allow="autoplay; fullscreen; picture-in-picture; web-share"
        allowfullscreen
      ></iframe>
    </div>
    ${
      lesson.bigTruth
        ? `<p class="video-modal-truth"><strong>Big Truth:</strong> ${escapeHtml(lesson.bigTruth)}</p>`
        : ""
    }
  `;

  backdrop.hidden = false;

  content.querySelector("#vm-open-lesson")?.addEventListener("click", () => {
    closeVideoModal();
    navigate(`/lesson/${lesson.id}`);
  });

  if (escHandler) window.removeEventListener("keydown", escHandler);
  escHandler = (e) => {
    if (e.key === "Escape") closeVideoModal();
  };
  window.addEventListener("keydown", escHandler);
}

export function closeVideoModal() {
  const backdrop = document.getElementById("video-modal");
  const content = document.getElementById("video-modal-content");
  if (backdrop) backdrop.hidden = true;
  if (content) content.innerHTML = ""; // stops YouTube playback cleanly
  if (escHandler) {
    window.removeEventListener("keydown", escHandler);
    escHandler = null;
  }
}
