// ============================================================================
// AUTO-CASCADING SUNDAY SCHOOL SCHEDULE ENGINE
// ============================================================================

import { addDays, getLocalIsoDate, snapToSunday } from "./utils.js";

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
