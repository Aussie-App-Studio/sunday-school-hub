// ============================================================================
// TEACHER CHIPS & QUICK-ASSIGN TEACHER PICKER MODAL (Teacher Role Only)
// ============================================================================

import { store } from "./store.js";
import { escapeHtml, formatDate, getAgeLabels, getLocalIsoDate, ICONS } from "./utils.js";

export function renderTeacherChips(teachers, isoDate, storyTitle) {
  if (!store.isTeacher()) return "";
  const labels = getAgeLabels(store.config);
  const t = teachers || { k2: "TBA", "36": "TBA" };

  if (store.isSplitMode()) {
    const k2 = t.k2 || "TBA";
    const g36 = t["36"] || "TBA";
    return `
      <div class="teacher-chips">
        <button type="button" class="teacher-chip ${k2 === "TBA" ? "is-tba" : ""}"
          data-assign-date="${escapeHtml(isoDate)}" data-assign-group="k2" data-assign-title="${escapeHtml(storyTitle)}"
          title="Assign ${escapeHtml(labels.younger)} teacher">
          <span class="chip-grp">${escapeHtml(labels.younger)}:</span>
          <span class="chip-name">${escapeHtml(k2)}</span>
          ${ICONS.edit}
        </button>
        <button type="button" class="teacher-chip ${g36 === "TBA" ? "is-tba" : ""}"
          data-assign-date="${escapeHtml(isoDate)}" data-assign-group="36" data-assign-title="${escapeHtml(storyTitle)}"
          title="Assign ${escapeHtml(labels.older)} teacher">
          <span class="chip-grp">${escapeHtml(labels.older)}:</span>
          <span class="chip-name">${escapeHtml(g36)}</span>
          ${ICONS.edit}
        </button>
      </div>
    `;
  }

  const combined = t.k2 && t.k2 !== "TBA" ? t.k2 : t["36"] || "TBA";
  return `
    <div class="teacher-chips">
      <button type="button" class="teacher-chip ${combined === "TBA" ? "is-tba" : ""}"
        data-assign-date="${escapeHtml(isoDate)}" data-assign-group="both" data-assign-title="${escapeHtml(storyTitle)}"
        title="Assign teacher">
        <span class="chip-grp">Teacher:</span>
        <span class="chip-name">${escapeHtml(combined)}</span>
        ${ICONS.edit}
      </button>
    </div>
  `;
}

export function bindTeacherChipButtons(rootEl) {
  if (!store.isTeacher() || !rootEl) return;
  rootEl.querySelectorAll("[data-assign-date]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openTeacherPicker(
        btn.dataset.assignDate,
        btn.dataset.assignGroup,
        btn.dataset.assignTitle || ""
      );
    });
  });
}

export function openTeacherPicker(isoDate, groupKey, storyTitle) {
  if (!store.isTeacher()) return;
  const backdrop = document.getElementById("teacher-picker-modal");
  const content = document.getElementById("teacher-picker-content");
  if (!backdrop || !content) return;

  const labels = getAgeLabels(store.config);
  const groupLabel =
    groupKey === "k2" ? labels.younger : groupKey === "36" ? labels.older : labels.all;
  const known = store.getAllKnownTeachers();
  const counts = store.getTeacherCounts(getLocalIsoDate());
  const currentEntry = store.config.roster?.[isoDate] || {};
  const currentName =
    groupKey === "36" ? currentEntry["36"] || "TBA" : currentEntry.k2 || "TBA";

  content.innerHTML = `
    <h2 id="teacher-picker-title">Assign Teacher (${escapeHtml(groupLabel)})</h2>
    <p class="modal-sub">
      ${escapeHtml(formatDate(isoDate, true))}${storyTitle ? ` &bull; ${escapeHtml(storyTitle)}` : ""}
    </p>
    ${
      known.length
        ? `<div class="picker-chips">
            ${known
              .map((name) => {
                const cnt = counts.get(name) || 0;
                const active = name === currentName;
                return `<button type="button" class="picker-chip ${active ? "active" : ""}" data-pick-name="${escapeHtml(name)}">
                  <span>${escapeHtml(name)}</span>
                  <span class="picker-count">${cnt}</span>
                </button>`;
              })
              .join("")}
            <button type="button" class="picker-chip picker-chip-clear ${currentName === "TBA" ? "active" : ""}" data-pick-name="TBA">Clear (TBA)</button>
          </div>`
        : `<p class="muted-note">No teachers in your roster yet—type a name below to assign &amp; add them.</p>`
    }
    <form id="picker-custom-form" class="picker-custom-row">
      <input type="text" id="picker-custom-input" placeholder="Or type a new teacher name..." maxlength="60" />
      <button type="submit" class="btn btn-primary btn-sm">Assign</button>
    </form>
  `;

  backdrop.hidden = false;

  const assign = async (name) => {
    const clean = String(name || "").trim() || "TBA";
    await store.mutateConfig((cfg) => {
      if (!cfg.roster) cfg.roster = {};
      const existing = { k2: "TBA", "36": "TBA", ...(cfg.roster[isoDate] || {}) };
      if (groupKey === "both") {
        existing.k2 = clean;
        existing["36"] = clean;
      } else {
        existing[groupKey] = clean;
      }
      cfg.roster[isoDate] = existing;
      if (clean !== "TBA" && !(cfg.teachersList || []).includes(clean)) {
        cfg.teachersList = [...(cfg.teachersList || []), clean].sort((a, b) =>
          a.localeCompare(b)
        );
      }
    }, clean === "TBA" ? "Teacher cleared." : `Assigned ${clean}.`);
    backdrop.hidden = true;
  };

  content.querySelectorAll("[data-pick-name]").forEach((btn) => {
    btn.addEventListener("click", () => assign(btn.dataset.pickName));
  });

  const form = document.getElementById("picker-custom-form");
  const input = document.getElementById("picker-custom-input");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (input.value.trim()) assign(input.value.trim());
  });
}

export function closeTeacherPicker() {
  const backdrop = document.getElementById("teacher-picker-modal");
  if (backdrop) backdrop.hidden = true;
}
