#!/usr/bin/env node
// ============================================================================
// Upload .r2-media/ -> Cloudflare R2 bucket "sunday-school-media"
// Usage:
//   node scripts/upload-r2.mjs            # Upload to remote Cloudflare R2
//   node scripts/upload-r2.mjs --local    # Seed local cf dev R2 simulation
//   node scripts/upload-r2.mjs --sample   # Seed local R2 with sample story 1 & 201 files (fast dev!)
// ============================================================================

import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const BUCKET = "sunday-school-media";
const MEDIA_ROOT = path.resolve(process.cwd(), ".r2-media");
const STATE_FILE = path.resolve(process.cwd(), ".r2-media", ".uploaded-manifest.json");

const args = new Set(process.argv.slice(2));
const isLocal = args.has("--local") || args.has("--sample");
const isSample = args.has("--sample");
const force = args.has("--force");
const CONCURRENCY = isLocal ? 4 : 10;

function guessContentType(key) {
  const lower = key.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  return "application/octet-stream";
}

function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && !e.name.startsWith(".")) {
        const key = path.relative(MEDIA_ROOT, p).replace(/\\/g, "/");
        const size = fs.statSync(p).size;
        out.push({ key, filePath: p, size });
      }
    }
  };
  walk(dir);
  return out;
}

const CF_BIN = path.resolve(process.cwd(), "node_modules", "cf", "bin", "cf");

function uploadOne(item) {
  return new Promise((resolve, reject) => {
    const cfArgs = [
      CF_BIN,
      "r2",
      "objects",
      "put",
      item.key,
      "--bucket-name",
      BUCKET,
      "--file",
      item.filePath,
      "--content-type",
      guessContentType(item.key),
    ];
    if (isLocal) cfArgs.push("--local");

    const proc = spawn(process.execPath, cfArgs, {
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    });
    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Upload failed (${code}) for ${item.key}: ${stderr.trim()}`));
    });
    proc.on("error", reject);
  });
}

let allFiles = listFiles(MEDIA_ROOT);
if (isSample) {
  allFiles = allFiles.filter(
    (f) =>
      f.key.includes("story-001") ||
      f.key.includes("story-01/") ||
      f.key.includes("easter-1") ||
      f.key.includes("TBBS_Chapter_1")
  );
}

let manifest = { remote: {}, local: {} };
if (fs.existsSync(STATE_FILE)) {
  try {
    manifest = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {}
}
const modeKey = isLocal ? "local" : "remote";
if (!manifest[modeKey]) manifest[modeKey] = {};

const queue = force
  ? allFiles
  : allFiles.filter((f) => manifest[modeKey][f.key] !== f.size);

console.log(
  `R2 upload (${modeKey}${isSample ? " sample" : ""}): ${queue.length} to upload, ${
    allFiles.length - queue.length
  } already synced.`
);

if (queue.length === 0) {
  process.exit(0);
}

let completed = 0;
let failed = 0;
let idx = 0;

async function worker() {
  while (idx < queue.length) {
    const item = queue[idx++];
    try {
      await uploadOne(item);
      manifest[modeKey][item.key] = item.size;
      completed++;
      if (completed % 20 === 0 || completed === queue.length) {
        fs.writeFileSync(STATE_FILE, JSON.stringify(manifest, null, 2), "utf8");
        console.log(`Progress: ${completed}/${queue.length} uploaded (${failed} failed)`);
      }
    } catch (err) {
      failed++;
      console.error(`ERR: ${err.message}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
fs.writeFileSync(STATE_FILE, JSON.stringify(manifest, null, 2), "utf8");
console.log(`Done! Uploaded ${completed}/${queue.length}, failed: ${failed}`);
if (failed > 0) process.exit(1);
