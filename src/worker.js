// ============================================================================
// CLOUDFLARE WORKER: Dual-PIN Stealth Auth + Live KV Sync + R2 Media Proxy
// ============================================================================

const KV_KEY = "schedule_config_v1";
const COOKIE_NAME = "ssh_auth";
const REMEMBER_SECONDS = 60 * 60 * 24 * 180; // 180 days (~6 months)

const PUBLIC_ASSETS = new Set([
  "/assets/app-icon.png",
  "/assets/pin-banner.jpg",
  "/assets/header-bg.jpg",
]);

const PARENT_PRINTABLE_RE =
  /(?:^|\/)(?:Coloring_Page|Activity_Page|EasterStory\d+_(?:Coloring|Activity)_Page|ChristmasStory\d+_(?:Coloring|Activity)_Page)[^/]*\.pdf$/i;

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function getPins(env) {
  const teacherPin = String((env && env.SITE_PIN) || "1234").trim();
  const parentPin = String((env && env.PARENT_PIN) || "0000").trim();
  return { teacherPin, parentPin };
}

async function hmacHex(payload, keyString) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(keyString),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signV2Token(role, exp, pins) {
  const payload = `v2.${role}.${exp}`;
  const sig = await hmacHex(payload, `hopeccc-ssh-v2-${pins.teacherPin}:${pins.parentPin}`);
  return `${payload}.${sig}`;
}

async function verifyCookieRole(request, pins) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  let token;
  try {
    token = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  const lastDot = token.lastIndexOf(".");
  if (lastDot < 0) return null;
  const payload = token.slice(0, lastDot);
  const sig = token.slice(lastDot + 1);
  const parts = payload.split(".");

  // v2.<role>.<exp>.<sig>
  if (parts.length === 3 && parts[0] === "v2") {
    const role = parts[1];
    if (role !== "teacher" && role !== "parent") return null;
    const exp = Number(parts[2]);
    if (!exp || Date.now() > exp) return null;
    const expectedSig = await hmacHex(
      payload,
      `hopeccc-ssh-v2-${pins.teacherPin}:${pins.parentPin}`
    );
    return sig === expectedSig ? role : null;
  }

  // Backwards-compatible v1.<exp>.<sig> (existing signed-in teachers stay logged in)
  if (parts.length === 2 && parts[0] === "v1") {
    const exp = Number(parts[1]);
    if (!exp || Date.now() > exp) return null;
    const expectedSig = await hmacHex(payload, `hopeccc-ssh-${pins.teacherPin}`);
    return sig === expectedSig ? "teacher" : null;
  }

  return null;
}

function renderPinGateHtml(redirectPath, pinLength) {
  const safeRedirect = String(redirectPath || "/").replace(/[<>"']/g, "");
  const count = Math.max(4, Math.min(8, Number(pinLength) || 4));
  const boxesHtml = Array.from({ length: count }, (_, i) =>
    `<input
      type="password"
      inputmode="numeric"
      pattern="[0-9]*"
      maxlength="1"
      class="pin-digit"
      data-pin-index="${i}"
      aria-label="PIN digit ${i + 1} of ${count}"
      autocomplete="${i === 0 ? "one-time-code" : "off"}"
      ${i === 0 ? "autofocus" : ""}
    />`
  ).join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#1b4332" />
  <title>HopeCCC Sunday School — The Biggest Story</title>
  <link rel="icon" type="image/png" href="/assets/app-icon.png" />
  <link rel="apple-touch-icon" href="/assets/app-icon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at top, #f3efe6 0%, #faf8f4 60%);
      color: #1f2924;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      background: #fff;
      border: 1px solid #e4e0d8;
      border-radius: 20px;
      box-shadow: 0 20px 50px rgba(27, 67, 50, 0.12);
      max-width: 400px;
      width: 100%;
      overflow: hidden;
      text-align: center;
    }
    .banner-wrap {
      position: relative;
      height: 158px;
      background: #1b4332;
    }
    .banner-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .emblem-badge {
      position: absolute;
      left: 50%;
      bottom: -28px;
      transform: translateX(-50%);
      width: 58px;
      height: 58px;
      border-radius: 15px;
      border: 3px solid #fff;
      box-shadow: 0 6px 18px rgba(27, 67, 50, 0.24);
      background: #1b4332;
      overflow: hidden;
    }
    .emblem-badge img {
      width: 100%;
      height: 100%;
      display: block;
    }
    .card-body {
      padding: 38px 26px 26px;
    }
    .eyebrow {
      margin: 0;
      font-size: 0.74rem;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: #5c6b63;
      font-weight: 700;
    }
    h1 {
      margin: 6px 0 6px;
      font-family: "Fraunces", Georgia, serif;
      font-size: 1.55rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      color: #1b4332;
    }
    .sub {
      margin: 0 0 22px;
      font-size: 0.89rem;
      line-height: 1.45;
      color: #5c6b63;
    }
    .pin-boxes {
      display: flex;
      justify-content: center;
      gap: 10px;
      margin: 0 auto;
    }
    .pin-boxes.shake {
      animation: pin-shake 0.36s ease;
    }
    @keyframes pin-shake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-7px); }
      40% { transform: translateX(7px); }
      60% { transform: translateX(-5px); }
      80% { transform: translateX(5px); }
    }
    .pin-digit {
      width: ${count <= 4 ? "58px" : "46px"};
      height: 60px;
      font-family: inherit;
      font-size: 1.7rem;
      font-weight: 700;
      text-align: center;
      color: #1b4332;
      background: #faf8f4;
      border: 2px solid #d7d2c8;
      border-radius: 14px;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s, background 0.15s, transform 0.12s;
      caret-color: #1b4332;
    }
    .pin-digit:focus {
      background: #fff;
      border-color: #1b4332;
      box-shadow: 0 0 0 4px rgba(27, 67, 50, 0.12);
      transform: translateY(-1px);
    }
    .pin-digit.filled {
      background: #fff;
      border-color: #79a78e;
    }
    .remember {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin: 18px 0 18px;
      font-size: 0.85rem;
      color: #5c6b63;
      cursor: pointer;
    }
    .remember input {
      accent-color: #1b4332;
      width: 17px;
      height: 17px;
      cursor: pointer;
    }
    .btn {
      width: 100%;
      padding: 13px 16px;
      border: none;
      border-radius: 12px;
      background: #1b4332;
      color: #fff;
      font-family: inherit;
      font-size: 0.96rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s, transform 0.1s;
    }
    .btn:hover:not(:disabled) { background: #143326; }
    .btn:active:not(:disabled) { transform: scale(0.99); }
    .btn:disabled { opacity: 0.65; cursor: wait; }
    .error {
      margin: 12px 0 0;
      color: #9b2c4e;
      font-size: 0.85rem;
      font-weight: 600;
      min-height: 1.25em;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="banner-wrap">
      <img class="banner-img" src="/assets/pin-banner.jpg" alt="" />
      <div class="emblem-badge">
        <img src="/assets/app-icon.png" alt="Sunday School Hub" />
      </div>
    </div>
    <div class="card-body">
      <p class="eyebrow">HopeCCC Sunday School</p>
      <h1>The Biggest Story</h1>
      <p class="sub">Enter your ${count}-digit access PIN to view lessons, videos, and resources.</p>
      <form id="pin-form" novalidate>
        <div class="pin-boxes" id="pin-boxes" role="group" aria-label="${count}-digit access PIN">
          ${boxesHtml}
        </div>
        <label class="remember">
          <input type="checkbox" id="remember-box" checked />
          Remember this browser (6 months)
        </label>
        <button type="submit" class="btn" id="submit-btn">Continue</button>
        <p class="error" id="error-msg" role="alert"></p>
      </form>
    </div>
  </main>
  <script>
    const PIN_LENGTH = ${count};
    const form = document.getElementById("pin-form");
    const boxWrap = document.getElementById("pin-boxes");
    const digits = Array.from(document.querySelectorAll(".pin-digit"));
    const rememberBox = document.getElementById("remember-box");
    const submitBtn = document.getElementById("submit-btn");
    const errorMsg = document.getElementById("error-msg");
    let submitting = false;

    function getPinValue() {
      return digits.map((d) => d.value).join("");
    }

    function syncFilledStyles() {
      digits.forEach((d) => d.classList.toggle("filled", Boolean(d.value)));
    }

    function clearBoxes() {
      digits.forEach((d) => { d.value = ""; });
      syncFilledStyles();
      digits[0].focus();
    }

    async function submitPin() {
      if (submitting) return;
      const pin = getPinValue().trim();
      if (pin.length < PIN_LENGTH) {
        errorMsg.textContent = "Please enter all " + PIN_LENGTH + " digits.";
        const firstEmpty = digits.find((d) => !d.value) || digits[0];
        firstEmpty.focus();
        return;
      }
      submitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Checking...";
      errorMsg.textContent = "";
      try {
        const res = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin, remember: rememberBox.checked }),
        });
        if (res.ok) {
          window.location.replace(${JSON.stringify(safeRedirect)});
          return;
        }
        errorMsg.textContent = "Incorrect PIN — please try again.";
        boxWrap.classList.remove("shake");
        void boxWrap.offsetWidth;
        boxWrap.classList.add("shake");
        clearBoxes();
      } catch {
        errorMsg.textContent = "Could not connect. Please try again.";
      } finally {
        submitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = "Continue";
      }
    }

    digits.forEach((input, idx) => {
      input.addEventListener("input", () => {
        errorMsg.textContent = "";
        const raw = (input.value || "").replace(/\\D/g, "");
        if (raw.length > 1) {
          raw.slice(0, PIN_LENGTH).split("").forEach((ch, j) => {
            if (digits[j]) digits[j].value = ch;
          });
          syncFilledStyles();
          const next = digits[Math.min(raw.length, PIN_LENGTH - 1)];
          if (next) next.focus();
          if (getPinValue().length === PIN_LENGTH) submitPin();
          return;
        }
        input.value = raw;
        syncFilledStyles();
        if (raw && idx < PIN_LENGTH - 1) {
          digits[idx + 1].focus();
        }
        if (getPinValue().length === PIN_LENGTH) {
          submitPin();
        }
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace") {
          if (!input.value && idx > 0) {
            digits[idx - 1].value = "";
            syncFilledStyles();
            digits[idx - 1].focus();
            e.preventDefault();
          }
        } else if (e.key === "ArrowLeft" && idx > 0) {
          digits[idx - 1].focus();
          e.preventDefault();
        } else if (e.key === "ArrowRight" && idx < PIN_LENGTH - 1) {
          digits[idx + 1].focus();
          e.preventDefault();
        }
      });

      input.addEventListener("paste", (e) => {
        const text = (e.clipboardData || window.clipboardData).getData("text") || "";
        const nums = text.replace(/\\D/g, "").slice(0, PIN_LENGTH);
        if (!nums) return;
        e.preventDefault();
        nums.split("").forEach((ch, j) => {
          if (digits[j]) digits[j].value = ch;
        });
        syncFilledStyles();
        if (nums.length === PIN_LENGTH) {
          submitPin();
        } else if (digits[nums.length]) {
          digits[nums.length].focus();
        }
      });

      input.addEventListener("focus", () => {
        input.select();
      });
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      submitPin();
    });
  </script>
</body>
</html>`;
}

function guessContentType(key) {
  const lower = key.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

function sanitizeAgeLabels(raw) {
  const d = { all: "K–G6", younger: "K–G2", older: "G3–6" };
  if (!raw || typeof raw !== "object") return d;
  return {
    all: typeof raw.all === "string" && raw.all.trim() ? raw.all.trim().slice(0, 24) : d.all,
    younger:
      typeof raw.younger === "string" && raw.younger.trim()
        ? raw.younger.trim().slice(0, 24)
        : d.younger,
    older:
      typeof raw.older === "string" && raw.older.trim()
        ? raw.older.trim().slice(0, 24)
        : d.older,
  };
}

function sanitizeCraftPicks(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") continue;
    const entry = {};
    if (typeof v.activity === "string" && v.activity.trim()) {
      entry.activity = v.activity.trim().slice(0, 120);
    }
    if (typeof v.craft === "string" && v.craft.trim()) {
      entry.craft = v.craft.trim().slice(0, 120);
    }
    if (entry.activity || entry.craft) out[k] = entry;
  }
  return out;
}

async function handleMediaProxy(request, env, role, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  if (!env || !env.MEDIA_BUCKET) {
    return new Response("Media bucket not configured", { status: 503 });
  }

  let key;
  try {
    key = decodeURIComponent(pathname.slice("/media/".length));
  } catch {
    return new Response("Bad Request", { status: 400 });
  }
  if (!key || key.includes("..") || key.startsWith("/")) {
    return new Response("Invalid media path", { status: 400 });
  }

  // Strict server-side role enforcement on R2 media
  if (role === "parent") {
    if (key.startsWith("audio/")) {
      return new Response("Forbidden", { status: 403 });
    }
    if (key.startsWith("printables/")) {
      if (!PARENT_PRINTABLE_RE.test(key)) {
        return new Response("Forbidden", { status: 403 });
      }
    } else if (!key.startsWith("videos/")) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  const contentType = guessContentType(key);

  if (request.method === "HEAD") {
    const head = await env.MEDIA_BUCKET.head(key);
    if (!head) return new Response("Not Found", { status: 404 });
    const headers = new Headers();
    head.writeHttpMetadata(headers);
    if (!headers.get("Content-Type")) headers.set("Content-Type", contentType);
    headers.set("Content-Length", String(head.size));
    headers.set("Accept-Ranges", "bytes");
    headers.set("ETag", head.httpEtag);
    headers.set("Cache-Control", "private, max-age=604800");
    return new Response(null, { status: 200, headers });
  }

  const rangeHeader = request.headers.get("Range");
  const obj = await env.MEDIA_BUCKET.get(
    key,
    rangeHeader ? { range: request.headers } : undefined
  );
  if (!obj) return new Response("Not Found", { status: 404 });

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get("Content-Type")) headers.set("Content-Type", contentType);
  headers.set("Accept-Ranges", "bytes");
  headers.set("ETag", obj.httpEtag);
  headers.set("Cache-Control", "private, max-age=604800");

  // Handle Range 206 Partial Content for smooth MP4/MP3 streaming
  if (rangeHeader && obj.range) {
    const { offset = 0, length = obj.size - offset } = obj.range;
    const end = Math.min(offset + length - 1, obj.size - 1);
    headers.set("Content-Range", `bytes ${offset}-${end}/${obj.size}`);
    headers.set("Content-Length", String(end - offset + 1));
    return new Response(obj.body, { status: 206, headers });
  }

  headers.set("Content-Length", String(obj.size));
  return new Response(obj.body, { status: 200, headers });
}

function filterLessonForParent(full) {
  return {
    id: full.id,
    slug: full.slug,
    story: full.story,
    volume: full.volume,
    term: full.term,
    week: full.week,
    defaultDate: full.defaultDate,
    title: full.title,
    passage: full.passage,
    bibleGatewayUrl: full.bibleGatewayUrl,
    youtubeId: full.youtubeId,
    artwork: {
      card: full.artwork?.card || null,
      banner: full.artwork?.banner || null,
    },
    videoLoop: full.videoLoop || null,
    bigTruth: full.teach?.bigTruth || { meta: "", text: "" },
    memoryVerse: full.engage?.memoryVerse || { meta: "", text: "", reference: "" },
    discussion: full.engage?.discussion || { meta: "", questions: [] },
    parentFiles: full.parentFiles || [],
  };
}

function filterIndexForParent(list) {
  return list.map((item) => ({
    id: item.id,
    slug: item.slug,
    story: item.story,
    volume: item.volume,
    term: item.term,
    week: item.week,
    defaultDate: item.defaultDate,
    title: item.title,
    passage: item.passage,
    bibleGatewayUrl: item.bibleGatewayUrl,
    youtubeId: item.youtubeId,
    cardImage: item.cardImage,
    bannerImage: item.bannerImage,
    videoLoop: item.videoLoop,
    bigTruth: item.bigTruth,
    memoryVerse: item.memoryVerse,
    memoryVerseRef: item.memoryVerseRef,
    parentFiles: item.parentFiles || [],
  }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pins = getPins(env);

    // 1. Login endpoint (always reachable)
    if (url.pathname === "/api/login" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid request" }, 400);
      }
      const submitted = String((body && body.pin) || "").trim();
      let role = null;
      if (submitted && submitted === pins.teacherPin) {
        role = "teacher";
      } else if (submitted && submitted === pins.parentPin) {
        role = "parent";
      }
      if (!role) {
        return jsonResponse({ error: "Incorrect PIN" }, 401);
      }
      const remember = body.remember !== false;
      const exp = Date.now() + REMEMBER_SECONDS * 1000;
      const token = await signV2Token(role, exp, pins);
      const maxAge = remember ? `; Max-Age=${REMEMBER_SECONDS}` : "";
      const isHttps = url.protocol === "https:";
      const secure = isHttps ? "; Secure" : "";
      const setCookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secure}${maxAge}`;
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": setCookie });
    }

    // 2. Logout endpoint
    if (url.pathname === "/api/logout" && request.method === "POST") {
      const isHttps = url.protocol === "https:";
      const secure = isHttps ? "; Secure" : "";
      const clearCookie = `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax${secure}; Max-Age=0`;
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": clearCookie });
    }

    // 2b. Public brand assets ONLY (favicon + login screen banner + header texture)
    // Never expose /assets/artwork/* publicly!
    if (request.method === "GET" && PUBLIC_ASSETS.has(url.pathname)) {
      if (env && env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
    }

    // 3. Enforce PIN cookie on every other route
    const role = await verifyCookieRole(request, pins);
    if (!role) {
      if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/data/") || url.pathname.startsWith("/media/")) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      return new Response(renderPinGateHtml(url.pathname + url.search, pins.teacherPin.length), {
        status: 401,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // 4. Current session role endpoint
    if (url.pathname === "/api/me" && request.method === "GET") {
      return jsonResponse({ role }, 200);
    }

    // 5. Schedule KV API (sanitized for parent, read/write for teacher)
    if (url.pathname === "/api/schedule") {
      if (!env || !env.SCHEDULE_KV) {
        return jsonResponse({ error: "SCHEDULE_KV binding not configured." }, 503);
      }

      if (request.method === "GET") {
        const saved = await env.SCHEDULE_KV.get(KV_KEY, "json");
        if (!saved) return jsonResponse({ empty: true }, 200);
        if (role === "parent") {
          return jsonResponse(
            {
              churchName: saved.churchName || "HopeCCC Sunday School",
              startDate: saved.startDate || "2027-02-07",
              startStory: saved.startStory || 1,
              ageLabels: sanitizeAgeLabels(saved.ageLabels),
              blockouts: Array.isArray(saved.blockouts) ? saved.blockouts : [],
              specials: Array.isArray(saved.specials) ? saved.specials : [],
              updatedAt: saved.updatedAt || null,
            },
            200
          );
        }
        return jsonResponse(saved, 200);
      }

      if (request.method === "PUT") {
        if (role !== "teacher") {
          return jsonResponse({ error: "Forbidden" }, 403);
        }
        let body;
        try {
          body = await request.json();
        } catch {
          return jsonResponse({ error: "Invalid JSON payload." }, 400);
        }
        if (!body || typeof body !== "object") {
          return jsonResponse({ error: "Expected schedule config object." }, 400);
        }

        const sanitizedNotes = {};
        if (body.notes && typeof body.notes === "object") {
          for (const [k, v] of Object.entries(body.notes)) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "string" && v.trim()) {
              sanitizedNotes[k] = v.trim().slice(0, 240);
            }
          }
        }

        const sanitized = {
          churchName:
            typeof body.churchName === "string"
              ? body.churchName.slice(0, 120)
              : "HopeCCC Sunday School",
          startDate:
            typeof body.startDate === "string"
              ? body.startDate.slice(0, 10)
              : "2027-02-07",
          startStory: Math.max(1, Math.min(104, Number(body.startStory) || 1)),
          teacherMode: body.teacherMode === "split" ? "split" : "combined",
          ageLabels: sanitizeAgeLabels(body.ageLabels),
          teachersList: Array.isArray(body.teachersList)
            ? body.teachersList
                .filter((t) => typeof t === "string" && t.trim())
                .map((t) => t.trim().slice(0, 60))
            : [],
          blockouts: Array.isArray(body.blockouts)
            ? body.blockouts
                .filter((b) => b && typeof b.date === "string")
                .map((b) => ({
                  date: b.date.slice(0, 10),
                  label:
                    typeof b.label === "string"
                      ? b.label.trim().slice(0, 100)
                      : "No Sunday School",
                  type: b.type === "holiday" ? "holiday" : "custom",
                }))
            : [],
          specials: Array.isArray(body.specials)
            ? body.specials
                .filter(
                  (s) =>
                    s && typeof s.date === "string" && typeof s.story === "string"
                )
                .map((s) => ({
                  date: s.date.slice(0, 10),
                  story: s.story.slice(0, 40),
                  pausesRegular: s.pausesRegular !== false,
                }))
            : [],
          roster: body.roster && typeof body.roster === "object" ? body.roster : {},
          notes: sanitizedNotes,
          craftPicks: sanitizeCraftPicks(body.craftPicks),
          updatedAt: new Date().toISOString(),
        };

        await env.SCHEDULE_KV.put(KV_KEY, JSON.stringify(sanitized));
        return jsonResponse({ ok: true, updatedAt: sanitized.updatedAt }, 200);
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    // 6. R2 Media Streaming Proxy (/media/*)
    if (url.pathname.startsWith("/media/")) {
      return handleMediaProxy(request, env, role, url.pathname);
    }

    // 7. Role-filtered Curriculum JSON (/data/*) — never share browser cache across roles!
    if (url.pathname.startsWith("/data/")) {
      if (role === "parent") {
        if (url.pathname === "/data/supplies-index.json") {
          return jsonResponse({ error: "Forbidden" }, 403);
        }
        const assetRes = await env.ASSETS.fetch(request);
        if (!assetRes.ok) return assetRes;
        const parsed = await assetRes.json();

        if (url.pathname === "/data/lessons-index.json") {
          return jsonResponse(filterIndexForParent(parsed), 200, {
            "Cache-Control": "no-store",
            Vary: "Cookie",
          });
        }
        if (/^\/data\/lessons\/\d+\.json$/.test(url.pathname)) {
          return jsonResponse(filterLessonForParent(parsed), 200, {
            "Cache-Control": "no-store",
            Vary: "Cookie",
          });
        }
        if (url.pathname === "/data/reference.json") {
          return jsonResponse({ forFamilies: parsed.forFamilies || null }, 200, {
            "Cache-Control": "no-store",
            Vary: "Cookie",
          });
        }
        return jsonResponse({ error: "Forbidden" }, 403);
      }
      // Teacher gets full JSON with no-store so role switches never hit stale parent cache
      const teacherRes = await env.ASSETS.fetch(request);
      const headers = new Headers(teacherRes.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("Vary", "Cookie");
      return new Response(teacherRes.body, {
        status: teacherRes.status,
        statusText: teacherRes.statusText,
        headers,
      });
    }

    // 8. Block direct access to legacy teacher-only JS files for parents
    if (role === "parent" && (url.pathname === "/schedule.js" || url.pathname === "/app.js")) {
      return new Response("Not Found", { status: 404 });
    }

    // 9. Static assets + SPA deep-link fallback (/lesson/1, /videos, /printables, /supplies, /guide)
    if (env && env.ASSETS) {
      const res = await env.ASSETS.fetch(request);
      if (res.status !== 404) {
        return res;
      }
      // SPA fallback for extensionless GET routes
      const hasExt = /\.[a-z0-9]{1,8}$/i.test(url.pathname);
      if (request.method === "GET" && !hasExt) {
        const indexReq = new Request(new URL("/index.html", url.origin), request);
        return env.ASSETS.fetch(indexReq);
      }
      return res;
    }

    return new Response("Not Found", { status: 404 });
  },
};
