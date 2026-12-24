// ============================================================================
// IN-BROWSER PDF MERGING (Weekly Lesson Pack + Term PDF Pack via pdf-lib)
// ============================================================================

import { store } from "./store.js";
import {
  escapeHtml,
  formatAgeLabel,
  formatShortDate,
  formatStoryPrefix,
  getAgeLabels,
  ICONS,
  showToast,
} from "./utils.js";

let pdfLibPromise = null;

function loadPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (!pdfLibPromise) {
    pdfLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "/vendor/pdf-lib.min.js";
      s.async = true;
      s.onload = () =>
        window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDFLib failed to initialize"));
      s.onerror = () => reject(new Error("Could not load PDF library"));
      document.head.appendChild(s);
    });
  }
  return pdfLibPromise;
}

export function getLessonPackPaths(lesson, { ageFilter = "all", includeExtras = true } = {}) {
  const paths = [];
  const seen = new Set();
  const add = (p) => {
    if (p && !seen.has(p)) {
      seen.add(p);
      paths.push(p);
    }
  };
  for (const f of lesson.files || []) {
    if (ageFilter === "all" || !f.age || f.age === "all" || f.age === ageFilter) {
      add(f.path);
    }
  }
  if (includeExtras) {
    for (const ex of lesson.extras || []) {
      add(ex.path);
    }
  }
  return paths;
}

export async function mergeAndDownloadPdfs(paths, filename, onProgress) {
  if (!paths.length) {
    showToast("No printable PDFs found for this selection.");
    return false;
  }
  const PDFLib = await loadPdfLib();
  const merged = await PDFLib.PDFDocument.create();
  let added = 0;

  for (let i = 0; i < paths.length; i++) {
    if (onProgress) onProgress(i + 1, paths.length);
    try {
      const res = await fetch(paths[i]);
      if (!res.ok) continue;
      const bytes = await res.arrayBuffer();
      const src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
      added++;
    } catch (err) {
      console.warn("Skipped PDF:", paths[i], err);
    }
  }

  if (!added) {
    showToast("Could not fetch any PDFs (check R2 media upload).");
    return false;
  }

  const outBytes = await merged.save();
  const blob = new Blob([outBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  showToast(`Downloaded ${filename} (${added} PDF${added === 1 ? "" : "s"} merged).`);
  return true;
}

export async function downloadWeeklyLessonPack(lesson, btnEl) {
  const ageFilter = store.ageFilter;
  const paths = getLessonPackPaths(lesson, { ageFilter, includeExtras: true });
  const slug = String(lesson.slug || lesson.story).replace(/\s+/g, "-");
  const ageSuffix = ageFilter === "all" ? "all" : ageFilter;
  const filename = `${slug}-${ageSuffix}-pack.pdf`;

  const origHtml = btnEl ? btnEl.innerHTML : "";
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = "Building PDF...";
  }
  try {
    await mergeAndDownloadPdfs(paths, filename, (cur, total) => {
      if (btnEl) btnEl.textContent = `Merging ${cur}/${total}...`;
    });
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = origHtml;
    }
  }
}

export function openTermPackModal(visibleItems) {
  const backdrop = document.getElementById("term-pack-modal");
  const content = document.getElementById("term-pack-content");
  if (!backdrop || !content) return;

  const teachingItems = (visibleItems || []).filter((i) => i.kind !== "blockout" && i.lesson);
  if (!teachingItems.length) {
    showToast("No lessons visible in this schedule view.");
    return;
  }

  const labels = getAgeLabels(store.config);
  const firstDate = formatShortDate(teachingItems[0].date);
  const lastDate = formatShortDate(teachingItems[teachingItems.length - 1].date);

  content.innerHTML = `
    <h2 id="term-pack-title">Build Term PDF Pack</h2>
    <p class="modal-sub">
      Merge printables from <strong>${teachingItems.length} Sundays</strong> (${escapeHtml(firstDate)} – ${escapeHtml(lastDate)}) into a single ready-to-print PDF.
    </p>
    <div class="pack-options">
      <label class="pack-check"><input type="checkbox" id="tp-coloring" checked /> Coloring Pages (${escapeHtml(labels.younger)})</label>
      <label class="pack-check"><input type="checkbox" id="tp-activity" checked /> Activity Pages (${escapeHtml(labels.older)})</label>
      <label class="pack-check"><input type="checkbox" id="tp-crafts" /> Craft Templates (${escapeHtml(labels.all)})</label>
      <label class="pack-check"><input type="checkbox" id="tp-squares" /> Big Truth, Verse Squares &amp; Classroom Signs</label>
    </div>
    <div class="pack-preview-list">
      ${teachingItems
        .slice(0, 14)
        .map(
          (it) =>
            `<div class="pack-preview-row"><span>${escapeHtml(formatShortDate(it.date))}</span><strong>${escapeHtml(formatStoryPrefix(it.lesson.story))} ${escapeHtml(it.lesson.title)}</strong></div>`
        )
        .join("")}
      ${
        teachingItems.length > 14
          ? `<div class="pack-preview-more">…and ${teachingItems.length - 14} more Sundays</div>`
          : ""
      }
    </div>
    <div class="pack-actions">
      <button type="button" class="btn btn-primary" id="tp-build-btn">${ICONS.pdf} Build &amp; Download Merged PDF</button>
    </div>
  `;

  backdrop.hidden = false;

  const buildBtn = document.getElementById("tp-build-btn");
  buildBtn.addEventListener("click", async () => {
    const incColoring = document.getElementById("tp-coloring").checked;
    const incActivity = document.getElementById("tp-activity").checked;
    const incCrafts = document.getElementById("tp-crafts").checked;
    const incSquares = document.getElementById("tp-squares").checked;

    const paths = [];
    for (const item of teachingItems) {
      const lesson = item.lesson;
      for (const f of lesson.files || []) {
        const lower = f.label.toLowerCase();
        if (lower.includes("coloring") && incColoring) paths.push(f.path);
        else if (lower.includes("activity") && incActivity) paths.push(f.path);
        else if (lower.includes("craft") && incCrafts) paths.push(f.path);
      }
      if (incSquares) {
        for (const ex of lesson.extras || []) {
          if (/square|sign/i.test(ex.label)) paths.push(ex.path);
        }
      }
    }

    if (!paths.length) {
      showToast("Tick at least one printable type to include.");
      return;
    }

    buildBtn.disabled = true;
    try {
      const ok = await mergeAndDownloadPdfs(
        paths,
        `HopeCCC-Term-Pack-${teachingItems[0].date}.pdf`,
        (cur, total) => {
          buildBtn.textContent = `Merging PDF ${cur} of ${total}...`;
        }
      );
      if (ok) backdrop.hidden = true;
    } finally {
      buildBtn.disabled = false;
      buildBtn.innerHTML = `${ICONS.pdf} Build &amp; Download Merged PDF`;
    }
  });
}

export function closeTermPackModal() {
  const backdrop = document.getElementById("term-pack-modal");
  if (backdrop) backdrop.hidden = true;
}

export function renderAgeFilteredLabel(label) {
  return formatAgeLabel(label, store.config);
}
