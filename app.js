(function () {
  let activeVol = "Vol 1: Pentateuch";
  let activeAge = "all";
  let activeView = "grid";
  let searchQuery = "";

  const churchEl = document.getElementById("church-name");
  const upNextEl = document.getElementById("up-next-section");
  const listEl = document.getElementById("lesson-list");
  const searchInput = document.getElementById("search-input");
  const modalBackdrop = document.getElementById("lesson-modal");
  const modalContent = document.getElementById("modal-content");
  const modalCloseBtn = document.getElementById("modal-close");

  if (CONFIG && CONFIG.churchName) {
    churchEl.textContent = CONFIG.churchName;
  }

  function formatDate(isoDate) {
    const d = new Date(isoDate + "T00:00:00");
    return d.toLocaleDateString("en-AU", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function getNextLesson() {
    const today = new Date().toISOString().slice(0, 10);
    return LESSONS.find((l) => l.date >= today) || LESSONS[0];
  }

  function filterFiles(files) {
    if (!files || !files.length) return [];
    if (activeAge === "all") return files;
    return files.filter((f) => f.age === "all" || f.age === activeAge);
  }

  function renderTeacherChips(teachers) {
    const chips = [];
    if (activeAge === "all" || activeAge === "k2") {
      chips.push(`<span class="teacher-chip"><strong>K–2:</strong> ${teachers.k2}</span>`);
    }
    if (activeAge === "all" || activeAge === "36") {
      chips.push(`<span class="teacher-chip"><strong>3–6:</strong> ${teachers["36"]}</span>`);
    }
    return chips.join("");
  }

  function getVideoUrl(lesson) {
    return lesson.youtubeId
      ? `https://www.youtube.com/watch?v=${lesson.youtubeId}`
      : `https://www.thebiggeststory.com/lesson/${lesson.story}/read/`;
  }

  function renderActionButtons(lesson) {
    const officialUrl = lesson.officialUrl || `https://www.thebiggeststory.com/lesson/${lesson.story}/`;
    const videoUrl = getVideoUrl(lesson);
    const localFiles = filterFiles(lesson.files);
    const fileButtons = localFiles
      .map(
        (f) =>
          `<a class="btn btn-accent" href="${f.path}" target="_blank" rel="noopener">${f.label}</a>`
      )
      .join("");

    return `
      <a class="btn btn-primary" href="${officialUrl}" target="_blank" rel="noopener">Open Lesson</a>
      <a class="btn" href="${videoUrl}" target="_blank" rel="noopener">&#9654; Watch Video</a>
      ${fileButtons}
    `;
  }

  function renderExtras(lesson) {
    if (!lesson.extras || !lesson.extras.length) return "";
    const btns = lesson.extras
      .map(
        (e) =>
          `<a class="btn" href="${e.path}" target="_blank" rel="noopener">${e.label}</a>`
      )
      .join("");
    return `
      <details class="extra-resources">
        <summary>Extra resources (${lesson.extras.length})</summary>
        <div class="actions" style="margin-top: 8px;">${btns}</div>
      </details>
    `;
  }

  function renderUpNext() {
    const next = getNextLesson();
    if (!next) return;
    upNextEl.innerHTML = `
      <div class="hero-body">
        <span class="hero-badge">Up Next &bull; ${formatDate(next.date)}</span>
        <h2 class="hero-title">Story ${next.story}: ${next.title}</h2>
        <p class="hero-meta">${next.passage} &bull; ${next.volume}</p>
        <div class="teachers" style="margin-bottom: 14px;">
          ${renderTeacherChips(next.teachers)}
        </div>
        <div class="actions">
          ${renderActionButtons(next)}
        </div>
      </div>
      ${
        next.youtubeId
          ? `<a class="hero-art" href="${getVideoUrl(next)}" target="_blank" rel="noopener" aria-label="Watch video for Story ${next.story}: ${next.title}">
               <img src="https://img.youtube.com/vi/${next.youtubeId}/hqdefault.jpg" alt="Story ${next.story}: ${next.title}" />
               <span class="play-badge">&#9654;</span>
             </a>`
          : ""
      }
    `;
  }

  function openLessonModal(storyNum) {
    const l = LESSONS.find((item) => String(item.story) === String(storyNum));
    if (!l) return;
    modalContent.innerHTML = `
      ${
        l.youtubeId
          ? `<a class="card-thumb" href="${getVideoUrl(l)}" target="_blank" rel="noopener" aria-label="Watch video for Story ${l.story}: ${l.title}">
               <img src="https://img.youtube.com/vi/${l.youtubeId}/hqdefault.jpg" alt="Story ${l.story}: ${l.title}" />
               <span class="play-badge">&#9654;</span>
             </a>`
          : ""
      }
      <div class="modal-body">
        <div class="lesson-top">
          <span class="story-pill">Story ${l.story}</span>
          <span>${l.volume} &bull; ${formatDate(l.date)}</span>
        </div>
        <h2 id="modal-title">${l.title}</h2>
        <p class="passage">${l.passage}</p>
        <div class="teachers">
          ${renderTeacherChips(l.teachers)}
        </div>
        <div class="actions">
          ${renderActionButtons(l)}
        </div>
        ${renderExtras(l)}
      </div>
    `;
    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLessonModal() {
    modalBackdrop.hidden = true;
    document.body.style.overflow = "";
  }

  function renderList() {
    const q = searchQuery.trim().toLowerCase();
    const nextLesson = getNextLesson();
    const filtered = LESSONS.filter((l) => {
      if (activeVol !== "all" && l.volume !== activeVol) return false;
      if (!q) return true;
      const haystack = [
        `story ${l.story}`,
        l.title,
        l.passage,
        l.volume,
        l.teachers.k2,
        l.teachers["36"],
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (!filtered.length) {
      listEl.classList.remove("compact-grid");
      listEl.innerHTML = `<div class="empty-state">${
        q
          ? `No stories match "${searchQuery}".`
          : `No stories added for ${activeVol} yet.`
      }</div>`;
      return;
    }

    if (activeView === "grid") {
      listEl.classList.add("compact-grid");
      listEl.innerHTML = filtered
        .map(
          (l) => `
          <button type="button" class="compact-card" data-story="${l.story}">
            <div class="compact-thumb">
              ${
                l.youtubeId
                  ? `<img src="https://img.youtube.com/vi/${l.youtubeId}/hqdefault.jpg" alt="Story ${l.story}: ${l.title}" loading="lazy" />`
                  : ""
              }
            </div>
            <div class="compact-body">
              <span class="compact-kicker">${l.story}. ${l.passage}</span>
              <span class="compact-title">${l.title}</span>
              <span class="compact-date">${formatDate(l.date)}</span>
              ${
                nextLesson && nextLesson.story === l.story
                  ? `<span class="current-pill">Current Lesson</span>`
                  : ""
              }
            </div>
          </button>
        `
        )
        .join("");

      listEl.querySelectorAll(".compact-card").forEach((card) => {
        card.addEventListener("click", () => openLessonModal(card.dataset.story));
      });
      return;
    }

    listEl.classList.remove("compact-grid");
    listEl.innerHTML = filtered
      .map(
        (l) => `
        <article class="lesson-card">
          ${
            l.youtubeId
              ? `<a class="card-thumb" href="${getVideoUrl(l)}" target="_blank" rel="noopener" aria-label="Watch video for Story ${l.story}: ${l.title}">
                   <img src="https://img.youtube.com/vi/${l.youtubeId}/hqdefault.jpg" alt="Story ${l.story}: ${l.title}" loading="lazy" />
                   <span class="play-badge">&#9654;</span>
                 </a>`
              : ""
          }
          <div class="lesson-body">
            <div class="lesson-top">
              <span class="story-pill">Story ${l.story}</span>
              <span>${l.volume} &bull; ${formatDate(l.date)}</span>
            </div>
            <h3>${l.title}</h3>
            <p class="passage">${l.passage}</p>
            <div class="teachers">
              ${renderTeacherChips(l.teachers)}
            </div>
            <div class="actions">
              ${renderActionButtons(l)}
            </div>
            ${renderExtras(l)}
          </div>
        </article>
      `
      )
      .join("");
  }

  function render() {
    renderUpNext();
    renderList();
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeVol = btn.dataset.vol;
      renderList();
    });
  });

  document.querySelectorAll(".toggle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".toggle-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeAge = btn.dataset.age;
      render();
    });
  });

  document.querySelectorAll(".view-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeView = btn.dataset.view;
      renderList();
    });
  });

  modalCloseBtn.addEventListener("click", closeLessonModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeLessonModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalBackdrop.hidden) closeLessonModal();
  });

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderList();
  });

  render();
})();
