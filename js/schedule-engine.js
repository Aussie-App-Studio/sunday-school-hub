// ============================================================================
// AUTO-CASCADING SUNDAY SCHOOL SCHEDULE ENGINE
// ============================================================================

import { addDays, formatShortDate, getLocalIsoDate, getNswTerm, snapToSunday } from "./utils.js";

export function computeSchedule(cfg, lessonsIndex) {
  const byStory = new Map();
  const byId = new Map();
  for (const l of lessonsIndex) {
    byStory.set(String(l.story), l);
    byId.set(Number(l.id), l);
  }

  const startDate = snapToSunday(cfg.startDate || "2027-02-07");
  const startStory = Math.max(1, Math.min(104, Number(cfg.startStory) || 1));

  const blockoutMap = new Map();
  for (const b of cfg.blockouts || []) {
    if (b && b.date) blockoutMap.set(b.date, b);
  }

  const specialMap = new Map();
  for (const s of cfg.specials || []) {
    if (s && s.date && s.story) specialMap.set(s.date, s);
  }

  const roster = cfg.roster || {};
  const notes = cfg.notes || {};
  const craftPicks = cfg.craftPicks || {};

  const timeline = [];
  const lessonToDate = new Map();
  const dateToItem = new Map();

  let currentDate = startDate;
  let nextStoryNum = startStory;
  let guard = 0;

  while (nextStoryNum <= 104 && guard < 360) {
    guard++;
    const iso = currentDate;
    const blockout = blockoutMap.get(iso);
    const special = specialMap.get(iso);

    if (blockout) {
      const item = {
        date: iso,
        kind: "blockout",
        label: blockout.label || "No Sunday School",
        blockoutType: blockout.type || "custom",
      };
      timeline.push(item);
      dateToItem.set(iso, item);
    } else if (special) {
      const lesson = byStory.get(String(special.story)) || null;
      const teachers = roster[iso] || { k2: "TBA", "36": "TBA" };
      const item = {
        date: iso,
        kind: "special",
        story: special.story,
        lesson,
        pausesRegular: special.pausesRegular !== false,
        teachers: {
          k2: teachers.k2 || "TBA",
          "36": teachers["36"] || "TBA",
        },
        note: notes[iso] || "",
        craftPick: craftPicks[iso] || null,
      };
      timeline.push(item);
      dateToItem.set(iso, item);
      if (lesson && !lessonToDate.has(String(lesson.story))) {
        lessonToDate.set(String(lesson.story), iso);
      }
      if (special.pausesRegular === false) {
        nextStoryNum++;
      }
    } else {
      const lesson = byStory.get(String(nextStoryNum)) || null;
      const teachers = roster[iso] || { k2: "TBA", "36": "TBA" };
      const item = {
        date: iso,
        kind: "lesson",
        story: nextStoryNum,
        lesson,
        teachers: {
          k2: teachers.k2 || "TBA",
          "36": teachers["36"] || "TBA",
        },
        note: notes[iso] || "",
        craftPick: craftPicks[iso] || null,
      };
      timeline.push(item);
      dateToItem.set(iso, item);
      if (lesson) {
        lessonToDate.set(String(lesson.story), iso);
      }
      nextStoryNum++;
    }

    currentDate = addDays(currentDate, 7);
  }

  return {
    timeline,
    lessonToDate,
    dateToItem,
    byStory,
    byId,
  };
}

export function getLessonScheduleItem(lesson, schedule) {
  if (!lesson || !schedule) return null;
  const iso = schedule.lessonToDate.get(String(lesson.story));
  if (!iso) return null;
  return schedule.dateToItem.get(iso) || null;
}

export function getNextSundayContext(schedule) {
  const todayIso = getLocalIsoDate();
  const timeline = schedule.timeline || [];

  // Next upcoming Sunday of any kind
  const nextAny = timeline.find((t) => t.date >= todayIso) || null;
  // Next upcoming teaching Sunday (regular or special)
  const nextTeaching =
    timeline.find((t) => t.date >= todayIso && t.kind !== "blockout" && t.lesson) ||
    timeline.find((t) => t.kind !== "blockout" && t.lesson) ||
    null;

  const isBreakThisWeek = Boolean(nextAny && nextAny.kind === "blockout");

  // Also grab most recent past teaching Sunday (helpful for Sunday afternoon / families!)
  const pastTeaching = [...timeline]
    .reverse()
    .find((t) => t.date < todayIso && t.kind !== "blockout" && t.lesson) || null;

  return {
    todayIso,
    nextAny,
    nextTeaching,
    isBreakThisWeek,
    pastTeaching,
  };
}

function summarizeTermStories(teachingItems) {
  const nums = [];
  const specials = [];
  for (const item of teachingItems) {
    const s = item.lesson?.story ?? item.story;
    if (typeof s === "number") {
      nums.push(s);
    } else if (s) {
      specials.push(String(s));
    }
  }
  const parts = [];
  if (nums.length === 1) {
    parts.push(`Story ${nums[0]}`);
  } else if (nums.length > 1) {
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const contiguous = max - min + 1 === nums.length;
    if (contiguous || nums.length > 3) {
      parts.push(`Stories ${min}\u2013${max}`);
    } else {
      parts.push(`Stories ${nums.join(", ")}`);
    }
  }
  if (specials.length === 1) {
    parts.push(specials[0]);
  } else if (specials.length > 1) {
    parts.push(`${specials.length} specials`);
  }
  return parts.join(" + ");
}

export function groupTimelineByTerm(items, todayIso = getLocalIsoDate()) {
  const groups = [];
  const byKey = new Map();

  for (const item of items || []) {
    const year = item.date.slice(0, 4);
    const term = getNswTerm(item.date);
    const key = `${year}-T${term}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        year,
        term,
        label: `Term ${term}, ${year}`,
        items: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  for (const group of groups) {
    group.teachingItems = group.items.filter((i) => i.kind !== "blockout" && i.lesson);
    group.teachingCount = group.teachingItems.length;
    group.blockoutCount = group.items.length - group.teachingCount;
    group.firstDate = group.items[0]?.date || "";
    group.lastDate = group.items[group.items.length - 1]?.date || "";
    group.dateRange =
      group.firstDate && group.lastDate
        ? group.firstDate === group.lastDate
          ? formatShortDate(group.firstDate)
          : `${formatShortDate(group.firstDate)} \u2013 ${formatShortDate(group.lastDate)}`
        : "";
    group.storySummary = summarizeTermStories(group.teachingItems);
    group.isPast = Boolean(group.lastDate && group.lastDate < todayIso);
    group.hasUpcoming = group.items.some((i) => i.date >= todayIso);
    group.statusTag = group.isPast ? "past" : null;
  }

  const defaultExpandedKeys = new Set();
  if (groups.length) {
    const firstUpcomingIdx = groups.findIndex((g) => g.hasUpcoming);
    if (firstUpcomingIdx === -1) {
      defaultExpandedKeys.add(groups[groups.length - 1].key);
    } else {
      const current = groups[firstUpcomingIdx];
      current.statusTag = current.firstDate <= todayIso ? "current" : "next";
      defaultExpandedKeys.add(current.key);

      // Smart lookahead: if 3 or fewer upcoming teaching Sundays remain in the current/next term,
      // expand the following term too so the page is never nearly empty near end-of-term.
      const remainingTeaching = current.teachingItems.filter((i) => i.date >= todayIso).length;
      if (remainingTeaching <= 3 && firstUpcomingIdx + 1 < groups.length) {
        defaultExpandedKeys.add(groups[firstUpcomingIdx + 1].key);
      }
    }
  }

  return { groups, defaultExpandedKeys };
}
