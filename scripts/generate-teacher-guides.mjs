#!/usr/bin/env node
// ============================================================================
// Generate A4 Warm Botanical Editorial Teacher Guide PDFs for all 112 lessons
// Outputs to: .r2-media/teacher-guides/<slug>-teacher-guide.pdf
//
// Usage:
//   node scripts/generate-teacher-guides.mjs                    # All 112 lessons
//   node scripts/generate-teacher-guides.mjs --sample           # Stories 1, 12, 15, 59, 304
//   node scripts/generate-teacher-guides.mjs --ids 1,42,201     # Specific IDs
// ============================================================================

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const LESSONS_DIR = path.join(DATA_DIR, "lessons");
const OUT_DIR = path.join(ROOT, ".r2-media", "teacher-guides");

const CHURCH_NAME = "HopeCCC Sunday School";
const AGE_LABELS = { all: "K–G6", k2: "K–G2", 36: "G3–6" };

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Could not find Chrome or Edge binary. Set CHROME_PATH env var.");
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatStoryBadge(story) {
  return typeof story === "number" ? `Story ${story}` : String(story);
}

function cleanMeta(meta) {
  return String(meta || "")
    .replace(/\s*\{[^}]*\}\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ageLabel(code) {
  if (code === "all") return `All Ages (${AGE_LABELS.all})`;
  return AGE_LABELS[code] || AGE_LABELS.all;
}

function formatVolumeLabel(lesson) {
  const vol = String(lesson.volume || "").trim();
  if (vol.toLowerCase() === "special") {
    const s = String(lesson.story || "");
    if (/easter/i.test(s)) return "Easter Special";
    if (/christmas/i.test(s)) return "Christmas Special";
  }
  return vol;
}

function formatSupplies(raw) {
  const s = String(raw || "").trim();
  if (!s || s.toLowerCase() === "none") return "None required";
  return s;
}

function formatBeforeClass(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  // Drop purely redundant "Gather supplies." filler; keep only genuine advance prep
  const stripped = s.replace(/^gather supplies\.?\s*/i, "").trim();
  return stripped;
}

function formatPrintableLabel(label) {
  return String(label || "")
    .replace(/\bK[–-]2\b/gi, AGE_LABELS.k2)
    .replace(/\bG?3[–-]6\b/gi, AGE_LABELS[36])
    .trim();
}

function dedupeOptions(items) {
  const merged = [];
  const byKey = new Map();

  for (const item of items || []) {
    const normTitle = String(item.title || "").trim().toLowerCase().replace(/\s+/g, " ");
    const normInstr = String(item.instructionsText || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    const key = `${normTitle}|${normInstr}`;

    if (byKey.has(key)) {
      const existing = byKey.get(key);
      if (existing.ageGroup !== item.ageGroup) {
        existing.ageGroup = "all";
        existing.mergedAllAges = true;
      }
      if (!existing.previewImage && item.previewImage) existing.previewImage = item.previewImage;
      if (!existing.templatePdf && item.templatePdf) existing.templatePdf = item.templatePdf;
      if (!existing.beforeClass && item.beforeClass) existing.beforeClass = item.beforeClass;
    } else {
      const copy = { ...item, mergedAllAges: false };
      byKey.set(key, copy);
      merged.push(copy);
    }
  }

  return merged;
}

function dedupePrintables(files, extras) {
  const out = [];
  const seen = new Set();
  for (const raw of [...(files || []).map((f) => f.label), ...(extras || []).map((e) => e.label)]) {
    const label = formatPrintableLabel(raw);
    const key = label.toLowerCase().replace(/\s+/g, " ");
    if (label && !seen.has(key)) {
      seen.add(key);
      out.push(label);
    }
  }
  return out;
}

function renderOptionCards(rawItems, kindLabel) {
  const items = dedupeOptions(rawItems);
  if (!items.length) {
    return `<p class="muted-empty">No ${kindLabel.toLowerCase()} options listed for this lesson.</p>`;
  }
  const ageCounts = {};
  for (const it of items) {
    ageCounts[it.ageGroup] = (ageCounts[it.ageGroup] || 0) + 1;
  }
  const ageSeen = {};
  return items
    .map((item) => {
      const ageCls =
        item.ageGroup === "all" ? "age-all" : item.ageGroup === "k2" ? "age-k2" : "age-36";
      const hasThumb = Boolean(item.previewImage);
      const hasTemplate = Boolean(item.templatePdf);
      const beforeClass = formatBeforeClass(item.beforeClass);
      ageSeen[item.ageGroup] = (ageSeen[item.ageGroup] || 0) + 1;
      const showOptNum = item.ageGroup !== "all" && ageCounts[item.ageGroup] > 1;
      return `
        <article class="option-card">
          <div class="option-head">
            <div class="option-head-left">
              <span class="age-badge ${ageCls}">${escapeHtml(ageLabel(item.ageGroup))}</span>
              ${showOptNum ? `<span class="opt-num">Option ${ageSeen[item.ageGroup]}</span>` : ""}
              ${hasTemplate ? `<span class="template-badge">Template PDF in Hub</span>` : ""}
            </div>
          </div>
          <h4 class="option-title">${escapeHtml(item.title)}</h4>
          <div class="option-body ${hasThumb ? "has-thumb" : ""}">
            <div class="option-main">
              <div class="option-meta-row">
                <div class="meta-chip">
                  <span class="meta-chip-label">Supplies</span>
                  <span class="meta-chip-val">${escapeHtml(formatSupplies(item.supplies))}</span>
                </div>
                ${
                  beforeClass
                    ? `<div class="meta-chip">
                        <span class="meta-chip-label meta-prep">Before Class</span>
                        <span class="meta-chip-val">${escapeHtml(beforeClass)}</span>
                      </div>`
                    : ""
                }
              </div>
              <div class="option-prose">${item.instructionsHtml || ""}</div>
            </div>
            ${
              hasThumb
                ? `<div class="option-thumb-wrap">
                    <img class="option-thumb" src="${escapeHtml(item.previewImage)}" alt="${escapeHtml(item.title)}" />
                  </div>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("\n");
}

function renderLessonHtml(lesson) {
  const badge = formatStoryBadge(lesson.story);
  const volume = formatVolumeLabel(lesson);
  const cardArt = lesson.artwork?.card || lesson.artwork?.banner || "";
  const questions = lesson.engage?.discussion?.questions || [];
  const activities = lesson.engage?.activities?.items || [];
  const crafts = lesson.engage?.crafts?.items || [];
  const allPrintables = dedupePrintables(lesson.files, lesson.extras);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(badge)}: ${escapeHtml(lesson.title)} — Teacher Guide</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Montserrat:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm 14mm 14mm;
    }
    @page :first {
      margin-top: 10mm;
    }

    :root {
      --serif: "Lora", Georgia, "Times New Roman", serif;
      --sans: "Montserrat", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;

      --ink: #313838;
      --muted: #787356;
      --bg-light: #fbfaeb;
      --bg-alt: #f3f1dd;
      --border: #dad6b8;
      --border-light: #e8e5cd;
      --border-strong: #c9c4a3;

      /* Crossway 3-phase accents: Read = Plum, Teach = Forest Green, Engage = Teal */
      --read: #ac2d68;
      --read-soft: #fae3ee;
      --read-border: #e4bfd0;

      --teach: #4a8032;
      --teach-soft: #f6fce8;
      --teach-border: #c5dfb6;

      --engage: #048c95;
      --engage-soft: #effefd;
      --engage-border: #b3e1e4;

      --amber: #8d6812;
      --amber-soft: #fdf7e2;
      --amber-border: #e8cf7c;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: var(--ink);
      font-family: var(--sans);
      font-size: 8.95pt;
      line-height: 1.5;
    }

    a {
      color: var(--engage);
      text-decoration: none;
    }

    p {
      margin: 0 0 5.5pt;
      orphans: 3;
      widows: 3;
    }
    p:last-child {
      margin-bottom: 0;
    }

    .small-caps {
      font-variant-caps: small-caps;
      font-weight: 600;
      letter-spacing: 0.03em;
    }
    .Italic {
      font-style: italic;
    }

    /* ============ INK-FRIENDLY CROSSWAY PARCHMENT MASTHEAD ============ */
    .hero-card {
      background: var(--bg-light);
      border: 1px solid var(--border);
      border-top: 3.5pt solid var(--ink);
      border-radius: 8px;
      padding: 10pt 12pt;
      margin-bottom: 8pt;
      display: grid;
      grid-template-columns: ${cardArt ? "1fr 56mm" : "1fr"};
      gap: 11pt;
      align-items: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hero-eyebrow {
      font-size: 7pt;
      font-weight: 800;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 5pt;
    }
    .hero-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4.5pt;
      margin-bottom: 5pt;
    }
    .badge {
      display: inline-block;
      font-size: 7.2pt;
      font-weight: 700;
      padding: 1.8pt 6.5pt;
      border-radius: 999px;
      line-height: 1.25;
    }
    .badge-story {
      background: var(--ink);
      color: var(--bg-light);
    }
    .badge-vol {
      background: var(--bg-alt);
      color: var(--ink);
      border: 1px solid var(--border);
    }
    .badge-passage {
      background: var(--read-soft);
      color: var(--read);
      border: 1px solid var(--read-border);
    }
    .hero-title {
      margin: 0 0 6pt;
      font-family: var(--serif);
      font-size: 18pt;
      line-height: 1.15;
      font-weight: 700;
      color: var(--ink);
    }
    .hero-art-wrap {
      background: var(--bg-alt);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 3pt;
    }
    .hero-art {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: 4px;
    }

    /* ============ SUNDAY PREP STRIP ============ */
    .prep-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10pt;
      background: var(--bg-light);
      border: 1px solid var(--border-light);
      border-radius: 7px;
      padding: 5pt 10pt;
      margin-bottom: 8pt;
      font-size: 7.7pt;
      color: var(--muted);
    }
    .prep-flow {
      display: flex;
      align-items: center;
      gap: 6pt;
      font-weight: 600;
    }
    .flow-dot {
      display: inline-block;
      width: 5.5pt;
      height: 5.5pt;
      border-radius: 50%;
      margin-right: 3pt;
      vertical-align: 0.5pt;
    }
    .dot-read { background: var(--read); }
    .dot-teach { background: var(--teach); }
    .dot-engage { background: var(--engage); }
    .flow-sep { color: var(--border); }
    .prep-writein {
      display: flex;
      align-items: center;
      gap: 10pt;
      color: var(--muted);
      white-space: nowrap;
    }
    .writein-line {
      display: inline-block;
      width: 56pt;
      border-bottom: 1px solid var(--border-strong);
      height: 9pt;
      vertical-align: -1pt;
    }

    /* ============ BIG TRUTH & MEMORY VERSE GRID ============ */
    .truth-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8pt;
      margin-bottom: 10pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .callout-card {
      border-radius: 7px;
      padding: 8pt 10pt;
      border: 1px solid var(--border);
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .callout-truth {
      background: var(--teach-soft);
      border-color: var(--teach-border);
      border-top: 3pt solid var(--teach);
    }
    .callout-verse {
      background: var(--engage-soft);
      border-color: var(--engage-border);
      border-top: 3pt solid var(--engage);
    }
    .callout-kicker {
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.09em;
      margin-bottom: 4pt;
    }
    .callout-truth .callout-kicker { color: var(--teach); }
    .callout-verse .callout-kicker { color: var(--engage); }
    .callout-quote {
      margin: 0;
      font-family: var(--serif);
      font-size: 10.2pt;
      line-height: 1.4;
      font-weight: 600;
      color: var(--ink);
    }
    .callout-verse .callout-quote {
      font-style: italic;
      font-weight: 500;
    }
    .callout-ref {
      margin: 4pt 0 0;
      font-size: 8pt;
      font-weight: 700;
      color: var(--engage);
    }

    /* ============ PHASE HEADERS ============ */
    .phase-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8pt;
      padding: 5.5pt 9.5pt;
      border-radius: 7px;
      margin: 11pt 0 7.5pt;
      break-after: avoid;
      page-break-after: avoid;
    }
    .phase-banner.first-phase {
      margin-top: 2pt;
    }
    .phase-read {
      background: var(--read-soft);
      border: 1px solid var(--read-border);
      border-left: 4pt solid var(--read);
    }
    .phase-teach {
      background: var(--teach-soft);
      border: 1px solid var(--teach-border);
      border-left: 4pt solid var(--teach);
    }
    .phase-engage {
      background: var(--engage-soft);
      border: 1px solid var(--engage-border);
      border-left: 4pt solid var(--engage);
    }
    .phase-banner-left {
      display: flex;
      align-items: center;
      gap: 7pt;
    }
    .phase-num {
      width: 16pt;
      height: 16pt;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8.2pt;
      font-weight: 700;
      color: #ffffff;
      flex-shrink: 0;
    }
    .phase-read .phase-num { background: var(--read); }
    .phase-teach .phase-num { background: var(--teach); }
    .phase-engage .phase-num { background: var(--engage); }
    .phase-title {
      margin: 0;
      font-family: var(--serif);
      font-size: 12pt;
      font-weight: 700;
    }
    .phase-read .phase-title { color: var(--read); }
    .phase-teach .phase-title { color: var(--teach); }
    .phase-engage .phase-title { color: var(--engage); }
    .phase-sub {
      font-size: 7.5pt;
      font-weight: 600;
      color: var(--muted);
    }

    /* ============ CONTENT SUBSECTIONS ============ */
    .sub-block {
      margin-bottom: 9pt;
    }
    .sub-intro {
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }
    .sub-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8pt;
      border-bottom: 1px solid var(--border);
      padding-bottom: 2.5pt;
      margin-bottom: 4.5pt;
    }
    .sub-head h3 {
      margin: 0;
      font-family: var(--serif);
      font-size: 10.8pt;
      font-weight: 700;
      color: var(--ink);
    }
    .time-pill {
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 1.5pt 6.5pt;
      border-radius: 999px;
      background: var(--bg-alt);
      color: var(--muted);
      border: 1px solid var(--border);
      white-space: nowrap;
    }
    .sub-meta {
      margin: 0 0 7pt;
      font-size: 8pt;
      font-style: italic;
      color: var(--muted);
      line-height: 1.4;
    }
    .gospel-section {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .phase-start {
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: avoid;
      page-break-after: avoid;
    }

    /* ============ BIBLE REF BAR & STORYBOOK ============ */
    .bible-ref-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10pt;
      background: var(--bg-light);
      border: 1px solid var(--read-border);
      border-radius: 7px;
      padding: 6pt 9.5pt;
      margin-bottom: 8.5pt;
      break-inside: avoid;
    }
    .bible-ref-text {
      font-size: 8.5pt;
      color: var(--ink);
    }
    .bible-ref-text strong {
      color: var(--read);
    }
    .bible-ref-btn {
      font-size: 7.6pt;
      font-weight: 700;
      color: var(--read);
      background: #ffffff;
      border: 1px solid var(--read-border);
      border-radius: 5px;
      padding: 3pt 8pt;
      white-space: nowrap;
    }

    .storybook-wrap::after {
      content: "";
      display: table;
      clear: both;
    }
    .storybook-art-box {
      float: right;
      width: 44mm;
      margin: 2pt 0 7pt 12pt;
      background: var(--bg-light);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 3.5pt;
      break-inside: avoid;
    }
    .storybook-art-box img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 4px;
    }
    .storybook-art-cap {
      margin-top: 3pt;
      font-size: 7.1pt;
      color: var(--muted);
      text-align: center;
      line-height: 1.3;
    }
    .prose {
      font-size: 8.95pt;
      line-height: 1.5;
      color: var(--ink);
    }

    /* ============ TELL THE STORY STRIP ============ */
    .tell-strip {
      background: var(--bg-light);
      border: 1px solid var(--border-light);
      border-left: 3pt solid var(--teach);
      border-radius: 7px;
      padding: 6.5pt 9.5pt;
      margin-bottom: 9pt;
      break-inside: avoid;
    }
    .tell-strip-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 3pt;
    }
    .tell-strip-head strong {
      font-family: var(--serif);
      font-size: 10pt;
      color: var(--ink);
    }
    .tell-strip p {
      font-size: 8.4pt;
      color: var(--muted);
      margin: 0;
    }

    /* ============ GOSPEL CONNECTION BOX ============ */
    .gospel-box {
      background: var(--teach-soft);
      border: 1px solid var(--teach-border);
      border-left: 3.5pt solid var(--teach);
      border-radius: 7px;
      padding: 8.5pt 10.5pt;
      margin-top: 4pt;
    }

    /* ============ DISCUSSION QUESTIONS ============ */
    .discussion-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .disc-item {
      display: grid;
      grid-template-columns: 16.5pt 1fr;
      gap: 7pt;
      padding: 5.5pt 8pt;
      margin-bottom: 5pt;
      background: var(--bg-light);
      border: 1px solid var(--border-light);
      border-radius: 6px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .disc-num {
      width: 16pt;
      height: 16pt;
      border-radius: 50%;
      background: var(--engage);
      color: #ffffff;
      font-size: 7.6pt;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1pt;
    }
    .disc-q {
      font-size: 8.8pt;
      font-weight: 600;
      color: var(--ink);
      line-height: 1.42;
      margin-bottom: 2.5pt;
    }
    .disc-takeaway {
      font-size: 8.1pt;
      font-style: italic;
      color: var(--muted);
      line-height: 1.4;
    }
    .disc-takeaway strong {
      font-style: normal;
      color: var(--engage);
      font-weight: 700;
    }

    /* ============ ACTIVITY & CRAFT CARDS ============ */
    .option-card {
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 7pt 9pt;
      margin-bottom: 6pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .option-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 2.5pt;
    }
    .option-head-left {
      display: flex;
      align-items: center;
      gap: 5pt;
      flex-wrap: wrap;
    }
    .age-badge {
      font-size: 6.9pt;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding: 1.2pt 6.5pt;
      border-radius: 999px;
    }
    .age-all {
      background: var(--bg-alt);
      color: var(--ink);
      border: 1px solid var(--border);
    }
    .age-k2 {
      background: var(--teach-soft);
      color: var(--teach);
      border: 1px solid var(--teach-border);
    }
    .age-36 {
      background: var(--engage-soft);
      color: var(--engage);
      border: 1px solid var(--engage-border);
    }
    .opt-num {
      font-size: 7.2pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
    }
    .template-badge {
      font-size: 6.9pt;
      font-weight: 600;
      color: var(--amber);
      background: var(--amber-soft);
      border: 1px solid var(--amber-border);
      padding: 1pt 5.5pt;
      border-radius: 999px;
    }
    .option-title {
      margin: 0 0 4pt;
      font-family: var(--serif);
      font-size: 10pt;
      font-weight: 700;
      color: var(--ink);
    }
    .option-body.has-thumb {
      display: grid;
      grid-template-columns: 1fr 29mm;
      gap: 8pt;
      align-items: start;
    }
    .option-meta-row {
      display: flex;
      flex-direction: column;
      gap: 2.5pt;
      background: var(--bg-light);
      border: 1px solid var(--border-light);
      border-radius: 5px;
      padding: 4pt 7pt;
      margin-bottom: 4.5pt;
      font-size: 7.9pt;
      line-height: 1.36;
    }
    .meta-chip-label {
      font-weight: 700;
      color: var(--engage);
      text-transform: uppercase;
      font-size: 6.8pt;
      letter-spacing: 0.05em;
      margin-right: 4pt;
    }
    .meta-chip-label.meta-prep {
      color: var(--teach);
    }
    .meta-chip-val {
      color: var(--ink);
    }
    .option-prose {
      font-size: 8.5pt;
      line-height: 1.45;
      color: var(--ink);
    }
    .option-thumb-wrap {
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 2.5pt;
      background: var(--bg-light);
    }
    .option-thumb {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 4px;
    }

    /* ============ PRINTABLES CHECKLIST FOOTER CARD ============ */
    .printables-card {
      margin-top: 7pt;
      background: var(--bg-light);
      border: 1px solid var(--border);
      border-left: 3pt solid var(--engage);
      border-radius: 7px;
      padding: 6.5pt 9.5pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .printables-card-title {
      font-size: 7.3pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--engage);
      margin-bottom: 4pt;
    }
    .printables-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 4.5pt;
    }
    .printable-pill {
      font-size: 7.5pt;
      font-weight: 600;
      color: var(--ink);
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 5px;
      padding: 2pt 6.5pt;
    }

    /* ============ OPTIONAL TEACHER NOTES & PRAYER BOX ============ */
    .notes-card {
      margin-top: 8pt;
      background: var(--bg-light);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 7.5pt 10pt 9pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .notes-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4pt;
    }
    .notes-card-title {
      font-size: 7.2pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
    }
    .notes-line {
      height: 15.5pt;
      border-bottom: 0.75pt solid var(--border);
    }
    .notes-card.compact .notes-line:nth-child(n+5) {
      display: none;
    }

    .muted-empty {
      font-size: 8.5pt;
      color: var(--muted);
      font-style: italic;
    }
  </style>
</head>
<body>
  <!-- INK-FRIENDLY CROSSWAY PARCHMENT MASTHEAD -->
  <header class="hero-card">
    <div class="hero-main">
      <div class="hero-eyebrow">${escapeHtml(CHURCH_NAME)} &bull; The Biggest Story Teacher Guide</div>
      <div class="hero-badges">
        <span class="badge badge-story">${escapeHtml(badge)}</span>
        ${volume ? `<span class="badge badge-vol">${escapeHtml(volume)}</span>` : ""}
        <a class="badge badge-passage" href="${escapeHtml(lesson.bibleGatewayUrl)}">${escapeHtml(lesson.passage)} (ESV)</a>
      </div>
      <h1 class="hero-title">${escapeHtml(lesson.title)}</h1>
    </div>
    ${
      cardArt
        ? `<div class="hero-art-wrap">
            <img class="hero-art" src="${escapeHtml(cardArt)}" alt="${escapeHtml(lesson.title)}" />
          </div>`
        : ""
    }
  </header>

  <!-- AT-A-GLANCE FLOW + PRINT WRITE-IN -->
  <div class="prep-strip">
    <div class="prep-flow">
      <span><span class="flow-dot dot-read"></span>1. Read &amp; Pray</span>
      <span class="flow-sep">&rarr;</span>
      <span><span class="flow-dot dot-teach"></span>2. Teach (20–25m)</span>
      <span class="flow-sep">&rarr;</span>
      <span><span class="flow-dot dot-engage"></span>3. Engage (25–35m)</span>
    </div>
    <div class="prep-writein">
      <span>Date <span class="writein-line"></span></span>
      <span>Teacher <span class="writein-line"></span></span>
    </div>
  </div>

  <!-- BIG TRUTH + MEMORY VERSE -->
  <section class="truth-grid">
    <div class="callout-card callout-truth">
      <div class="callout-kicker">The Big Truth</div>
      <blockquote class="callout-quote">${escapeHtml(lesson.teach?.bigTruth?.text)}</blockquote>
    </div>
    <div class="callout-card callout-verse">
      <div class="callout-kicker">Memory Verse</div>
      <blockquote class="callout-quote">“${escapeHtml(lesson.engage?.memoryVerse?.text)}”</blockquote>
      <p class="callout-ref">${escapeHtml(lesson.engage?.memoryVerse?.reference)}</p>
    </div>
  </section>

  <!-- PHASE 1: READ & PREPARE -->
  <div class="phase-banner phase-read first-phase">
    <div class="phase-banner-left">
      <span class="phase-num">1</span>
      <h2 class="phase-title">Read &amp; Prepare</h2>
    </div>
    <span class="phase-sub">Before Sunday &bull; Prayer &amp; Storybook</span>
  </div>

  <div class="bible-ref-bar">
    <div class="bible-ref-text">
      <strong>Scripture Passage: ${escapeHtml(lesson.passage)} (ESV)</strong> &mdash; Read the passage and pray for the children in your class before Sunday.
    </div>
    <a class="bible-ref-btn" href="${escapeHtml(lesson.bibleGatewayUrl)}">Read on BibleGateway &nearr;</a>
  </div>

  <section class="sub-block">
    <div class="sub-intro">
      <div class="sub-head">
        <h3>The Biggest Story Bible Storybook</h3>
        <span class="time-pill">Prep Reading</span>
      </div>
      <p class="sub-meta">Familiarize yourself with Kevin DeYoung’s storybook chapter before class.</p>
    </div>
    <div class="storybook-wrap">
      <div class="prose">${lesson.read?.storybookHtml || ""}</div>
    </div>
  </section>

  <!-- PHASE 2: TEACH THE STORY -->
  <section class="sub-block">
    <div class="phase-start">
      <div class="phase-banner phase-teach">
        <div class="phase-banner-left">
          <span class="phase-num">2</span>
          <h2 class="phase-title">Teach the Story</h2>
        </div>
        <span class="phase-sub">Classroom Teaching &bull; ~20–25 min</span>
      </div>
      <div class="sub-head">
        <h3>The Big Picture</h3>
        <span class="time-pill">5 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.teach?.bigPicture?.meta))}</p>
    </div>
    <div class="prose">${lesson.teach?.bigPicture?.html || ""}</div>
  </section>

  <div class="tell-strip">
    <div class="tell-strip-head">
      <strong>Tell the Story</strong>
      <span class="time-pill">5–10 min</span>
    </div>
    <p>Share the story with your class by playing the animated <strong>Story Video</strong> in the Sunday School Hub, reading <strong>${escapeHtml(lesson.passage)}</strong> directly from the Bible, or reading <strong>The Biggest Story</strong> chapter above aloud.</p>
  </div>

  <section class="sub-block">
    <div class="sub-intro">
      <div class="sub-head">
        <h3>Teach the Story</h3>
        <span class="time-pill">10 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.teach?.teachTheStory?.meta))}</p>
    </div>
    <div class="prose">${lesson.teach?.teachTheStory?.html || ""}</div>
  </section>

  <section class="sub-block gospel-section">
    <div class="sub-intro">
      <div class="sub-head">
        <h3>Gospel Connection</h3>
        <span class="time-pill">5 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.teach?.gospelConnection?.meta))}</p>
    </div>
    <div class="gospel-box">
      <div class="prose">${lesson.teach?.gospelConnection?.html || ""}</div>
    </div>
  </section>

  <!-- PHASE 3: ENGAGE & APPLY -->
  <section class="sub-block">
    <div class="phase-start">
      <div class="phase-banner phase-engage">
        <div class="phase-banner-left">
          <span class="phase-num">3</span>
          <h2 class="phase-title">Engage &amp; Apply</h2>
        </div>
        <span class="phase-sub">Small Groups, Games &amp; Crafts &bull; ${escapeHtml(AGE_LABELS.all)}</span>
      </div>
      <div class="sub-head">
        <h3>Discussion Questions</h3>
        <span class="time-pill">10–15 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.engage?.discussion?.meta))}</p>
    </div>
    <ol class="discussion-list">
      ${questions
        .map(
          (q, idx) => `
          <li class="disc-item">
            <span class="disc-num">${idx + 1}</span>
            <div>
              <div class="disc-q">${escapeHtml(q.question)}</div>
              ${
                q.takeaway
                  ? `<div class="disc-takeaway"><strong>Takeaway:</strong> ${escapeHtml(q.takeaway)}</div>`
                  : ""
              }
            </div>
          </li>`
        )
        .join("\n")}
    </ol>
  </section>

  <section class="sub-block">
    <div class="sub-intro">
      <div class="sub-head">
        <h3>Activities &amp; Games</h3>
        <span class="time-pill">10–15 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.engage?.activities?.meta))}</p>
    </div>
    ${renderOptionCards(activities, "Activity")}
  </section>

  <section class="sub-block">
    <div class="sub-intro">
      <div class="sub-head">
        <h3>Crafts</h3>
        <span class="time-pill">10–15 min</span>
      </div>
      <p class="sub-meta">${escapeHtml(cleanMeta(lesson.engage?.crafts?.meta))}</p>
    </div>
    ${renderOptionCards(crafts, "Craft")}
  </section>

  ${
    allPrintables.length
      ? `<aside class="printables-card">
          <div class="printables-card-title">Included Printables in the Hub (Download via Lesson Pack)</div>
          <div class="printables-pills">
            ${allPrintables.map((lbl) => `<span class="printable-pill">${escapeHtml(lbl)}</span>`).join("")}
          </div>
        </aside>`
      : ""
  }

  <aside class="notes-card" id="teacher-notes-card">
    <div class="notes-card-head">
      <span class="notes-card-title">Teacher Notes &amp; Class Prayer Requests</span>
    </div>
    <div class="notes-line"></div>
    <div class="notes-line"></div>
    <div class="notes-line"></div>
    <div class="notes-line"></div>
    <div class="notes-line"></div>
  </aside>
</body>
</html>`;
}

function getPdfPageCount(buf) {
  const str = buf.toString("latin1");
  const matches = [...str.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)].map((m) =>
    Number(m[1])
  );
  return matches.length ? Math.max(...matches) : 0;
}

// ============================================================================
// Minimal Local Asset Server + Chrome CDP PDF Renderer (Zero npm dependencies)
// ============================================================================

function guessMime(filePath) {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".woff2")) return "font/woff2";
  if (lower.endsWith(".css")) return "text/css; charset=utf-8";
  return "application/octet-stream";
}

function startLocalServer(lessonsById) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname.startsWith("/render/")) {
        const id = Number(url.pathname.slice("/render/".length));
        const lesson = lessonsById.get(id);
        if (!lesson) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const html = renderLessonHtml(lesson);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (url.pathname.startsWith("/assets/")) {
        const rel = decodeURIComponent(url.pathname.slice(1));
        const full = path.resolve(ROOT, rel);
        if (full.startsWith(path.resolve(ROOT, "assets")) && fs.existsSync(full)) {
          res.writeHead(200, { "Content-Type": guessMime(full) });
          fs.createReadStream(full).pipe(res);
          return;
        }
      }

      res.writeHead(404);
      res.end("Not found");
    });

    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (evt) => {
      const msg = JSON.parse(String(evt.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.eventListeners.has(msg.method)) {
        for (const fn of this.eventListeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Timeout waiting for CDP event ${method}`));
      }, timeoutMs);
      const handler = (params) => {
        clearTimeout(timer);
        off();
        resolve(params);
      };
      const off = () => {
        const set = this.eventListeners.get(method);
        if (set) set.delete(handler);
      };
      if (!this.eventListeners.has(method)) this.eventListeners.set(method, new Set());
      this.eventListeners.get(method).add(handler);
    });
  }

  close() {
    try {
      this.ws?.close();
    } catch {}
  }
}

async function launchChrome(chromePath, userDataDir) {
  const port = 9222 + Math.floor(Math.random() * 800);
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--metrics-recording-only",
      "--mute-audio",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let targetWs = null;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) {
          targetWs = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!targetWs) {
    proc.kill();
    throw new Error("Chrome DevTools endpoint failed to start.");
  }
  return { proc, targetWs };
}

function buildFooterTemplate(lesson) {
  const badge = escapeHtml(formatStoryBadge(lesson.story));
  const title = escapeHtml(lesson.title);
  const passage = escapeHtml(lesson.passage);
  return `
    <div style="width:100%; padding:0 14mm; font-family:'Montserrat',-apple-system,Segoe UI,sans-serif; font-size:7.4pt; color:#787356; display:flex; align-items:center; justify-content:space-between; border-top:0.5pt solid #dad6b8; padding-top:4pt; margin-bottom:2pt;">
      <span><strong>${escapeHtml(CHURCH_NAME)}</strong> &bull; ${badge}: ${title} (${passage})</span>
      <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
    </div>
  `;
}

// ============================================================================
// Main CLI
// ============================================================================

const argv = process.argv.slice(2);
const isSample = argv.includes("--sample");
const idsIdx = argv.indexOf("--ids");
const explicitIds =
  idsIdx >= 0 && argv[idsIdx + 1]
    ? new Set(argv[idsIdx + 1].split(",").map((x) => Number(x.trim())).filter(Boolean))
    : null;

const index = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "lessons-index.json"), "utf8"));
let targets = index;
if (explicitIds) {
  targets = index.filter((m) => explicitIds.has(Number(m.id)));
} else if (isSample) {
  const sampleSet = new Set([1, 12, 15, 59, 304]);
  targets = index.filter((m) => sampleSet.has(Number(m.id)));
}

const lessonsById = new Map();
for (const m of targets) {
  const full = JSON.parse(fs.readFileSync(path.join(LESSONS_DIR, `${m.id}.json`), "utf8"));
  lessonsById.set(Number(m.id), full);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const chromePath = findChromeBinary();
const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "hopeccc-pdf-"));
const { server, baseUrl } = await startLocalServer(lessonsById);

console.log(`Generating ${targets.length} Teacher Guide PDF(s) via headless Chrome...`);
const t0 = Date.now();
let chromeProc = null;
let cdp = null;

try {
  const launched = await launchChrome(chromePath, tmpProfile);
  chromeProc = launched.proc;
  cdp = new CdpClient(launched.targetWs);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  let totalBytes = 0;
  const pageDist = {};
  let notesFull = 0;
  let notesCompact = 0;
  let notesSkipped = 0;

  for (let i = 0; i < targets.length; i++) {
    const meta = targets[i];
    const lesson = lessonsById.get(Number(meta.id));
    const slug = String(lesson.slug || `story-${String(lesson.id).padStart(3, "0")}`);
    const outFile = path.join(OUT_DIR, `${slug}-teacher-guide.pdf`);

    const loadDone = cdp.once("Page.loadEventFired", 20000);
    await cdp.send("Page.navigate", { url: `${baseUrl}/render/${lesson.id}` });
    await loadDone;

    // Wait for fonts + images, and re-encode images to crisp ~230 DPI JPEGs
    await cdp.send("Runtime.evaluate", {
      awaitPromise: true,
      expression: `(async () => {
        if (document.fonts && document.fonts.ready) {
          await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]);
        }
        const imgs = Array.from(document.images);
        await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));

        for (const img of imgs) {
          if (!img.naturalWidth || !img.naturalHeight) continue;
          const rect = img.getBoundingClientRect();
          const scale = 2.4;
          const targetW = Math.min(img.naturalWidth, Math.max(96, Math.round((rect.width || 300) * scale)));
          const targetH = Math.max(1, Math.round(targetW * (img.naturalHeight / img.naturalWidth)));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const jpegUrl = canvas.toDataURL("image/jpeg", 0.84);
          await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
            img.src = jpegUrl;
          });
        }
      })()`,
    });

    const printOpts = {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: `<div></div>`,
      footerTemplate: buildFooterTemplate(lesson),
    };

    // 1. Measure baseline page count WITHOUT Notes box
    await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const el = document.getElementById("teacher-notes-card");
        if (el) el.style.display = "none";
      })()`,
    });
    const basePdf = Buffer.from((await cdp.send("Page.printToPDF", printOpts)).data, "base64");
    const basePages = getPdfPageCount(basePdf);

    // 2. Try 5-line Notes box; keep ONLY if it does not add a page
    await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const el = document.getElementById("teacher-notes-card");
        if (el) { el.style.display = "block"; el.classList.remove("compact"); }
      })()`,
    });
    const fullNotesPdf = Buffer.from((await cdp.send("Page.printToPDF", printOpts)).data, "base64");
    let finalBuf = basePdf;
    let finalPages = basePages;

    if (getPdfPageCount(fullNotesPdf) === basePages) {
      finalBuf = fullNotesPdf;
      notesFull++;
    } else {
      // 3. Try 3-line compact Notes box; keep ONLY if it does not add a page
      await cdp.send("Runtime.evaluate", {
        expression: `(() => {
          const el = document.getElementById("teacher-notes-card");
          if (el) { el.style.display = "block"; el.classList.add("compact"); }
        })()`,
      });
      const compactPdf = Buffer.from((await cdp.send("Page.printToPDF", printOpts)).data, "base64");
      if (getPdfPageCount(compactPdf) === basePages) {
        finalBuf = compactPdf;
        notesCompact++;
      } else {
        notesSkipped++;
      }
    }

    fs.writeFileSync(outFile, finalBuf);
    totalBytes += finalBuf.length;
    pageDist[finalPages] = (pageDist[finalPages] || 0) + 1;

    if ((i + 1) % 10 === 0 || i + 1 === targets.length || targets.length <= 6) {
      const kb = (finalBuf.length / 1024).toFixed(0);
      console.log(`  [${i + 1}/${targets.length}] ${path.basename(outFile)} (${finalPages}p, ${kb} KB)`);
    }
  }

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(
    `Done! Generated ${targets.length} PDF(s) (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total) in ${secs}s.`
  );
  console.log("Page distribution:", pageDist);
  console.log(`Notes box: ${notesFull} full (5 lines), ${notesCompact} compact (3 lines), ${notesSkipped} omitted (page already full).`);
} finally {
  cdp?.close();
  if (chromeProc) {
    try {
      chromeProc.kill();
    } catch {}
  }
  server.close();
  try {
    fs.rmSync(tmpProfile, { recursive: true, force: true });
  } catch {}
}
