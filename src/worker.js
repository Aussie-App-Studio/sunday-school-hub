// ============================================================================
// CLOUDFLARE WORKER: PIN-Protected Sunday School Hub + Live KV Schedule Sync
// ============================================================================

const KV_KEY = "schedule_config_v1";
const COOKIE_NAME = "ssh_auth";
const REMEMBER_SECONDS = 60 * 60 * 24 * 180; // 180 days (~6 months)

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

function getPin(env) {
  return (env && env.SITE_PIN) || "1212";
}

async function signToken(payload, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(`hopeccc-ssh-${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const sigHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${payload}.${sigHex}`;
}

async function verifyCookie(request, secret) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;
  const token = decodeURIComponent(match[1]);
  const lastDot = token.lastIndexOf(".");
  if (lastDot < 0) return false;
  const payload = token.slice(0, lastDot);
  const parts = payload.split(".");
  if (parts.length !== 2 || parts[0] !== "v1") return false;
  const exp = Number(parts[1]);
  if (!exp || Date.now() > exp) return false;
  const expected = await signToken(payload, secret);
  return token === expected;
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
  <title>Teacher Access — Sunday School Hub</title>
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
      <h1>Teacher Access</h1>
      <p class="sub">Enter the ${count}-digit teacher PIN to view lessons, printables, and the roster.</p>
      <form id="pin-form" novalidate>
        <div class="pin-boxes" id="pin-boxes" role="group" aria-label="${count}-digit teacher PIN">
          ${boxesHtml}
        </div>
        <label class="remember">
          <input type="checkbox" id="remember-box" checked />
          Remember this browser (6 months)
        </label>
        <button type="submit" class="btn" id="submit-btn">Unlock Sunday School Hub</button>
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
      submitBtn.textContent = "Unlocking...";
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
        submitBtn.textContent = "Unlock Sunday School Hub";
      }
    }

    digits.forEach((input, idx) => {
      input.addEventListener("input", (e) => {
        errorMsg.textContent = "";
        const raw = (input.value || "").replace(/\\D/g, "");
        if (raw.length > 1) {
          // Handle autofill or multi-char paste into a single box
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pin = getPin(env);

    // 1. Login endpoint (always reachable)
    if (url.pathname === "/api/login" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: "Invalid request" }, 400);
      }
      if (!body || String(body.pin || "").trim() !== pin) {
        return jsonResponse({ error: "Incorrect PIN" }, 401);
      }
      const remember = body.remember !== false;
      const exp = Date.now() + REMEMBER_SECONDS * 1000;
      const token = await signToken(`v1.${exp}`, pin);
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

    // 2b. Allow public decorative brand assets (favicon + PIN screen banner only — never printables!)
    if (request.method === "GET" && url.pathname.startsWith("/assets/")) {
      if (env && env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
    }

    // 3. Enforce PIN cookie on every other route (site, PDFs, and API)
    const authed = await verifyCookie(request, pin);
    if (!authed) {
      if (url.pathname.startsWith("/api/")) {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }
      return new Response(renderPinGateHtml(url.pathname + url.search, pin.length), {
        status: 401,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // 4. Schedule KV API
    if (url.pathname === "/api/schedule") {
      if (!env || !env.SCHEDULE_KV) {
        return jsonResponse({ error: "SCHEDULE_KV binding not configured." }, 503);
      }

      if (request.method === "GET") {
        const saved = await env.SCHEDULE_KV.get(KV_KEY, "json");
        if (!saved) return jsonResponse({ empty: true }, 200);
        return jsonResponse(saved, 200);
      }

      if (request.method === "PUT") {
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
          updatedAt: new Date().toISOString(),
        };

        await env.SCHEDULE_KV.put(KV_KEY, JSON.stringify(sanitized));
        return jsonResponse({ ok: true, updatedAt: sanitized.updatedAt }, 200);
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    // 5. Serve static site files & printable PDFs
    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },
};
