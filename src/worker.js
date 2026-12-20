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

function renderPinGateHtml(redirectPath) {
  const safeRedirect = String(redirectPath || "/").replace(/[<>"']/g, "");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#1b4332" />
  <title>Teacher Access — Sunday School Hub</title>
  <link rel="icon" type="image/png" href="/assets/app-icon.png" />
  <link rel="apple-touch-icon" href="/assets/app-icon.png" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #faf8f4;
      color: #1f2924;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .card {
      background: #fff;
      border: 1px solid #e4e0d8;
      border-radius: 18px;
      box-shadow: 0 16px 44px rgba(27, 67, 50, 0.12);
      max-width: 400px;
      width: 100%;
      overflow: hidden;
      text-align: center;
    }
    .banner-wrap {
      position: relative;
      height: 155px;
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
      bottom: -26px;
      transform: translateX(-50%);
      width: 56px;
      height: 56px;
      border-radius: 14px;
      border: 3px solid #fff;
      box-shadow: 0 4px 14px rgba(27, 67, 50, 0.22);
      background: #1b4332;
      overflow: hidden;
    }
    .emblem-badge img {
      width: 100%;
      height: 100%;
      display: block;
    }
    .card-body {
      padding: 36px 26px 26px;
    }
    .eyebrow {
      margin: 0;
      font-size: 0.76rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #5c6b63;
      font-weight: 700;
    }
    h1 {
      margin: 6px 0 6px;
      font-size: 1.45rem;
      color: #1b4332;
    }
    .sub {
      margin: 0 0 20px;
      font-size: 0.9rem;
      color: #5c6b63;
    }
    .pin-input {
      width: 100%;
      font-size: 1.8rem;
      letter-spacing: 0.45em;
      text-align: center;
      padding: 12px 16px;
      border: 2px solid #d7d2c8;
      border-radius: 12px;
      color: #1b4332;
      font-weight: 700;
      outline: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .pin-input:focus {
      border-color: #1b4332;
      box-shadow: 0 0 0 4px rgba(27, 67, 50, 0.12);
    }
    .remember {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin: 14px 0 18px;
      font-size: 0.86rem;
      color: #5c6b63;
      cursor: pointer;
    }
    .remember input {
      accent-color: #1b4332;
      width: 16px;
      height: 16px;
      cursor: pointer;
    }
    .btn {
      width: 100%;
      padding: 12px 16px;
      border: none;
      border-radius: 10px;
      background: #1b4332;
      color: #fff;
      font-size: 0.98rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn:hover { background: #143326; }
    .btn:disabled { opacity: 0.6; cursor: wait; }
    .error {
      margin: 12px 0 0;
      color: #9b2c4e;
      font-size: 0.86rem;
      font-weight: 600;
      min-height: 1.2em;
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
      <p class="sub">Enter the 4-digit teacher PIN to view lessons, printables, and the roster.</p>
      <form id="pin-form">
        <input
          id="pin-input"
          class="pin-input"
          type="password"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="8"
          placeholder="••••"
          autocomplete="one-time-code"
          autofocus
          required
        />
        <label class="remember">
          <input type="checkbox" id="remember-box" checked />
          Remember this browser
        </label>
        <button type="submit" class="btn" id="submit-btn">Unlock Sunday School Hub</button>
        <p class="error" id="error-msg" role="alert"></p>
      </form>
    </div>
  </main>
  <script>
    const form = document.getElementById("pin-form");
    const pinInput = document.getElementById("pin-input");
    const rememberBox = document.getElementById("remember-box");
    const submitBtn = document.getElementById("submit-btn");
    const errorMsg = document.getElementById("error-msg");

    async function submitPin() {
      const pin = pinInput.value.trim();
      if (!pin) return;
      submitBtn.disabled = true;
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
        pinInput.value = "";
        pinInput.focus();
      } catch {
        errorMsg.textContent = "Could not connect. Please try again.";
      } finally {
        submitBtn.disabled = false;
      }
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      submitPin();
    });

    pinInput.addEventListener("input", () => {
      errorMsg.textContent = "";
      if (pinInput.value.length === 4) {
        submitPin();
      }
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
      return new Response(renderPinGateHtml(url.pathname + url.search), {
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
