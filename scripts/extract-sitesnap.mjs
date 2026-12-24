#!/usr/bin/env node
// ============================================================================
// One-time / repeatable SiteSnap + Sunday School Hub Merger & Auditor
// Parses all 112 lessons from SiteSnap into clean JSON, copies .webp artwork
// into assets/artwork/, and builds the deduplicated .r2-media/ bundle.
// ============================================================================

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import * as cheerio from "cheerio";

const WORKSPACE = path.resolve(process.cwd());
const SITESNAP = "C:\\Users\\jesse\\Downloads\\SiteSnap-www.thebiggeststory.com";
const LEGACY_SCHEDULE_JS = path.join(WORKSPACE, "schedule.js");
const LEGACY_PRINTABLES = path.join(WORKSPACE, "printables");

const OUT_DATA = path.join(WORKSPACE, "data");
const OUT_LESSONS = path.join(OUT_DATA, "lessons");
const OUT_ARTWORK = path.join(WORKSPACE, "assets", "artwork");
const OUT_R2 = path.join(WORKSPACE, ".r2-media");
const OUT_R2_VIDEOS = path.join(OUT_R2, "videos");
const OUT_R2_AUDIO = path.join(OUT_R2, "audio");
const OUT_R2_PRINTABLES = path.join(OUT_R2, "printables");

for (const dir of [
  OUT_DATA,
  OUT_LESSONS,
  OUT_ARTWORK,
  OUT_R2,
  OUT_R2_VIDEOS,
  OUT_R2_AUDIO,
  OUT_R2_PRINTABLES,
]) {
  fs.mkdirSync(dir, { recursive: true });
}

// 1. Load legacy schedule.js safely in a VM sandbox
const scheduleCode = fs.readFileSync(LEGACY_SCHEDULE_JS, "utf8");
const sandbox = {};
vm.runInNewContext(scheduleCode + "\nthis.LESSONS = LESSONS;", sandbox);
const legacyLessons = sandbox.LESSONS;
const legacyByStoryKey = new Map();
for (const l of legacyLessons) {
  legacyByStoryKey.set(String(l.story), l);
}

// 2. Helper functions
function siteSnapIdToStoryKey(numId) {
  if (numId >= 1 && numId <= 104) return numId;
  if (numId >= 201 && numId <= 204) return `Easter ${numId - 200}`;
  if (numId >= 301 && numId <= 304) return `Christmas ${numId - 300}`;
  throw new Error(`Unexpected lesson ID: ${numId}`);
}

function storyKeyToSlug(numId) {
  if (numId >= 1 && numId <= 104) return `story-${String(numId).padStart(3, "0")}`;
  if (numId >= 201 && numId <= 204) return `easter-${numId - 200}`;
  if (numId >= 301 && numId <= 304) return `christmas-${numId - 300}`;
  return `story-${numId}`;
}

function normalizeSpace(str) {
  return String(str || "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildBibleGatewayUrl(passage) {
  const clean = normalizeSpace(passage).replace(/\u2013|\u2014/g, "-");
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(clean)}&version=ESV`;
}

function copyFileIfNeeded(src, dest) {
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.existsSync(dest)) {
    const s1 = fs.statSync(src);
    const s2 = fs.statSync(dest);
    if (s1.size === s2.size) return true;
  }
  fs.copyFileSync(src, dest);
  return true;
}

function resolveSiteSnapRel(pageFile, relHref) {
  if (!relHref || /^https?:\/\//i.test(relHref)) return null;
  const cleaned = relHref.split("#")[0].split("?")[0];
  const full = path.resolve(path.dirname(pageFile), decodeURIComponent(cleaned));
  return fs.existsSync(full) ? full : null;
}

const copiedArtwork = new Set();
function stageArtwork(pageFile, relSrc) {
  const full = resolveSiteSnapRel(pageFile, relSrc);
  if (!full) return null;
  const base = path.basename(full);
  const dest = path.join(OUT_ARTWORK, base);
  copyFileIfNeeded(full, dest);
  copiedArtwork.add(base);
  return `/assets/artwork/${base}`;
}

const copiedAudio = new Set();
function stageAudio(pageFile, relSrc) {
  const full = resolveSiteSnapRel(pageFile, relSrc);
  if (!full) return null;
  const base = path.basename(full);
  const dest = path.join(OUT_R2_AUDIO, base);
  copyFileIfNeeded(full, dest);
  copiedAudio.add(base);
  return `/media/audio/${base}`;
}

const copiedVideos = new Set();
function stageVideo(pageFile, relSrc, slug) {
  const full = resolveSiteSnapRel(pageFile, relSrc);
  if (!full) return null;
  const filename = `${slug}.mp4`;
  const dest = path.join(OUT_R2_VIDEOS, filename);
  copyFileIfNeeded(full, dest);
  copiedVideos.add(filename);
  return `/media/videos/${filename}`;
}

const copiedTemplates = new Set();
function stageTemplatePdf(pageFile, relHref, slug) {
  const full = resolveSiteSnapRel(pageFile, relHref);
  if (!full) return null;
  const base = path.basename(full);
  const relPath = `templates/${slug}/${base}`;
  const dest = path.join(OUT_R2_PRINTABLES, relPath);
  copyFileIfNeeded(full, dest);
  copiedTemplates.add(relPath);
  return `/media/printables/${relPath}`;
}

function cleanRichHtml($, container) {
  if (!container || !container.length) return "";
  const clone = container.clone();
  // Remove empty ESV anchor markers and scripts/styles
  clone.find("script, style, a.va").remove();
  // Clean footnote anchor links so they stay local and safe
  clone.find("a.fn").each((_, el) => {
    const $el = $(el);
    $el.removeAttr("title");
  });
  clone.find("a[href]").each((_, el) => {
    const $el = $(el);
    const href = $el.attr("href") || "";
    if (/^https?:\/\//i.test(href)) {
      $el.attr("target", "_blank").attr("rel", "noopener noreferrer");
    }
  });
  return clone.html().trim();
}

function parseOptionCards($, pageFile, slug) {
  const items = [];
  let currentAge = "k2";
  const containers = $("article .activities > div");
  containers.each((_, el) => {
    const $div = $(el);
    const tagText = normalizeSpace($div.find("small.tag").first().text());
    if (tagText) {
      if (/3rd|3-5|3–5|3-6|3–6/i.test(tagText)) {
        currentAge = "36";
      } else {
        currentAge = "k2";
      }
    }
    const rawHeading = normalizeSpace($div.find("h3").first().text());
    if (!rawHeading) return;
    const optMatch = rawHeading.match(/^Option\s+(\d+)\s*:\s*(.*)$/i);
    const optionNum = optMatch ? Number(optMatch[1]) : items.length + 1;
    const title = optMatch ? optMatch[2].trim() : rawHeading;

    const supplies = normalizeSpace($div.find(".supply-list").text());
    const beforeClass = normalizeSpace($div.find(".before-class").text());
    const instructionsHtml = cleanRichHtml($, $div.find(".instructions"));
    const instructionsText = normalizeSpace($div.find(".instructions").text());

    let previewImage = null;
    let templatePdf = null;
    const $printable = $div.find(".printable").first();
    if ($printable.length) {
      const imgSrc = $printable.find("img").first().attr("src");
      if (imgSrc) previewImage = stageArtwork(pageFile, imgSrc);
      const pdfHref = $printable.find("a.download").first().attr("href");
      if (pdfHref && /\.pdf$/i.test(pdfHref)) {
        templatePdf = stageTemplatePdf(pageFile, pdfHref, slug);
      }
    }

    items.push({
      ageGroup: currentAge,
      optionNum,
      title,
      supplies: supplies || "None",
      beforeClass: beforeClass || "",
      instructionsHtml,
      instructionsText,
      previewImage,
      templatePdf,
    });
  });
  return items;
}

// 3. Copy all legacy printables into .r2-media/printables/
let legacyPdfCount = 0;
function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      copyFileIfNeeded(s, d);
      if (entry.name.toLowerCase().endsWith(".pdf")) legacyPdfCount++;
    }
  }
}
console.log("Copying legacy printables into .r2-media/printables/ ...");
copyDirRecursive(LEGACY_PRINTABLES, OUT_R2_PRINTABLES);

// 4. Also extract Easter & Christmas printables ZIPs from SiteSnap to check for extra Squares / Signs / Templates
const specialExtraFiles = new Map(); // slug -> { files: [], extras: [] }
const mediaExternalDir = path.join(SITESNAP, "_external", "media.thebiggeststory.com");
for (const kind of ["easter", "christmas"]) {
  for (let i = 1; i <= 4; i++) {
    const slug = `${kind}-${i}`;
    const zipPath = path.join(mediaExternalDir, `printables-${slug}.zip`);
    const outDir = path.join(OUT_R2_PRINTABLES, "special", slug, "extracted");
    if (fs.existsSync(zipPath)) {
      fs.mkdirSync(outDir, { recursive: true });
      try {
        execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-Command",
            `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${outDir.replace(/'/g, "''")}' -Force`,
          ],
          { stdio: "pipe" }
        );
      } catch (err) {
        console.warn(`Warning: Could not extract ${zipPath}: ${err.message}`);
      }
      // Walk extracted PDFs
      const foundExtras = [];
      const foundTemplates = [];
      const walk = (dir) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) walk(p);
          else if (e.name.toLowerCase().endsWith(".pdf")) {
            const rel = path.relative(OUT_R2_PRINTABLES, p).replace(/\\/g, "/");
            const url = `/media/printables/${rel}`;
            const lower = e.name.toLowerCase();
            if (lower.includes("big_truth") || lower.includes("big truth")) {
              foundExtras.push({ label: "Big Truth Square", path: url });
            } else if (lower.includes("verse_square") || lower.includes("verse square")) {
              foundExtras.push({ label: "Verse Square", path: url });
            } else if (lower.includes("classroom_sign") || lower.includes("classroom sign")) {
              foundExtras.push({ label: "Classroom Sign", path: url });
            } else if (!lower.includes("coloring") && !lower.includes("activity_page") && !lower.includes("activity page")) {
              foundTemplates.push({ label: e.name.replace(/\.pdf$/i, "").replace(/_/g, " "), path: url });
            }
          }
        }
      };
      walk(outDir);
      specialExtraFiles.set(slug, { extras: foundExtras, templates: foundTemplates });
    }
  }
}

// 5. Parse all 112 lessons
const lessonDirs = fs
  .readdirSync(path.join(SITESNAP, "lesson"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^\d+$/.test(d.name))
  .map((d) => Number(d.name))
  .sort((a, b) => a - b);

console.log(`Found ${lessonDirs.length} SiteSnap lessons. Extracting...`);

const indexEntries = [];
const suppliesIndex = [];
const auditWarnings = [];
const parentSafePdfPaths = [];

for (const numId of lessonDirs) {
  const storyKey = siteSnapIdToStoryKey(numId);
  const slug = storyKeyToSlug(numId);
  const legacy = legacyByStoryKey.get(String(storyKey));
  if (!legacy) {
    auditWarnings.push(`No legacy schedule.js entry for story ${storyKey} (SiteSnap ${numId})`);
  }

  const baseDir = path.join(SITESNAP, "lesson", String(numId));
  const readPage = (sub) => {
    const file = sub ? path.join(baseDir, sub, "index.html") : path.join(baseDir, "index.html");
    const html = fs.readFileSync(file, "utf8");
    return { file, $: cheerio.load(html) };
  };

  // Home
  const home = readPage("");
  const title = normalizeSpace(home.$("h1.title").first().text()) || legacy?.title || "";
  const metaFull = normalizeSpace(home.$(".graphic-overlay .meta").first().text());
  const passage = metaFull.includes("•")
    ? normalizeSpace(metaFull.split("•").slice(1).join("•"))
    : legacy?.passage || "";
  const iframeSrc = home.$(".inline-video iframe").first().attr("src") || "";
  const ytMatch = iframeSrc.match(/youtube\.com\/embed\/([A-Za-z0-9_-]+)/);
  const youtubeId = ytMatch ? ytMatch[1] : legacy?.youtubeId || "";

  const videoSrcRel = home.$("video.banner-graphic source").first().attr("src");
  const videoLoop = stageVideo(home.file, videoSrcRel, slug);

  // Read (Bible Text)
  const readSec = readPage("read");
  const bannerRel = readSec.$(".lesson-banner img").first().attr("src");
  const bannerImage = stageArtwork(readSec.file, bannerRel);
  const esvHtml = cleanRichHtml(readSec.$, readSec.$("article .esv-text").first());
  const bibleAudioRel = readSec.$("article audio source").first().attr("src");
  const bibleAudio = stageAudio(readSec.file, bibleAudioRel);

  // TBS (Storybook)
  const tbsSec = readPage("tbs");
  const cardImgRel = tbsSec.$("article > img.full-width").first().attr("src");
  const cardImage = stageArtwork(tbsSec.file, cardImgRel);
  const storybookHtml = cleanRichHtml(tbsSec.$, tbsSec.$("article > div.serif").first());
  const storybookAudioRel = tbsSec.$("article audio source").first().attr("src");
  const storybookAudio = stageAudio(tbsSec.file, storybookAudioRel);

  // Teach (Big Picture)
  const teachSec = readPage("teach");
  const bigPicture = {
    meta: normalizeSpace(teachSec.$("article > p.meta").first().text()),
    html: cleanRichHtml(teachSec.$, teachSec.$("article > div.serif").first()),
  };

  // Teach the Story
  const ttsSec = readPage("teach-the-story");
  const teachTheStory = {
    meta: normalizeSpace(ttsSec.$("article > p.meta").first().text()),
    html: cleanRichHtml(ttsSec.$, ttsSec.$("article > div.serif").first()),
  };

  // Big Truth
  const btSec = readPage("big-truth");
  const bigTruth = {
    meta: normalizeSpace(btSec.$("article > p.meta").first().text()),
    text: normalizeSpace(btSec.$("article blockquote").first().text()),
  };

  // Gospel Connection
  const gcSec = readPage("gospel-connection");
  const gospelConnection = {
    meta: normalizeSpace(gcSec.$("article > p.meta").first().text()),
    html: cleanRichHtml(gcSec.$, gcSec.$("article > div.serif").first()),
  };

  // Engage (Discussion Questions)
  const engSec = readPage("engage");
  const discussionQuestions = [];
  engSec.$("article ol.discussion > li").each((_, li) => {
    const $li = engSec.$(li);
    const q = normalizeSpace($li.children("div").first().text());
    const takeaway = normalizeSpace($li.find("details > div").first().text());
    if (q) {
      discussionQuestions.push({ question: q, takeaway });
    }
  });
  const discussion = {
    meta: normalizeSpace(engSec.$("article > p.meta").first().text()),
    questions: discussionQuestions,
  };

  // Memory Verse
  const mvSec = readPage("memory-verse");
  const memoryVerse = {
    meta: normalizeSpace(mvSec.$("article > p.meta").first().text()),
    text: normalizeSpace(mvSec.$("article figure blockquote").first().text()),
    reference: normalizeSpace(mvSec.$("article figure figcaption").first().text()),
  };

  // Activities
  const actSec = readPage("activities");
  const printablesImgRel = actSec.$("article > .printable img").first().attr("src");
  const printablesPreview = stageArtwork(actSec.file, printablesImgRel);
  const activities = {
    meta: normalizeSpace(actSec.$("article > p.meta").first().text()),
    items: parseOptionCards(actSec.$, actSec.file, slug),
  };

  // Crafts
  const crSec = readPage("crafts");
  const crafts = {
    meta: normalizeSpace(crSec.$("article > p.meta").first().text()),
    items: parseOptionCards(crSec.$, crSec.file, slug),
  };

  // Map files & extras from legacy schedule.js to /media/printables/...
  const files = (legacy?.files || []).map((f) => {
    const normalized = f.path.replace(/^printables\//, "");
    const mediaPath = `/media/printables/${normalized}`;
    const diskPath = path.join(OUT_R2_PRINTABLES, normalized);
    if (!fs.existsSync(diskPath)) {
      auditWarnings.push(`Missing PDF on disk for story ${storyKey}: ${diskPath}`);
    }
    return {
      label: f.label,
      path: mediaPath,
      age: f.age || "all",
    };
  });

  const extras = (legacy?.extras || []).map((f) => {
    const normalized = f.path.replace(/^printables\//, "");
    const mediaPath = `/media/printables/${normalized}`;
    const diskPath = path.join(OUT_R2_PRINTABLES, normalized);
    if (!fs.existsSync(diskPath)) {
      auditWarnings.push(`Missing extra PDF on disk for story ${storyKey}: ${diskPath}`);
    }
    return {
      label: f.label,
      path: mediaPath,
    };
  });

  // Merge any special (Easter/Christmas) extras extracted from ZIPs
  if (specialExtraFiles.has(slug)) {
    const sp = specialExtraFiles.get(slug);
    for (const ex of sp.extras) {
      if (!extras.some((e) => e.label === ex.label)) {
        extras.push(ex);
      }
    }
  }

  // Also ensure any craft/activity template PDFs from SiteSnap not already listed in `files` are added!
  const existingBasenames = new Set(
    [...files, ...extras].map((f) => path.basename(f.path).toLowerCase())
  );
  for (const cr of crafts.items) {
    if (cr.templatePdf) {
      // Check if an existing file already matches this craft title/template
      const base = path.basename(cr.templatePdf).toLowerCase();
      const titleSlug = cr.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const alreadyHas = [...existingBasenames].some(
        (b) => b === base || (titleSlug.length > 5 && b.replace(/[^a-z0-9]+/g, "").includes(titleSlug))
      );
      if (!alreadyHas) {
        files.push({
          label: `${cr.ageGroup === "k2" ? "K–2" : "3–6"} Craft: ${cr.title}`,
          path: cr.templatePdf,
          age: cr.ageGroup,
        });
        existingBasenames.add(base);
      }
    }
  }
  for (const act of activities.items) {
    if (act.templatePdf) {
      const base = path.basename(act.templatePdf).toLowerCase();
      const titleSlug = act.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      const alreadyHas = [...existingBasenames].some(
        (b) => b === base || (titleSlug.length > 5 && b.replace(/[^a-z0-9]+/g, "").includes(titleSlug))
      );
      if (!alreadyHas) {
        extras.push({
          label: `Activity: ${act.title}`,
          path: act.templatePdf,
        });
        existingBasenames.add(base);
      }
    }
  }

  // Strictly identify Parent-safe files (Coloring Page + Activity Page ONLY)
  const parentFiles = files.filter((f) =>
    /^(coloring page|activity page)$/i.test(f.label.trim())
  );
  for (const pf of parentFiles) {
    parentSafePdfPaths.push(pf.path);
  }

  // Completeness checks
  if (!title) auditWarnings.push(`Story ${numId}: missing title`);
  if (!passage) auditWarnings.push(`Story ${numId}: missing passage`);
  if (!youtubeId) auditWarnings.push(`Story ${numId}: missing youtubeId`);
  if (!cardImage) auditWarnings.push(`Story ${numId}: missing cardImage`);
  if (!bannerImage) auditWarnings.push(`Story ${numId}: missing bannerImage`);
  if (!videoLoop) auditWarnings.push(`Story ${numId}: missing videoLoop`);
  if (!esvHtml) auditWarnings.push(`Story ${numId}: missing esvHtml`);
  if (!storybookHtml) auditWarnings.push(`Story ${numId}: missing storybookHtml`);
  if (!bigPicture.html) auditWarnings.push(`Story ${numId}: missing bigPicture`);
  if (!teachTheStory.html) auditWarnings.push(`Story ${numId}: missing teachTheStory`);
  if (!bigTruth.text) auditWarnings.push(`Story ${numId}: missing bigTruth`);
  if (!gospelConnection.html) auditWarnings.push(`Story ${numId}: missing gospelConnection`);
  if (!discussion.questions.length) auditWarnings.push(`Story ${numId}: missing discussion questions`);
  if (!memoryVerse.text) auditWarnings.push(`Story ${numId}: missing memoryVerse`);
  if (!parentFiles.length) auditWarnings.push(`Story ${numId}: missing parentFiles`);

  const bibleGatewayUrl = buildBibleGatewayUrl(passage);

  const fullLesson = {
    id: numId,
    slug,
    story: storyKey,
    volume: legacy?.volume || (numId > 104 ? "Special" : "Unknown"),
    term: legacy?.term || null,
    week: legacy?.week || null,
    defaultDate: legacy?.date || null,
    title,
    passage,
    bibleGatewayUrl,
    youtubeId,
    artwork: {
      card: cardImage,
      banner: bannerImage,
      printablesPreview,
    },
    videoLoop,
    read: {
      esvHtml,
      bibleAudio,
      storybookHtml,
      storybookAudio,
    },
    teach: {
      bigPicture,
      teachTheStory,
      bigTruth,
      gospelConnection,
    },
    engage: {
      discussion,
      memoryVerse,
      activities,
      crafts,
    },
    files,
    extras,
    parentFiles,
  };

  fs.writeFileSync(
    path.join(OUT_LESSONS, `${numId}.json`),
    JSON.stringify(fullLesson, null, 2),
    "utf8"
  );

  indexEntries.push({
    id: numId,
    slug,
    story: storyKey,
    volume: fullLesson.volume,
    term: fullLesson.term,
    week: fullLesson.week,
    defaultDate: fullLesson.defaultDate,
    title,
    passage,
    bibleGatewayUrl,
    youtubeId,
    cardImage,
    bannerImage,
    videoLoop,
    bigTruth: bigTruth.text,
    memoryVerse: memoryVerse.text,
    memoryVerseRef: memoryVerse.reference,
    hasAudio: Boolean(bibleAudio || storybookAudio),
    craftNames: crafts.items.map((c) => c.title),
    activityNames: activities.items.map((a) => a.title),
    files,
    extras,
    parentFiles,
  });

  suppliesIndex.push({
    id: numId,
    story: storyKey,
    title,
    passage,
    volume: fullLesson.volume,
    activities: activities.items.map((a) => ({
      ageGroup: a.ageGroup,
      optionNum: a.optionNum,
      title: a.title,
      supplies: a.supplies,
      beforeClass: a.beforeClass,
      previewImage: a.previewImage,
      templatePdf: a.templatePdf,
    })),
    crafts: crafts.items.map((c) => ({
      ageGroup: c.ageGroup,
      optionNum: c.optionNum,
      title: c.title,
      supplies: c.supplies,
      beforeClass: c.beforeClass,
      previewImage: c.previewImage,
      templatePdf: c.templatePdf,
    })),
  });
}

// 6. Parse Reference Pages (How-To-Use, For Families, For Teachers, FAQ)
console.log("Extracting reference pages...");
const htuFile = path.join(SITESNAP, "lesson", "1", "how-to-use", "index.html");
const $htu = cheerio.load(fs.readFileSync(htuFile, "utf8"));
const htuIntro = [];
$htu("article.how-to-use > div").first().find("p").each((_, p) => {
  htuIntro.push(normalizeSpace($htu(p).text()));
});

const htuMatrix = [];
let currentPhase = "";
$htu("table.lesson-components tbody tr").each((_, tr) => {
  const $tr = $htu(tr);
  const phaseTh = normalizeSpace($tr.find("th").text());
  if (phaseTh) currentPhase = phaseTh;
  const tds = $tr.find("td");
  if (tds.length >= 4) {
    const name = normalizeSpace($htu(tds[0]).find("strong").text());
    const time = normalizeSpace($htu(tds[0]).find("em").text()).replace(/[()]/g, "");
    htuMatrix.push({
      phase: currentPhase,
      name,
      time,
      min30: $htu(tds[1]).find("img").length > 0,
      min45: $htu(tds[2]).find("img").length > 0,
      min60: $htu(tds[3]).find("img").length > 0,
    });
  }
});

const htuSections = [];
$htu("article.how-to-use .up-next").each((_, block) => {
  const $b = $htu(block);
  const phaseTitle = normalizeSpace($b.find("h3").text());
  const items = [];
  $b.find("h4").each((_, h4) => {
    const $h4 = $htu(h4);
    const heading = normalizeSpace($h4.text());
    const paras = [];
    let sib = $h4.next();
    while (sib.length && sib[0].tagName !== "h4") {
      if (sib[0].tagName === "p") paras.push(normalizeSpace(sib.text()));
      sib = sib.next();
    }
    items.push({ heading, paragraphs: paras });
  });
  if (phaseTitle) htuSections.push({ phase: phaseTitle, items });
});

// Curated FAQ (strip Crossway online subscription / billing / account FAQs)
const faqFile = path.join(SITESNAP, "faq", "index.html");
const $faq = cheerio.load(fs.readFileSync(faqFile, "utf8"));
const faqGroups = [];
$faq("div.faqs").each((_, group) => {
  const $g = $faq(group);
  const heading = normalizeSpace($g.find("h2").first().text());
  if (/subscription|account|billing|pricing|online curriculum/i.test(heading)) return;
  const items = [];
  $g.find("details").each((_, det) => {
    const $d = $faq(det);
    const q = normalizeSpace($d.find("summary").first().text());
    if (/digital version|subscription|billing|cancel|seats|sign up|account|login/i.test(q)) return;
    const $clone = $d.clone();
    $clone.find("summary").remove();
    // Clean relative links inside FAQ
    $clone.find("a").each((_, a) => {
      const $a = $faq(a);
      const href = $a.attr("href") || "";
      if (!/^https?:\/\//i.test(href)) {
        $a.replaceWith($a.text());
      } else {
        $a.attr("target", "_blank").attr("rel", "noopener noreferrer");
      }
    });
    const aHtml = $clone.html().trim();
    if (q && aHtml) items.push({ question: q, answerHtml: aHtml });
  });
  if (items.length) faqGroups.push({ heading, items });
});

const referenceData = {
  howToUse: {
    intro: htuIntro,
    matrix: htuMatrix,
    sections: htuSections,
  },
  forFamilies: {
    title: "Share the Story as a Family",
    subtitle:
      "Simple ways to continue Sunday's Bible story around the dinner table, in the car, or at bedtime.",
    introVideoId: "0lNlqvk6P_A",
    tips: [
      {
        title: "Watch Together",
        text: "Rewatch this week's short animated Bible story video together on Sunday afternoon or during the week to spark conversation.",
      },
      {
        title: "Read the Passage",
        text: "Tap the Bible reference link on any lesson to read the Scripture passage together from BibleGateway (ESV).",
      },
      {
        title: "Talk Through the Big Truth",
        text: "Use the Big Truth summary and 2–3 Discussion Questions over dinner or on the drive home to help kids see how the story points to Jesus.",
      },
      {
        title: "Practice the Memory Verse",
        text: "Open the Memory Verse display card on a phone or tablet and recite it together a few times during the week.",
      },
      {
        title: "Print Coloring & Activity Sheets",
        text: "Every lesson includes free Coloring and Activity pages—great for quiet time at home or catching up if your child was away on Sunday.",
      },
    ],
  },
  forTeachers: {
    title: "Teaching The Biggest Story at HopeCCC",
    subtitle:
      "104 Bible stories (plus Easter and Christmas specials) taking kids from Genesis to Revelation to see Jesus at the center of Scripture.",
    introVideoId: "JgH8g72ilfY",
  },
  faq: faqGroups,
};

fs.writeFileSync(
  path.join(OUT_DATA, "lessons-index.json"),
  JSON.stringify(indexEntries, null, 2),
  "utf8"
);
fs.writeFileSync(
  path.join(OUT_DATA, "supplies-index.json"),
  JSON.stringify(suppliesIndex, null, 2),
  "utf8"
);
fs.writeFileSync(
  path.join(OUT_DATA, "reference.json"),
  JSON.stringify(referenceData, null, 2),
  "utf8"
);

// Summary stats
function dirStats(dir) {
  let count = 0;
  let bytes = 0;
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        count++;
        bytes += fs.statSync(p).size;
      }
    }
  };
  walk(dir);
  return { count, mb: (bytes / (1024 * 1024)).toFixed(2) };
}

console.log("\n=== EXTRACTION & AUDIT REPORT ===");
console.log(`Lessons extracted:     ${indexEntries.length} / 112`);
console.log(`Artwork (.webp):       ${dirStats(OUT_ARTWORK).count} files (${dirStats(OUT_ARTWORK).mb} MB)`);
console.log(`JSON data/:            ${dirStats(OUT_DATA).count} files (${dirStats(OUT_DATA).mb} MB)`);
console.log(`R2 Videos (.mp4):      ${dirStats(OUT_R2_VIDEOS).count} files (${dirStats(OUT_R2_VIDEOS).mb} MB)`);
console.log(`R2 Audio (.mp3):       ${dirStats(OUT_R2_AUDIO).count} files (${dirStats(OUT_R2_AUDIO).mb} MB)`);
console.log(`R2 Printables (.pdf):  ${dirStats(OUT_R2_PRINTABLES).count} files (${dirStats(OUT_R2_PRINTABLES).mb} MB)`);
console.log(`New template PDFs:     ${copiedTemplates.size} staged from SiteSnap`);
console.log(`Parent-safe PDFs:      ${parentSafePdfPaths.length} (Coloring + Activity pages)`);
console.log(`FAQ groups kept:       ${faqGroups.length}`);
console.log(`Audit warnings:        ${auditWarnings.length}`);
if (auditWarnings.length) {
  console.log("--- Warnings ---");
  for (const w of auditWarnings.slice(0, 40)) console.log("  !", w);
  if (auditWarnings.length > 40) console.log(`  ... and ${auditWarnings.length - 40} more`);
}
