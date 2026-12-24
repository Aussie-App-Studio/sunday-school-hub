// ============================================================================
// FULLSCREEN CLASSROOM PROJECTION / PRESENT MODE
// High-contrast slides for Story Video, The Big Truth, and Memory Verse
// ============================================================================

import { escapeHtml, formatStoryBadge } from "./utils.js";

let currentSlides = [];
let currentIdx = 0;
let keyHandler = null;

function renderSlide() {
  const overlay = document.getElementById("present-overlay");
  const stage = document.getElementById("present-stage");
  const pills = document.getElementById("present-pills");
  if (!overlay || !stage || !pills) return;

  const slide = currentSlides[currentIdx];
  if (!slide) return;

  pills.innerHTML = currentSlides
    .map(
      (s, i) =>
        `<button type="button" class="present-pill ${i === currentIdx ? "active" : ""}" data-slide-idx="${i}">${escapeHtml(s.label)}</button>`
    )
    .join("");

  pills.querySelectorAll("[data-slide-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentIdx = Number(btn.dataset.slideIdx);
      renderSlide();
    });
  });

  if (slide.kind === "video") {
    stage.innerHTML = `
      <div class="present-slide present-slide-video">
        <div class="present-eyebrow">${escapeHtml(slide.eyebrow)}</div>
        <h2 class="present-video-title">${escapeHtml(slide.title)}</h2>
        <div class="present-video-frame">
          <iframe
            src="https://www.youtube.com/embed/${encodeURIComponent(slide.youtubeId)}?autoplay=1&rel=0"
            title="${escapeHtml(slide.title)}"
            allow="autoplay; fullscreen; picture-in-picture; web-share"
            allowfullscreen
          ></iframe>
        </div>
      </div>
    `;
  } else if (slide.kind === "big-truth") {
    stage.innerHTML = `
      <div class="present-slide present-slide-truth">
        <div class="present-eyebrow">${escapeHtml(slide.eyebrow)}</div>
        <div class="present-kicker">The Big Truth</div>
        <blockquote class="present-quote">${escapeHtml(slide.text)}</blockquote>
      </div>
    `;
  } else if (slide.kind === "memory-verse") {
    stage.innerHTML = `
      <div class="present-slide present-slide-verse">
        <div class="present-eyebrow">${escapeHtml(slide.eyebrow)}</div>
        <div class="present-kicker">Memory Verse</div>
        <blockquote class="present-quote">“${escapeHtml(slide.text)}”</blockquote>
        <div class="present-ref">${escapeHtml(slide.reference)}</div>
      </div>
    `;
  }
}

export function openPresentMode(lesson, initialSlide = "big-truth") {
  const overlay = document.getElementById("present-overlay");
  if (!overlay || !lesson) return;

  const eyebrow = `${formatStoryBadge(lesson.story)} • ${lesson.passage} — ${lesson.title}`;
  const bigTruthText = lesson.bigTruth?.text || lesson.teach?.bigTruth?.text || lesson.bigTruth || "";
  const mvText = lesson.memoryVerse?.text || lesson.engage?.memoryVerse?.text || lesson.memoryVerse || "";
  const mvRef =
    lesson.memoryVerse?.reference ||
    lesson.engage?.memoryVerse?.reference ||
    lesson.memoryVerseRef ||
    "";

  currentSlides = [];
  if (bigTruthText) {
    currentSlides.push({ id: "big-truth", kind: "big-truth", label: "Big Truth", eyebrow, text: bigTruthText });
  }
  if (mvText) {
    currentSlides.push({
      id: "memory-verse",
      kind: "memory-verse",
      label: "Memory Verse",
      eyebrow,
      text: mvText,
      reference: mvRef,
    });
  }
  if (lesson.youtubeId) {
    currentSlides.push({
      id: "video",
      kind: "video",
      label: "Story Video",
      eyebrow,
      title: lesson.title,
      youtubeId: lesson.youtubeId,
    });
  }

  if (!currentSlides.length) return;
  const foundIdx = currentSlides.findIndex((s) => s.id === initialSlide);
  currentIdx = foundIdx >= 0 ? foundIdx : 0;

  overlay.hidden = false;
  document.body.classList.add("present-open");
  renderSlide();

  // Attempt native fullscreen if supported (non-blocking)
  if (overlay.requestFullscreen) {
    overlay.requestFullscreen().catch(() => {});
  }

  const prevBtn = document.getElementById("present-prev");
  const nextBtn = document.getElementById("present-next");
  const closeBtn = document.getElementById("present-close");

  if (prevBtn) {
    prevBtn.onclick = () => {
      currentIdx = (currentIdx - 1 + currentSlides.length) % currentSlides.length;
      renderSlide();
    };
  }
  if (nextBtn) {
    nextBtn.onclick = () => {
      currentIdx = (currentIdx + 1) % currentSlides.length;
      renderSlide();
    };
  }
  if (closeBtn) {
    closeBtn.onclick = closePresentMode;
  }

  keyHandler = (e) => {
    if (e.key === "Escape") closePresentMode();
    else if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      currentIdx = (currentIdx + 1) % currentSlides.length;
      renderSlide();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      currentIdx = (currentIdx - 1 + currentSlides.length) % currentSlides.length;
      renderSlide();
    }
  };
  window.addEventListener("keydown", keyHandler);
}

export function closePresentMode() {
  const overlay = document.getElementById("present-overlay");
  const stage = document.getElementById("present-stage");
  if (overlay) overlay.hidden = true;
  if (stage) stage.innerHTML = "";
  document.body.classList.remove("present-open");
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
  if (keyHandler) {
    window.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
}
