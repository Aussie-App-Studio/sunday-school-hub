// ============================================================================
// TERM SUPPLY LIST GENERATOR (/supplies — Teacher & Coordinator Tool)
// ============================================================================

import { navigate } from "./router.js";
import { store } from "./store.js";
import {
  ageGroupLabel,
  copyTextToClipboard,
  escapeHtml,
  formatDate,
  formatShortDate,
  formatStoryPrefix,
  getAgeLabels,
  getLocalIsoDate,
  getNswTerm,
  ICONS,
  renderAgePills,
} from "./utils.js";

function splitSupplies(str) {
  if (!str) return [];
  const clean = str.trim();
  if (!clean || /^none\.?$/i.test(clean)) return [];
  return clean
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim().replace(/\.$/, ""))
    .filter((s) => s && !/^none$/i.test(s));
}

export async function renderSuppliesView(container) {
  if (!store.isTeacher()) {
    navigate("/", { replace: true });
    return;
  }

  container.innerHTML = `<div class="loading-state">Loading supply index for all 112 stories...</div>`;
  let suppliesData;
  try {
    suppliesData = await store.loadSuppliesIndex();
  } catch {
    container.innerHTML = `<div class="empty-state">Could not load supply data.</div>`;
    return;
  }

  const byId = new Map(suppliesData.map((s) => [Number(s.id), s]));
  const teachingTimeline = (store.schedule?.timeline || []).filter(
    (t) => t.kind !== "blockout" && t.lesson
  );

  const todayIso = getLocalIsoDate();
  const nextUpcoming = teachingTimeline.find((t) => t.date >= todayIso) || teachingTimeline[0];
  const defaultTermKey = nextUpcoming
    ? `${nextUpcoming.date.slice(0, 4)}-T${getNswTerm(nextUpcoming.date)}`
    : "next-8";

  // Build unique Term options
  const termKeys = [];
  const termSet = new Set();
  for (const t of teachingTimeline) {
    const k = `${t.date.slice(0, 4)}-T${getNswTerm(t.date)}`;
    if (!termSet.has(k)) {
      termSet.add(k);
      termKeys.push(k);
    }
  }

  const state = {
    range: defaultTermKey,
    onlyPicked: false,
    checkedItems: new Set(),
  };

  function paint() {
    const ageFilter = store.ageFilter;
    const labels = getAgeLabels(store.config);

    let items = [];
    if (state.range === "next-4") {
      items = teachingTimeline.filter((t) => t.date >= todayIso).slice(0, 4);
    } else if (state.range === "next-8") {
      items = teachingTimeline.filter((t) => t.date >= todayIso).slice(0, 8);
    } else if (state.range === "next-12") {
      items = teachingTimeline.filter((t) => t.date >= todayIso).slice(0, 12);
    } else {
      items = teachingTimeline.filter(
        (t) => `${t.date.slice(0, 4)}-T${getNswTerm(t.date)}` === state.range
      );
    }

    // Aggregate supplies across visible Sundays
    const supplyMap = new Map(); // normalized -> { label, weeks: [] }
    const weekRows = items.map((schedItem) => {
      const sup = byId.get(Number(schedItem.lesson.id));
      const pick = store.config.craftPicks?.[schedItem.date] || {};

      const filterList = (list, kind) => {
        const pickedName = pick[kind];
        let arr = list || [];
        if (ageFilter !== "all") arr = arr.filter((x) => x.ageGroup === ageFilter);
        if (state.onlyPicked) {
          return pickedName ? arr.filter((x) => x.title === pickedName) : [];
        }
        return arr;
      };

      const acts = filterList(sup?.activities, "activity");
      const crafts = filterList(sup?.crafts, "craft");

      const activeForShopping = (list, kind) => {
        const pickedName = pick[kind];
        if (pickedName) {
          const found = (list || []).find((x) => x.title === pickedName);
          if (found) return [found];
        }
        return filterList(list, kind);
      };

      const shopItems = [
        ...activeForShopping(sup?.activities, "activity"),
        ...activeForShopping(sup?.crafts, "craft"),
      ];

      for (const opt of shopItems) {
        for (const raw of splitSupplies(opt.supplies)) {
          const norm = raw.toLowerCase();
          if (!supplyMap.has(norm)) {
            supplyMap.set(norm, { label: raw, weeks: new Set() });
          }
          supplyMap.get(norm).weeks.add(formatShortDate(schedItem.date));
        }
      }

      return { schedItem, sup, pick, acts, crafts };
    });

    const sortedSupplies = [...supplyMap.values()].sort((a, b) =>
      a.label.localeCompare(b.label)
    );

    const rangeLabel = state.range.startsWith("next-")
      ? `Next ${state.range.slice(5)} Teaching Sundays`
      : `Term ${state.range.split("-T")[1]}, ${state.range.split("-T")[0]}`;

    container.innerHTML = `
      <div class="page-head">
        <div>
          <span class="phase-pill">Coordinator Tool</span>
          <h1>Term Supply List Generator</h1>
          <p class="page-sub">
            Review craft &amp; activity supplies week by week, pick which options HopeCCC plans to run, and print or copy your shopping checklist.
          </p>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-sm" id="sup-copy-btn">${ICONS.copy} Copy Checklist</button>
          <button type="button" class="btn btn-primary btn-sm" id="sup-print-btn">${ICONS.print} Print Supply List</button>
        </div>
      </div>

      <div class="supplies-toolbar">
        <label class="inline-field">
          <span>Period:</span>
          <select id="sup-range-select" class="compact-select">
            <option value="next-4" ${state.range === "next-4" ? "selected" : ""}>Next 4 Sundays</option>
            <option value="next-8" ${state.range === "next-8" ? "selected" : ""}>Next 8 Sundays</option>
            <option value="next-12" ${state.range === "next-12" ? "selected" : ""}>Next 12 Sundays</option>
            <optgroup label="NSW Terms">
              ${termKeys
                .map((k) => {
                  const [yr, t] = k.split("-T");
                  return `<option value="${k}" ${state.range === k ? "selected" : ""}>Term ${t}, ${yr}</option>`;
                })
                .join("")}
            </optgroup>
          </select>
        </label>
        <label class="inline-check">
          <input type="checkbox" id="sup-only-picked" ${state.onlyPicked ? "checked" : ""} />
          Show picked options only
        </label>
        ${renderAgePills(ageFilter, store.config)}
        <span class="muted-note">${items.length} Sunday${items.length === 1 ? "" : "s"}</span>
      </div>

      <div class="supplies-layout">
        <section class="supplies-checklist-card">
          <div class="checklist-head">
            <h2>Shopping Checklist (${sortedSupplies.length})</h2>
            <small>${escapeHtml(rangeLabel)}</small>
          </div>
          <p class="checklist-tip">
            Tip: Click any craft or activity on the right to <strong>Pick</strong> it for that Sunday—your shopping list automatically narrows to your picked options!
          </p>
          ${
            sortedSupplies.length
              ? `<ul class="shopping-list">
                  ${sortedSupplies
                    .map((s) => {
                      const key = s.label.toLowerCase();
                      const checked = state.checkedItems.has(key);
                      const dates = [...s.weeks].join(", ");
                      return `
                        <li class="${checked ? "is-checked" : ""}">
                          <label>
                            <input type="checkbox" data-check-supply="${escapeHtml(key)}" ${checked ? "checked" : ""} />
                            <span class="shop-item-text">
                              <strong>${escapeHtml(s.label)}</strong>
                              <small>${escapeHtml(dates)}</small>
                            </span>
                          </label>
                        </li>`;
                    })
                    .join("")}
                </ul>`
              : `<p class="muted-note">No supplies required for the current filter.</p>`
          }
        </section>

        <section class="supplies-weeks-col">
          ${weekRows
            .map(({ schedItem, sup, pick }) => {
              const allActs = (sup?.activities || []).filter(
                (a) => ageFilter === "all" || a.ageGroup === ageFilter
              );
              const allCrafts = (sup?.crafts || []).filter(
                (c) => ageFilter === "all" || c.ageGroup === ageFilter
              );
              return `
                <article class="supply-week-card">
                  <div class="supply-week-head">
                    <div>
                      <span class="supply-week-date">${escapeHtml(formatDate(schedItem.date, true))}</span>
                      <h3>
                        <a href="/lesson/${schedItem.lesson.id}" data-open-lesson="${schedItem.lesson.id}">
                          ${escapeHtml(formatStoryPrefix(schedItem.lesson.story))} ${escapeHtml(schedItem.lesson.title)}
                        </a>
                      </h3>
                    </div>
                    <button type="button" class="btn btn-xs" data-open-lesson="${schedItem.lesson.id}">Open Lesson</button>
                  </div>

                  <div class="supply-week-group">
                    <h4>Activities</h4>
                    <div class="supply-opt-list">
                      ${allActs
                        .map((a) => {
                          const isPicked = pick.activity === a.title;
                          return `
                            <div class="supply-opt-row ${isPicked ? "is-picked" : ""}">
                              <div class="supply-opt-info">
                                <span class="age-badge age-${a.ageGroup}">${escapeHtml(ageGroupLabel(a.ageGroup, store.config))}</span>
                                <strong>${escapeHtml(a.title)}</strong>
                                <span class="supply-opt-items">${escapeHtml(a.supplies)}</span>
                              </div>
                              <button type="button" class="btn btn-xs ${isPicked ? "btn-primary" : ""}"
                                data-sup-pick-date="${schedItem.date}" data-sup-pick-kind="activity" data-sup-pick-title="${escapeHtml(a.title)}">
                                ${isPicked ? `${ICONS.check} Picked` : "Pick"}
                              </button>
                            </div>`;
                        })
                        .join("")}
                    </div>
                  </div>

                  <div class="supply-week-group">
                    <h4>Crafts</h4>
                    <div class="supply-opt-list">
                      ${allCrafts
                        .map((c) => {
                          const isPicked = pick.craft === c.title;
                          return `
                            <div class="supply-opt-row ${isPicked ? "is-picked" : ""}">
                              <div class="supply-opt-info">
                                <span class="age-badge age-${c.ageGroup}">${escapeHtml(ageGroupLabel(c.ageGroup, store.config))}</span>
                                <strong>${escapeHtml(c.title)}</strong>
                                <span class="supply-opt-items">${escapeHtml(c.supplies)}</span>
                              </div>
                              <button type="button" class="btn btn-xs ${isPicked ? "btn-primary" : ""}"
                                data-sup-pick-date="${schedItem.date}" data-sup-pick-kind="craft" data-sup-pick-title="${escapeHtml(c.title)}">
                                ${isPicked ? `${ICONS.check} Picked` : "Pick"}
                              </button>
                            </div>`;
                        })
                        .join("")}
                    </div>
                  </div>
                </article>`;
            })
            .join("")}
        </section>
      </div>
    `;

    // Bind events
    container.querySelectorAll("[data-age-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        store.setAgeFilter(btn.dataset.ageFilter, { silent: true });
        paint();
      });
    });

    container.querySelector("#sup-range-select")?.addEventListener("change", (e) => {
      state.range = e.target.value;
      paint();
    });

    container.querySelector("#sup-only-picked")?.addEventListener("change", (e) => {
      state.onlyPicked = e.target.checked;
      paint();
    });

    container.querySelectorAll("[data-check-supply]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const k = cb.dataset.checkSupply;
        if (cb.checked) state.checkedItems.add(k);
        else state.checkedItems.delete(k);
        cb.closest("li")?.classList.toggle("is-checked", cb.checked);
      });
    });

    container.querySelectorAll("[data-sup-pick-date]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const iso = btn.dataset.supPickDate;
        const kind = btn.dataset.supPickKind;
        const title = btn.dataset.supPickTitle;
        const already = store.config.craftPicks?.[iso]?.[kind] === title;
        await store.mutateConfig((cfg) => {
          if (!cfg.craftPicks) cfg.craftPicks = {};
          const entry = { ...(cfg.craftPicks[iso] || {}) };
          if (already) delete entry[kind];
          else entry[kind] = title;
          if (!entry.activity && !entry.craft) delete cfg.craftPicks[iso];
          else cfg.craftPicks[iso] = entry;
        }, already ? "Cleared pick." : `Picked "${title}" for ${formatShortDate(iso)}.`);
        paint();
      });
    });

    container.querySelectorAll("[data-open-lesson]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(`/lesson/${el.dataset.openLesson}`);
      });
    });

    container.querySelector("#sup-copy-btn")?.addEventListener("click", () => {
      const lines = [
        `${store.config.churchName} — Supply List (${rangeLabel}, ${labels[ageFilter === "k2" ? "younger" : ageFilter === "36" ? "older" : "all"]})`,
        "",
        ...sortedSupplies.map((s) => `[ ] ${s.label} (${[...s.weeks].join(", ")})`),
      ];
      copyTextToClipboard(lines.join("\n"), "Supply checklist copied!");
    });

    container.querySelector("#sup-print-btn")?.addEventListener("click", () => {
      window.print();
    });
  }

  paint();
}
