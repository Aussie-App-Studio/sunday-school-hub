// ============================================================================
// SUNDAY SCHOOL SCHEDULE CONFIGURATION
// Generated / editable via the in-app Scheduler (⚙ Scheduler button).
// Replace this file in your repo to publish schedule, blockout, and roster updates.
// ============================================================================

const SCHEDULE_CONFIG = {
  churchName: "HopeCCC Sunday School",
  // "auto" enables live KV sync (/api/schedule) on Cloudflare Pages & custom domains,
  // while staying static (no 404s) on github.io and localhost.
  apiEndpoint: "auto",
  startDate: "2027-02-07",
  startStory: 1,
  teacherMode: "combined", // "combined" (1 teacher for G1–6) | "split" (G1–2 & G3–6)
  teachersList: [],
  blockouts: [
    // NSW 2027 School Holidays (Eastern Division)
    { date: "2027-04-11", label: "NSW Autumn School Holidays", type: "holiday" },
    { date: "2027-04-18", label: "NSW Autumn School Holidays", type: "holiday" },
    { date: "2027-04-25", label: "NSW Autumn School Holidays", type: "holiday" },
    { date: "2027-07-04", label: "NSW Winter School Holidays", type: "holiday" },
    { date: "2027-07-11", label: "NSW Winter School Holidays", type: "holiday" },
    { date: "2027-07-18", label: "NSW Winter School Holidays", type: "holiday" },
    { date: "2027-09-26", label: "NSW Spring School Holidays", type: "holiday" },
    { date: "2027-10-03", label: "NSW Spring School Holidays", type: "holiday" },
    { date: "2027-10-10", label: "NSW Spring School Holidays", type: "holiday" },
    { date: "2027-12-26", label: "NSW Summer School Holidays", type: "holiday" },
    { date: "2028-01-02", label: "NSW Summer School Holidays", type: "holiday" },
    { date: "2028-01-09", label: "NSW Summer School Holidays", type: "holiday" },
    { date: "2028-01-16", label: "NSW Summer School Holidays", type: "holiday" },
    { date: "2028-01-23", label: "NSW Summer School Holidays", type: "holiday" },
    { date: "2028-01-30", label: "NSW Summer School Holidays", type: "holiday" },
  ],
  specials: [
    // Example: { date: "2027-03-28", story: "Easter 4", pausesRegular: true }
  ],
  roster: {
    // Keyed by Sunday ISO date, e.g.:
    // "2027-02-07": { k2: "Sarah", "36": "David" }
  },
  notes: {
    // Optional Sunday prep notes keyed by ISO date, e.g.:
    // "2027-02-07": "Bring scissors & glue sticks"
  },
};
