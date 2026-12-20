// ============================================================================
// CLOUDFLARE PAGES FUNCTION: /api/schedule
// ============================================================================
// Automatically becomes active when this repo is deployed to Cloudflare Pages.
// Setup in Cloudflare Dashboard -> Pages -> Settings -> Functions -> KV namespace bindings:
//   Variable name: SCHEDULE_KV
//   KV namespace:  (create one, e.g. "sunday-school-schedule")
// Then set `apiEndpoint: "/api/schedule"` in schedule-config.js.
//
// Optional: Add a `TEACHER_PIN` secret in Pages Settings -> Environment variables
// if you want an extra PIN check in addition to Cloudflare Access.
// ============================================================================

const KV_KEY = "schedule_config_v1";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestGet({ env }) {
  if (!env || !env.SCHEDULE_KV) {
    return jsonResponse(
      { error: "SCHEDULE_KV binding not configured yet." },
      503
    );
  }

  const saved = await env.SCHEDULE_KV.get(KV_KEY, "json");
  if (!saved) {
    return jsonResponse({ empty: true }, 200);
  }
  return jsonResponse(saved, 200);
}

export async function onRequestPut({ request, env }) {
  if (!env || !env.SCHEDULE_KV) {
    return jsonResponse(
      { error: "SCHEDULE_KV binding not configured yet." },
      503
    );
  }

  // Optional PIN check if TEACHER_PIN env var is set
  if (env.TEACHER_PIN) {
    const pin = request.headers.get("X-Teacher-Pin") || "";
    if (pin !== env.TEACHER_PIN) {
      return jsonResponse({ error: "Invalid teacher PIN." }, 401);
    }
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

  // Sanitize & persist only expected schedule fields
  const sanitized = {
    churchName: typeof body.churchName === "string" ? body.churchName.slice(0, 120) : "HopeCCC Sunday School",
    startDate: typeof body.startDate === "string" ? body.startDate.slice(0, 10) : "2027-02-07",
    startStory: Math.max(1, Math.min(104, Number(body.startStory) || 1)),
    teachersList: Array.isArray(body.teachersList)
      ? body.teachersList.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim().slice(0, 60))
      : [],
    blockouts: Array.isArray(body.blockouts)
      ? body.blockouts
          .filter((b) => b && typeof b.date === "string")
          .map((b) => ({
            date: b.date.slice(0, 10),
            label: typeof b.label === "string" ? b.label.trim().slice(0, 100) : "No Sunday School",
            type: b.type === "holiday" ? "holiday" : "custom",
          }))
      : [],
    specials: Array.isArray(body.specials)
      ? body.specials
          .filter((s) => s && typeof s.date === "string" && typeof s.story === "string")
          .map((s) => ({
            date: s.date.slice(0, 10),
            story: s.story.slice(0, 40),
            pausesRegular: s.pausesRegular !== false,
          }))
      : [],
    roster: body.roster && typeof body.roster === "object" ? body.roster : {},
    updatedAt: new Date().toISOString(),
  };

  await env.SCHEDULE_KV.put(KV_KEY, JSON.stringify(sanitized));
  return jsonResponse({ ok: true, updatedAt: sanitized.updatedAt }, 200);
}
