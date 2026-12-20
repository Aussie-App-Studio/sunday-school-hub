// ============================================================================
// CLOUDFLARE WORKER: /api/schedule (backed by SCHEDULE_KV)
// Serves live shared schedule, blockout dates, and teacher roster updates.
// All static site files & printable PDFs are served directly by Cloudflare Static Assets.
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/schedule") {
      if (!env || !env.SCHEDULE_KV) {
        return jsonResponse({ error: "SCHEDULE_KV binding not configured." }, 503);
      }

      if (request.method === "GET") {
        const saved = await env.SCHEDULE_KV.get(KV_KEY, "json");
        if (!saved) {
          return jsonResponse({ empty: true }, 200);
        }
        return jsonResponse(saved, 200);
      }

      if (request.method === "PUT") {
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
          updatedAt: new Date().toISOString(),
        };

        await env.SCHEDULE_KV.put(KV_KEY, JSON.stringify(sanitized));
        return jsonResponse({ ok: true, updatedAt: sanitized.updatedAt }, 200);
      }

      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    return new Response("Not Found", { status: 404 });
  },
};
