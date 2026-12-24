// ============================================================================
// SHARE SUITE: Teacher Prep Reminder, Parent Take-Home, WhatsApp Roster, .ICS
// ============================================================================

import { store } from "./store.js";
import {
  addDays,
  copyTextToClipboard,
  formatDate,
  formatShortDate,
  formatStoryBadge,
  formatStoryPrefix,
  getAgeLabels,
  showToast,
} from "./utils.js";

export function formatTeachersLine(teachers) {
  const labels = getAgeLabels(store.config);
  if (store.isSplitMode()) {
    return `${labels.younger}: ${teachers?.k2 || "TBA"} | ${labels.older}: ${teachers?.["36"] || "TBA"}`;
  }
  const combined = teachers?.k2 || teachers?.["36"] || "TBA";
  return `Teacher (${labels.all}): ${combined}`;
}

export function buildTeacherPrepText(lesson, scheduleItem) {
  const origin = window.location.origin;
  const link = `${origin}/lesson/${lesson.id}`;
  const lines = [
    `*${store.config.churchName}*`,
    scheduleItem?.date
      ? `📅 ${formatDate(scheduleItem.date, true)}`
      : null,
    `📖 *${formatStoryBadge(lesson.story)}: ${lesson.title}* (${lesson.passage})`,
    lesson.bigTruth || lesson.teach?.bigTruth?.text
      ? `💡 *Big Truth:* ${lesson.bigTruth || lesson.teach.bigTruth.text}`
      : null,
    lesson.memoryVerse || lesson.engage?.memoryVerse?.text
      ? `✨ *Memory Verse:* "${lesson.memoryVerse || lesson.engage.memoryVerse.text}" (${lesson.memoryVerseRef || lesson.engage.memoryVerse.reference})`
      : null,
    scheduleItem?.teachers ? `👩‍🏫 ${formatTeachersLine(scheduleItem.teachers)}` : null,
    scheduleItem?.note ? `📝 *Prep Note:* ${scheduleItem.note}` : null,
    `🔗 Full Lesson Plan & Printables: ${link}`,
  ].filter(Boolean);
  return lines.join("\n");
}

export function buildParentTakeHomeText(lesson, scheduleItem) {
  const bigTruth = lesson.bigTruth || lesson.teach?.bigTruth?.text || "";
  const mvText = lesson.memoryVerse || lesson.engage?.memoryVerse?.text || "";
  const mvRef = lesson.memoryVerseRef || lesson.engage?.memoryVerse?.reference || "";
  const questions = (lesson.engage?.discussion?.questions || []).slice(0, 3);
  const ytUrl = lesson.youtubeId ? `https://youtu.be/${lesson.youtubeId}` : "";

  const lines = [
    `*This Sunday at ${store.config.churchName}*`,
    scheduleItem?.date ? `📅 ${formatDate(scheduleItem.date, true)}` : null,
    `📖 *${lesson.title}* (${lesson.passage})`,
    lesson.bibleGatewayUrl ? `Read together: ${lesson.bibleGatewayUrl}` : null,
    "",
    bigTruth ? `*Big Truth:* ${bigTruth}` : null,
    mvText ? `*Memory Verse:* "${mvText}" (${mvRef})` : null,
    ytUrl ? `🎬 *Story Video:* ${ytUrl}` : null,
  ];

  if (questions.length) {
    lines.push("", "*Dinner-Table Questions:*");
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
  }

  return lines.filter((l) => l !== null).join("\n");
}

export function buildWhatsAppRosterText(items) {
  const lines = [`*${store.config.churchName} — Sunday School Roster*`, ""];
  for (const item of items) {
    if (item.kind === "blockout") {
      lines.push(`• ${formatShortDate(item.date)} — _${item.label}_`);
    } else if (item.lesson) {
      const tLine = formatTeachersLine(item.teachers);
      const notePart = item.note ? ` [Note: ${item.note}]` : "";
      lines.push(
        `• *${formatShortDate(item.date)}* — ${formatStoryPrefix(item.lesson.story)} ${item.lesson.title} (${item.lesson.passage}) — ${tLine}${notePart}`
      );
    }
  }
  return lines.join("\n");
}

function escapeIcsText(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function downloadIcsEvents(items, filename = "HopeCCC-Sunday-School.ics") {
  const teaching = (items || []).filter((i) => i.kind !== "blockout" && i.lesson);
  if (!teaching.length) {
    showToast("No teaching Sundays to export.");
    return;
  }
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HopeCCC//Sunday School Hub//EN",
    "CALSCALE:GREGORIAN",
  ];

  for (const item of teaching) {
    const dtStart = item.date.replace(/-/g, "");
    const dtEnd = addDays(item.date, 1).replace(/-/g, "");
    const summary = `${formatStoryPrefix(item.lesson.story)} ${item.lesson.title} (${item.lesson.passage})`;
    const descParts = [
      formatTeachersLine(item.teachers),
      item.lesson.bigTruth ? `Big Truth: ${item.lesson.bigTruth}` : "",
      item.note ? `Prep Note: ${item.note}` : "",
      `Lesson Plan: ${window.location.origin}/lesson/${item.lesson.id}`,
    ].filter(Boolean);

    lines.push(
      "BEGIN:VEVENT",
      `UID:ssh-${item.date}-${item.lesson.id}@hopeccc`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  showToast(`Exported ${teaching.length} Sunday${teaching.length === 1 ? "" : "s"} to calendar (.ics).`);
}

export function copyTeacherPrep(lesson, scheduleItem) {
  return copyTextToClipboard(
    buildTeacherPrepText(lesson, scheduleItem),
    "Teacher prep reminder copied!"
  );
}

export function copyParentBlurb(lesson, scheduleItem) {
  return copyTextToClipboard(
    buildParentTakeHomeText(lesson, scheduleItem),
    "Parent take-home summary copied!"
  );
}
