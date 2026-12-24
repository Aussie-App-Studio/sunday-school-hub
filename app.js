(function () {
  const PREF_AGE_KEY = "ssh_pref_age";
  const PREF_VIEW_KEY = "ssh_pref_view";
  const DRAFT_KEY = "ssh_schedule_draft_v1";

  const NSW_PRESETS = {
    "2027": [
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
    "2028": [
      { date: "2028-04-09", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2028-04-16", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2028-04-23", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2028-07-09", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2028-07-16", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2028-07-23", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2028-10-01", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2028-10-08", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2028-10-15", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2028-12-24", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2028-12-31", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2029-01-07", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2029-01-14", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2029-01-21", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2029-01-28", label: "NSW Summer School Holidays", type: "holiday" },
    ],
    "2029": [
      { date: "2029-04-15", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2029-04-22", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2029-04-29", label: "NSW Autumn School Holidays", type: "holiday" },
      { date: "2029-07-08", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2029-07-15", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2029-07-22", label: "NSW Winter School Holidays", type: "holiday" },
      { date: "2029-09-30", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2029-10-07", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2029-10-14", label: "NSW Spring School Holidays", type: "holiday" },
      { date: "2029-12-23", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2029-12-30", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2030-01-06", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2030-01-13", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2030-01-20", label: "NSW Summer School Holidays", type: "holiday" },
      { date: "2030-01-27", label: "NSW Summer School Holidays", type: "holiday" },
    ],
  };

  const SPECIAL_PRESETS = {
    easter2027: [
      { date: "2027-03-07", story: "Easter 1", pausesRegular: true },
      { date: "2027-03-14", story: "Easter 2", pausesRegular: true },
      { date: "2027-03-21", story: "Easter 3", pausesRegular: true },
      { date: "2027-03-28", story: "Easter 4", pausesRegular: true },
    ],
    christmas2027: [
      { date: "2027-11-28", story: "Christmas 1", pausesRegular: true },
      { date: "2027-12-05", story: "Christmas 2", pausesRegular: true },
      { date: "2027-12-12", story: "Christmas 3", pausesRegular: true },
      { date: "2027-12-19", story: "Christmas 4", pausesRegular: true },
    ],
    easter2028: [
      { date: "2028-03-26", story: "Easter 1", pausesRegular: true },
      { date: "2028-04-02", story: "Easter 2", pausesRegular: true },
      { date: "2028-04-09", story: "Easter 3", pausesRegular: true },
      { date: "2028-04-16", story: "Easter 4", pausesRegular: true },
    ],
    christmas2028: [
      { date: "2028-11-26", story: "Christmas 1", pausesRegular: true },
      { date: "2028-12-03", story: "Christmas 2", pausesRegular: true },
      { date: "2028-12-10", story: "Christmas 3", pausesRegular: true },
      { date: "2028-12-17", story: "Christmas 4", pausesRegular: true },
    ],
  };

  // Everyday Bible names & themes so teachers can search "Noah", "Moses", "Jonah", "Good Samaritan", etc.
  const STORY_KEYWORDS = {
    "1": "creation adam eve garden eden beginning world light animals",
    "2": "fall sin snake serpent adam eve forbidden fruit tree temptation",
    "3": "cain abel brothers murder offering sacrifice",
    "4": "noah ark flood rainbow animals boat rain",
    "5": "babel tower languages nations pride",
    "6": "abraham abram sarah sarai lot promise covenant call",
    "7": "abraham covenant stars promise circumcision",
    "8": "sodom gomorrah abraham lot angels judgment fire",
    "9": "isaac abraham sarah sacrifice ram moriah birth laughter",
    "10": "jacob esau twins birthright blessing stew isaac rebekah",
    "11": "jacob ladder angels bethel wrestling israel esau",
    "12": "joseph coat dreams egypt brothers prison forgiveness famine",
    "13": "moses baby basket nile burning bush pharaoh egypt",
    "14": "moses exodus plagues passover red sea pharaoh rescue",
    "15": "ten commandments sinai law moses tablets",
    "16": "golden calf tabernacle tent idol moses aaron",
    "17": "day of atonement scapegoat sacrifice leviticus forgiveness",
    "18": "twelve spies joshua caleb giants promised land canaan",
    "19": "korah rebellion moses earthquake",
    "20": "zelophehad daughters inheritance fairness women",
    "21": "jericho joshua trumpets rahab walls march",
    "22": "gideon fleece jars torches midianites army judges",
    "23": "samson delilah hair philistines strength judges",
    "24": "ruth naomi boaz kinsman redeemer loyalty harvest",
    "25": "samuel hannah eli temple calling prophet",
    "26": "saul king samuel crown disobedience",
    "27": "david goliath giant sling stones shepherd anointing",
    "28": "david bathsheba nathan repentance forgiveness sin",
    "29": "solomon wisdom baby temple riches idols",
    "30": "rehoboam jeroboam divided kingdom israel judah",
    "31": "elijah baal mount carmel fire altar prophets",
    "32": "naaman elisha leprosy jordan river healing servant girl",
    "33": "josiah boy king bible book of the law temple",
    "34": "exile babylon cyrus return captivity jerusalem",
    "35": "nehemiah ezra rebuild wall reading law",
    "36": "esther mordecai haman queen courage persia",
    "37": "job suffering satan testing faithfulness",
    "38": "job whirlwind creation sovereignty trust",
    "39": "shepherd psalm 23 david green pastures sheep comfort",
    "40": "wisdom proverbs solomon fear of the lord",
    "41": "isaiah throne seraphim angels holy coal send me",
    "42": "jeremiah weeping prophet calling youth",
    "43": "ezekiel dry bones valley resurrection spirit",
    "44": "shadrach meshach abednego nebuchadnezzar fiery furnace fire idol daniel",
    "45": "belshazzar daniel handwriting wall feast babylon",
    "46": "daniel lions den prayer darius angels",
    "47": "hosea gomer faithful love marriage prophet",
    "48": "amos justice righteousness poor prophet",
    "49": "amos famine restoration booth of david",
    "50": "jonah whale big fish nineveh storm mercy repentance",
    "51": "zechariah joshua high priest filthy clothes clean robe satan",
    "52": "malachi elijah messenger waiting old testament",
    "53": "jesus birth christmas mary joseph genealogy nativity advent emmanuel",
    "54": "magi wise men star herod gifts gold frankincense myrrh christmas bethlehem",
    "55": "john the baptist baptism jordan dove jesus locusts",
    "56": "temptation wilderness satan devil fasting 40 days jesus",
    "57": "sermon on the mount beatitudes lords prayer salt light wise builder jesus",
    "58": "leper healing leprosy clean miracle jesus",
    "59": "paralytic four friends roof mat forgiveness healing miracle jesus",
    "60": "twelve disciples apostles calling fishers of men peter james john jesus",
    "61": "parable sower seeds soils farming jesus",
    "62": "calms the storm boat sea waves wind sleep faith miracle jesus",
    "63": "legion demons pigs gadarenes miracle jesus",
    "64": "jairus daughter bleeding woman hem cloak healing resurrection miracle jesus",
    "65": "john the baptist herod prison courage",
    "66": "feeding 5000 five thousand loaves fish bread boy miracle jesus",
    "67": "walking on water peter boat storm waves faith miracle jesus",
    "68": "syrophoenician woman crumbs gentile faith daughter jesus",
    "69": "peter messiah christ rock confession church jesus",
    "70": "transfiguration moses elijah glowing mountain glory peter jesus",
    "71": "little children kids bless kingdom jesus",
    "72": "good samaritan parable neighbor mercy love donkey inn jesus",
    "73": "prodigal son lost sheep lost coin parable father forgiveness jesus",
    "74": "unforgiving servant parable seventy times seven forgiveness mercy jesus",
    "75": "vineyard workers parable generosity grace unfair jesus",
    "76": "zacchaeus sycamore tree tax collector short jericho jesus",
    "77": "palm sunday triumphal entry donkey hosanna easter king jesus",
    "78": "temple money changers tables house of prayer fig tree jesus",
    "79": "mary perfume anointing feet bethany judas worship jesus",
    "80": "last supper communion bread cup passover easter jesus",
    "81": "gethsemane betrayal judas peter denies arrest trial easter jesus",
    "82": "crucifixion cross good friday death calvary golgotha easter rescue jesus",
    "83": "resurrection empty tomb easter emmaus alive risen jesus",
    "84": "great commission go make disciples ascension baptism mission jesus",
    "85": "pentecost holy spirit tongues of fire wind peter church birthday",
    "86": "lame beggar peter john silver and gold temple gate healing miracle",
    "87": "peter john sanhedrin boldness salvation name of jesus",
    "88": "ananias sapphira lying generosity church honesty",
    "89": "stephen martyr stoning deacon saul courage",
    "90": "philip ethiopian eunuch chariot isaiah baptism africa",
    "91": "paul saul damascus road conversion blind ananias light",
    "92": "peter cornelius sheet animals gentiles vision centurion",
    "93": "peter prison angel chains rhoda prayer escape miracle",
    "94": "paul silas lydia philippi jailer earthquake singing prison",
    "95": "paul athens mars hill areopagus unknown god idols",
    "96": "paul shipwreck malta viper snake rome storm",
    "97": "nothing can separate love of god paul romans assurance conquerors",
    "98": "love chapter patient kind paul corinthians",
    "99": "onesimus philemon paul forgiveness brother runaway slave",
    "100": "james tongue words fire rudder bit speech kindness",
    "101": "john patmos seven churches letters revelation jesus",
    "102": "throne room lamb scroll worship angels holy revelation",
    "103": "satan defeated dragon serpent victory final battle judgment revelation",
    "104": "new heaven new earth new jerusalem no more tears eternity tree of life revelation",
    "Easter 1": "foot washing washing feet servant maundy thursday last supper humility peter jesus",
    "Easter 2": "last supper passover bread cup communion rescue jesus",
    "Easter 3": "good friday cross crucifixion death forgiveness thief jesus",
    "Easter 4": "resurrection empty tomb thomas doubting thomas mary magdalene alive risen jesus",
    "Christmas 1": "annunciation gabriel angel mary advent virgin nazareth baby jesus",
    "Christmas 2": "nativity bethlehem manger stable mary joseph census birth baby jesus",
    "Christmas 3": "shepherds angels glory to god fields bethlehem nativity baby jesus",
    "Christmas 4": "wise men magi star gold frankincense myrrh herod worship king",
  };

  // State
  let activeVol = "schedule";
  let activeAge = loadPref(PREF_AGE_KEY, ["all", "k2", "36"], "all");
  let activeView = loadPref(PREF_VIEW_KEY, ["grid", "legacy"], "grid");
  let scheduleScope = "upcoming"; // "upcoming" | "all"
  let scheduleTermFilter = "all"; // "all" | "1" | "2" | "3" | "4"
  let scheduleYearFilter = "all"; // "all" | "2027" | ...
  let scheduleTeacherFilter = "all"; // "all" | teacher name
  let scheduleOnlyTba = false;
  let searchQuery = "";
  let activeSchedTab = "timeline"; // "timeline" | "teachers" | "settings"
  let schedYearFilter = "all";
  let currentModalStory = null;
  let toastTimer = null;
  let undoStack = [];

  const ICONS = {
    play: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    book: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
    pdf: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    copy: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    share: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
    calendar: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    print: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    note: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    edit: `<svg class="icon" style="width:12px;height:12px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`,
    plus: `<svg class="icon" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    check: `<svg class="icon" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    external: `<svg class="icon" style="width:13px;height:13px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    chevron: `<svg class="icon" style="width:14px;height:14px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`,
    upload: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  };

  // DOM refs
  const churchEl = document.getElementById("church-name");
  const upNextEl = document.getElementById("up-next-section");
  const listEl = document.getElementById("lesson-list");
  const searchInput = document.getElementById("search-input");
  const viewToggleEl = document.getElementById("view-toggle");
  const modalBackdrop = document.getElementById("lesson-modal");
  const modalContent = document.getElementById("modal-content");
  const modalCloseBtn = document.getElementById("modal-close");
  const schedulerBackdrop = document.getElementById("scheduler-modal");
  const schedulerBody = document.getElementById("scheduler-body");
  const schedulerCloseBtn = document.getElementById("scheduler-close");
  const schedulerDoneBtn = document.getElementById("scheduler-done-btn");
  const schedulerFooterNote = document.getElementById("scheduler-footer-note");
  const openSchedulerBtn = document.getElementById("open-scheduler-btn");
  const openSchedulerBtnMobile = document.getElementById("open-scheduler-btn-mobile");
  const footerSchedulerBtn = document.getElementById("footer-scheduler-btn");
  const signoutWrap = document.getElementById("signout-wrap");
  const signoutBtn = document.getElementById("signout-btn");
  const liveSyncPill = document.getElementById("live-sync-pill");
  const draftDot = document.getElementById("draft-dot");
  const draftBanner = document.getElementById("scheduler-draft-banner");
  const bannerDownloadBtn = document.getElementById("banner-download-btn");
  const bannerResetBtn = document.getElementById("banner-reset-btn");
  const teacherPickerBackdrop = document.getElementById("teacher-picker-modal");
  const teacherPickerContent = document.getElementById("teacher-picker-content");
  const teacherPickerCloseBtn = document.getElementById("teacher-picker-close");
  const termPackBackdrop = document.getElementById("term-pack-modal");
  const termPackContent = document.getElementById("term-pack-content");
  const termPackCloseBtn = document.getElementById("term-pack-close");
  const toastEl = document.getElementById("toast");
  const toastMsgEl = document.getElementById("toast-msg");
  const toastUndoBtn = document.getElementById("toast-undo-btn");

  // ---------- Helpers ----------

  function loadPref(key, allowed, fallback) {
    try {
      const val = localStorage.getItem(key);
      return allowed.includes(val) ? val : fallback;
    } catch {
      return fallback;
    }
  }

  function savePref(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch {
      // ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, opts) {
    const undoable = Boolean(opts && opts.undoable && undoStack.length);
    if (toastMsgEl) {
      toastMsgEl.textContent = msg;
    } else {
      toastEl.textContent = msg;
    }
    if (toastUndoBtn) {
      toastUndoBtn.hidden = !undoable;
    }
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
      if (toastUndoBtn) toastUndoBtn.hidden = true;
    }, undoable ? 6500 : 2800);
  }

  function pushUndoSnapshot() {
    undoStack.push(cloneConfig(activeConfig));
    if (undoStack.length > 15) undoStack.shift();
  }

  function performUndo() {
    if (!undoStack.length) return;
    const prev = undoStack.pop();
    activeConfig = {
      ...prev,
      apiEndpoint: activeConfig.apiEndpoint,
      rawApiEndpoint: activeConfig.rawApiEndpoint,
    };
    saveDraft(null);
    if (!schedulerBackdrop.hidden) renderScheduler();
    showToast("Undone — restored previous schedule.");
  }

  function getStoryKeywords(story) {
    return STORY_KEYWORDS[String(story)] || "";
  }

  function formatShortDate(isoDate) {
    if (!isoDate) return "";
    const d = parseIsoDate(isoDate);
    return d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
  }

  function getLocalIsoDate(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseIsoDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(iso, days) {
    const d = parseIsoDate(iso);
    d.setDate(d.getDate() + days);
    return getLocalIsoDate(d);
  }

  function snapToSunday(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "2027-02-07";
    const d = parseIsoDate(iso);
    const dow = d.getDay(); // 0 = Sun
    if (dow === 0) return iso;
    // Snap to upcoming Sunday
    d.setDate(d.getDate() + (7 - dow));
    return getLocalIsoDate(d);
  }

  function getSundaysInRange(fromIso, toIso) {
    if (!fromIso || !toIso || fromIso > toIso) return [];
    const sundays = [];
    let cur = snapToSunday(fromIso);
    while (cur <= toIso) {
      sundays.push(cur);
      cur = addDays(cur, 7);
    }
    return sundays;
  }

  function formatDate(isoDate, includeYear) {
    if (!isoDate) return "Unscheduled";
    const d = parseIsoDate(isoDate);
    return d.toLocaleDateString("en-AU", {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(includeYear ? { year: "numeric" } : {}),
    });
  }

  function formatMonthYear(isoDate) {
    const d = parseIsoDate(isoDate);
    return d.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
  }

  function getNswTerm(isoDate) {
    if (!isoDate) return null;
    const md = isoDate.slice(5); // "MM-DD"
    if (md >= "01-25" && md <= "04-20") return "1";
    if (md >= "04-21" && md <= "07-10") return "2";
    if (md >= "07-11" && md <= "10-05") return "3";
    if (md >= "10-06" && md <= "12-31") return "4";
    return "1";
  }

  function formatStoryBadge(story) {
    return typeof story === "number" ? `Story ${story}` : String(story);
  }

  function formatStoryPrefix(story) {
    return typeof story === "number" ? `Story ${story}:` : `${story}:`;
  }

  function storyToHash(story) {
    return "#story-" + String(story).toLowerCase().replace(/\s+/g, "-");
  }

  function hashToLesson(hash) {
    if (!hash || !hash.startsWith("#story-")) return null;
    const slug = hash.slice("#story-".length).toLowerCase();
    return LESSONS.find(
      (l) => String(l.story).toLowerCase().replace(/\s+/g, "-") === slug
    );
  }

  function getThumbAttrs(youtubeId, alt, lazy) {
    // Use true 16:9 thumbnails (maxresdefault -> fallback mqdefault) to avoid 4:3 hqdefault black bars
    const src = `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`;
    const fallback = `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`;
    return `src="${src}" alt="${escapeHtml(alt)}"${lazy ? ' loading="lazy"' : ""} onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${fallback}';}"`;
  }

  function getVideoUrl(lesson) {
    return lesson.youtubeId
      ? `https://www.youtube.com/watch?v=${lesson.youtubeId}`
      : `https://www.thebiggeststory.com/lesson/${lesson.story}/read/`;
  }

  // ---------- Config & Draft Persistence ----------

  function cloneConfig(cfg) {
    return JSON.parse(JSON.stringify(cfg));
  }

  function resolveApiEndpoint(rawEndpoint) {
    if (!rawEndpoint) return "";
    if (rawEndpoint === "auto") {
      const host = window.location.hostname || "";
      if (!host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".github.io")) {
        return "";
      }
      return "/api/schedule";
    }
    return rawEndpoint;
  }

  function getBaseConfig() {
    if (typeof SCHEDULE_CONFIG !== "undefined" && SCHEDULE_CONFIG) {
      return {
        churchName: SCHEDULE_CONFIG.churchName || (typeof CONFIG !== "undefined" && CONFIG.churchName) || "Sunday School Hub",
        apiEndpoint: resolveApiEndpoint(SCHEDULE_CONFIG.apiEndpoint),
        rawApiEndpoint: SCHEDULE_CONFIG.apiEndpoint || "",
        startDate: snapToSunday(SCHEDULE_CONFIG.startDate || "2027-02-07"),
        startStory: Number(SCHEDULE_CONFIG.startStory) || 1,
        teacherMode: SCHEDULE_CONFIG.teacherMode === "split" ? "split" : "combined",
        teachersList: Array.isArray(SCHEDULE_CONFIG.teachersList) ? [...SCHEDULE_CONFIG.teachersList] : [],
        blockouts: Array.isArray(SCHEDULE_CONFIG.blockouts) ? cloneConfig(SCHEDULE_CONFIG.blockouts) : [],
        specials: Array.isArray(SCHEDULE_CONFIG.specials) ? cloneConfig(SCHEDULE_CONFIG.specials) : [],
        roster: SCHEDULE_CONFIG.roster ? cloneConfig(SCHEDULE_CONFIG.roster) : {},
        notes: SCHEDULE_CONFIG.notes ? cloneConfig(SCHEDULE_CONFIG.notes) : {},
      };
    }
    return {
      churchName: (typeof CONFIG !== "undefined" && CONFIG.churchName) || "Sunday School Hub",
      apiEndpoint: "",
      rawApiEndpoint: "",
      startDate: "2027-02-07",
      startStory: 1,
      teacherMode: "combined",
      teachersList: [],
      blockouts: [],
      specials: [],
      roster: {},
      notes: {},
    };
  }

  let hasDraft = false;
  let remoteSyncActive = false;
  let activeConfig = loadActiveConfig();

  function loadActiveConfig() {
    const base = getBaseConfig();
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        hasDraft = !base.apiEndpoint;
        return {
          ...base,
          ...parsed,
          apiEndpoint: base.apiEndpoint,
          rawApiEndpoint: base.rawApiEndpoint,
          startDate: snapToSunday(parsed.startDate || base.startDate),
          startStory: Number(parsed.startStory) || 1,
          teacherMode: parsed.teacherMode === "split" ? "split" : (parsed.teacherMode === "combined" ? "combined" : base.teacherMode),
          teachersList: Array.isArray(parsed.teachersList) ? parsed.teachersList : [],
          blockouts: Array.isArray(parsed.blockouts) ? parsed.blockouts : [],
          specials: Array.isArray(parsed.specials) ? parsed.specials : [],
          roster: parsed.roster && typeof parsed.roster === "object" ? parsed.roster : {},
          notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        };
      }
    } catch {
      // ignore corrupted draft
    }
    hasDraft = false;
    return base;
  }

  // Storage adapter: localStorage on static GitHub Pages; live KV sync when apiEndpoint is set on Cloudflare
  const ScheduleStore = {
    isRemote() {
      return Boolean(activeConfig.apiEndpoint);
    },
    async loadRemote() {
      if (!activeConfig.apiEndpoint) return;
      try {
        const res = await fetch(activeConfig.apiEndpoint, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (data && !data.empty && data.startDate) {
          remoteSyncActive = true;
          hasDraft = false;
          activeConfig = {
            ...activeConfig,
            ...data,
            apiEndpoint: activeConfig.apiEndpoint,
            rawApiEndpoint: activeConfig.rawApiEndpoint,
            startDate: snapToSunday(data.startDate),
            startStory: Number(data.startStory) || 1,
            teacherMode: data.teacherMode === "split" ? "split" : "combined",
            teachersList: Array.isArray(data.teachersList) ? data.teachersList : [],
            blockouts: Array.isArray(data.blockouts) ? data.blockouts : [],
            specials: Array.isArray(data.specials) ? data.specials : [],
            roster: data.roster && typeof data.roster === "object" ? data.roster : {},
            notes: data.notes && typeof data.notes === "object" ? data.notes : {},
          };
          syncDraftIndicators();
          recomputeAndRender();
        } else if (data && data.empty) {
          remoteSyncActive = true;
          syncDraftIndicators();
        }
      } catch {
        // offline or not yet deployed — silently keep local config
      }
    },
    async saveRemote(cfg) {
      if (!cfg.apiEndpoint) return false;
      try {
        const res = await fetch(cfg.apiEndpoint, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cfg),
        });
        if (res.ok) {
          remoteSyncActive = true;
          hasDraft = false;
          syncDraftIndicators();
          return true;
        }
      } catch {
        // fallback to local draft
      }
      return false;
    },
  };

  function saveDraft(toastIfRemote, opts) {
    const undoable = Boolean(opts && opts.undoable);
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(activeConfig));
    } catch {
      // ignore
    }
    if (ScheduleStore.isRemote()) {
      ScheduleStore.saveRemote(activeConfig).then((ok) => {
        if (ok && toastIfRemote) {
          showToast(toastIfRemote, { undoable });
        } else if (!ok) {
          hasDraft = true;
          syncDraftIndicators();
        }
      });
    } else {
      hasDraft = true;
      syncDraftIndicators();
    }
    recomputeAndRender();
    if (!modalBackdrop.hidden && currentModalStory != null) {
      openLessonModal(currentModalStory, false, true);
    }
  }

  function discardDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    activeConfig = getBaseConfig();
    hasDraft = false;
    syncDraftIndicators();
    recomputeAndRender();
    if (!schedulerBackdrop.hidden) renderScheduler();
    showToast("Local draft discarded — restored repo schedule.");
  }

  function syncDraftIndicators() {
    const isLive = ScheduleStore.isRemote();
    draftDot.hidden = !hasDraft || isLive;
    draftBanner.hidden = !hasDraft || isLive;
    if (liveSyncPill) liveSyncPill.hidden = !isLive;
    if (signoutWrap) signoutWrap.hidden = !isLive;
    if (schedulerFooterNote) {
      schedulerFooterNote.textContent = isLive
        ? "Live Sync is on — changes save automatically for all teachers."
        : "Local preview mode — download a backup file to save.";
    }
  }

  function getNoteForDate(isoDate) {
    if (!isoDate || !activeConfig.notes) return "";
    return activeConfig.notes[isoDate] || "";
  }

  function setNoteForDate(isoDate, text) {
    if (!isoDate) return;
    pushUndoSnapshot();
    if (!activeConfig.notes) activeConfig.notes = {};
    const clean = (text || "").trim();
    if (clean) {
      activeConfig.notes[isoDate] = clean;
    } else {
      delete activeConfig.notes[isoDate];
    }
    saveDraft(clean ? "Sunday note saved live!" : "Sunday note cleared.", { undoable: true });
  }

  function getAllKnownTeachers() {
    const set = new Set(activeConfig.teachersList || []);
    Object.values(activeConfig.roster || {}).forEach((r) => {
      if (r && r.all && r.all.toUpperCase() !== "TBA") set.add(r.all);
      if (r && r.k2 && r.k2.toUpperCase() !== "TBA") set.add(r.k2);
      if (r && r["36"] && r["36"].toUpperCase() !== "TBA") set.add(r["36"]);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  function getTeacherCounts(filterIsoDate) {
    const counts = new Map();
    const targetTerm = filterIsoDate ? getNswTerm(filterIsoDate) : null;
    const targetYear = filterIsoDate ? filterIsoDate.slice(0, 4) : null;
    computedTimeline.forEach((item) => {
      if (item.type === "blockout") return;
      if (targetYear && !item.date.startsWith(targetYear)) return;
      if (targetTerm && getNswTerm(item.date) !== targetTerm) return;
      const t = item.teachers || {};
      const names = isSplitMode() ? [t.k2, t["36"]] : [t.all];
      names.forEach((n) => {
        if (n && n.toUpperCase() !== "TBA") {
          const key = n.toLowerCase();
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });
    });
    return counts;
  }

  function isItemUnassigned(item) {
    if (!item || item.type === "blockout") return false;
    const t = item.teachers || {};
    if (!isSplitMode()) return !t.all || t.all.toUpperCase() === "TBA";
    if (activeAge === "k2") return !t.k2 || t.k2.toUpperCase() === "TBA";
    if (activeAge === "36") return !t["36"] || t["36"].toUpperCase() === "TBA";
    return (
      !t.k2 ||
      t.k2.toUpperCase() === "TBA" ||
      !t["36"] ||
      t["36"].toUpperCase() === "TBA"
    );
  }

  function formatTeachersLine(teachers) {
    const t = teachers || { all: "TBA", k2: "TBA", "36": "TBA" };
    if (!isSplitMode()) return `Teacher: ${t.all || "TBA"}`;
    if (activeAge === "k2") return `G1–2: ${t.k2 || "TBA"}`;
    if (activeAge === "36") return `G3–6: ${t["36"] || "TBA"}`;
    return `G1–2: ${t.k2 || "TBA"} | G3–6: ${t["36"] || "TBA"}`;
  }

  function buildSingleSundayShareText(lesson, isoDate, teachers) {
    const church = activeConfig.churchName || "Sunday School";
    const datePart = isoDate ? ` — ${formatDate(isoDate, true)}` : "";
    const shareUrl = `${window.location.origin}${window.location.pathname}${storyToHash(lesson.story)}`;
    const note = getNoteForDate(isoDate);
    const lines = [
      `*${church}${datePart}*`,
      `*${formatStoryPrefix(lesson.story)} ${lesson.title}* (${lesson.passage})`,
    ];
    if (isoDate) lines.push(formatTeachersLine(teachers));
    if (note) lines.push(`Note: ${note}`);
    lines.push(`Lesson & Printables: ${shareUrl}`);
    return lines.join("\n");
  }

  function copyTextToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => showToast("Could not copy automatically — please try again."));
    } else {
      showToast("Copy is supported in modern browsers.");
    }
  }

  function escapeIcsText(str) {
    return String(str || "")
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function downloadIcsEvents(entries, filename) {
    const teaching = (entries || []).filter((e) => e && e.date && e.lesson);
    if (!teaching.length) {
      showToast("No scheduled Sundays to add to calendar.");
      return;
    }
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const church = activeConfig.churchName || "Sunday School";
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const events = teaching.map((entry) => {
      const ymd = entry.date.replace(/-/g, "");
      const l = entry.lesson;
      const note = getNoteForDate(entry.date);
      const teacherLine = formatTeachersLine(entry.teachers);
      const descParts = [
        `${formatStoryPrefix(l.story)} ${l.title} (${l.passage})`,
        teacherLine,
      ];
      if (note) descParts.push(`Note: ${note}`);
      descParts.push(`Lesson & Printables: ${baseUrl}${storyToHash(l.story)}`);
      const uid = `hopeccc-${ymd}-${String(l.story).replace(/\s+/g, "-")}@sunday-school-hub`;
      return [
        "BEGIN:VEVENT",
        `UID:${uid}`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${ymd}T093000`,
        `DTEND:${ymd}T110000`,
        `SUMMARY:${escapeIcsText(`Sunday School: ${formatStoryBadge(l.story)} — ${l.title}`)}`,
        `DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`,
        `LOCATION:${escapeIcsText(church)}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT23H30M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcsText(`Prep reminder: ${formatStoryPrefix(l.story)} ${l.title}`)}`,
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    });

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//HopeCCC//Sunday School Hub//EN",
      "CALSCALE:GREGORIAN",
      ...events,
      "END:VCALENDAR",
      "",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast(
      teaching.length === 1
        ? "Calendar invite downloaded — open to add to your calendar!"
        : `Downloaded ${teaching.length} Sundays for your calendar!`
    );
  }

  function isSplitMode() {
    return activeConfig.teacherMode === "split";
  }

  function formatAgeLabel(label) {
    return String(label || "")
      .replace(/K–2/g, "G1–2")
      .replace(/K-2/g, "G1–2")
      .replace(/3–6/g, "G3–6")
      .replace(/3-6/g, "G3–6");
  }

  // ---------- Auto-Cascading Schedule Engine ----------

  const regularLessons = LESSONS.filter((l) => typeof l.story === "number").sort(
    (a, b) => a.story - b.story
  );
  const specialLessons = LESSONS.filter((l) => typeof l.story !== "number");

  let computedTimeline = [];
  let lessonScheduleMap = new Map();

  function computeSchedule(cfg) {
    const startIso = snapToSunday(cfg.startDate);
    const startStory = Math.max(1, Math.min(104, Number(cfg.startStory) || 1));

    const blockoutMap = new Map();
    (cfg.blockouts || []).forEach((b) => {
      if (b && b.date) blockoutMap.set(b.date, b);
    });

    const specialMap = new Map();
    (cfg.specials || []).forEach((s) => {
      if (s && s.date && s.story) specialMap.set(s.date, s);
    });

    const roster = cfg.roster || {};
    const queue = regularLessons.filter((l) => l.story >= startStory);

    const timeline = [];
    const scheduleMap = new Map();

    // Find the latest explicit blockout/special date so we don't cut off early
    let curDate = startIso;
    let qIdx = 0;
    let safety = 0;

    while (qIdx < queue.length && safety < 400) {
      safety++;
      const blockout = blockoutMap.get(curDate);
      const special = specialMap.get(curDate);
      const dayTeachers = {
        all: (roster[curDate] && (roster[curDate].all || roster[curDate].k2)) || "TBA",
        k2: (roster[curDate] && roster[curDate].k2) || "TBA",
        "36": (roster[curDate] && roster[curDate]["36"]) || "TBA",
      };

      if (blockout) {
        timeline.push({
          type: "blockout",
          date: curDate,
          label: blockout.label || "No Sunday School",
          category: blockout.type || "custom",
        });
      } else if (special) {
        const spLesson = specialLessons.find((l) => l.story === special.story);
        if (spLesson) {
          timeline.push({
            type: "special",
            date: curDate,
            lesson: spLesson,
            teachers: dayTeachers,
            pausesRegular: special.pausesRegular !== false,
          });
          scheduleMap.set(String(spLesson.story), {
            date: curDate,
            teachers: dayTeachers,
          });
        }
        if (special.pausesRegular === false) {
          const reg = queue[qIdx++];
          scheduleMap.set(String(reg.story), {
            date: curDate,
            teachers: dayTeachers,
          });
        }
      } else {
        const reg = queue[qIdx++];
        timeline.push({
          type: "lesson",
          date: curDate,
          lesson: reg,
          teachers: dayTeachers,
        });
        scheduleMap.set(String(reg.story), {
          date: curDate,
          teachers: dayTeachers,
        });
      }

      curDate = addDays(curDate, 7);
    }

    computedTimeline = timeline;
    lessonScheduleMap = scheduleMap;
  }

  function getLessonDate(lesson) {
    const entry = lessonScheduleMap.get(String(lesson.story));
    return entry ? entry.date : null;
  }

  function getLessonTeachers(lesson) {
    const entry = lessonScheduleMap.get(String(lesson.story));
    if (entry && entry.teachers) return entry.teachers;
    return lesson.teachers || { all: "TBA", k2: "TBA", "36": "TBA" };
  }

  function getNextSundayContext() {
    const today = getLocalIsoDate();
    const upcomingEntries = computedTimeline.filter((item) => item.date >= today);
    const nextTeaching =
      upcomingEntries.find((item) => item.type === "lesson" || item.type === "special") ||
      computedTimeline.find((item) => item.type === "lesson" || item.type === "special") ||
      null;

    // Check if the very next Sunday is a blockout before the next teaching Sunday
    const immediateBlockout =
      upcomingEntries.length && upcomingEntries[0].type === "blockout"
        ? upcomingEntries[0]
        : null;

    return { nextTeaching, immediateBlockout };
  }

  // ---------- File & Button Rendering ----------

  function normalizeFiles(files) {
    if (!files || !files.length) return [];
    const rank = (f) => {
      const l = (f.label || "").toLowerCase();
      if (l.includes("coloring")) return 1;
      if (l.includes("activity")) return 2;
      if (f.age === "k2") return 3;
      if (f.age === "36") return 4;
      return 5;
    };
    const sorted = [...files].sort((a, b) => rank(a) - rank(b));
    if (activeAge === "all") return sorted;
    return sorted.filter((f) => f.age === "all" || f.age === activeAge);
  }

  function renderTeacherChips(teachers, dateIso, storyTitle) {
    const chips = [];
    const makeChip = (groupKey, groupLabel) => {
      const name = (teachers && teachers[groupKey]) || "TBA";
      const isTba = name.toUpperCase() === "TBA";
      const prefix = groupLabel ? `<strong>${groupLabel}:</strong> ` : "";
      if (!dateIso) {
        return `<span class="teacher-chip${isTba ? " is-tba" : ""}">${prefix}${escapeHtml(name)}</span>`;
      }
      const display = isTba
        ? `${ICONS.plus}<span>${groupLabel ? `${groupLabel}: Assign` : "Assign teacher"}</span>`
        : `${prefix}<span>${escapeHtml(name)}</span><span class="teacher-chip-edit" aria-hidden="true">${ICONS.edit}</span>`;
      const actionLabel = isTba
        ? `Assign ${groupLabel || "teacher"} for ${formatDate(dateIso)}`
        : `Change ${groupLabel || "teacher"} (${name}) for ${formatDate(dateIso)}`;
      return `<button type="button" class="teacher-chip teacher-chip-btn${isTba ? " is-tba" : ""}" data-assign-date="${escapeHtml(dateIso)}" data-assign-group="${groupKey}" data-assign-title="${escapeHtml(storyTitle || "")}" aria-label="${escapeHtml(actionLabel)}">${display}</button>`;
    };

    if (!isSplitMode()) {
      chips.push(makeChip("all", ""));
    } else {
      if (activeAge === "all" || activeAge === "k2") chips.push(makeChip("k2", "G1–2"));
      if (activeAge === "all" || activeAge === "36") chips.push(makeChip("36", "G3–6"));
    }
    return chips.join("");
  }

  function bindTeacherChipButtons(rootEl) {
    rootEl.querySelectorAll(".teacher-chip-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openTeacherPicker(
          btn.dataset.assignDate,
          btn.dataset.assignGroup,
          btn.dataset.assignTitle
        );
      });
    });
  }

  function openTeacherPicker(isoDate, groupKey, storyTitle) {
    if (!isoDate) return;
    const groupLabel = groupKey === "all" ? "G1–6" : groupKey === "k2" ? "G1–2" : "G3–6";
    const currentRoster = (activeConfig.roster && activeConfig.roster[isoDate]) || {};
    const currentName =
      groupKey === "all"
        ? currentRoster.all || currentRoster.k2 || "TBA"
        : currentRoster[groupKey] || "TBA";
    const isAssigned = currentName.toUpperCase() !== "TBA";
    const teachers = activeConfig.teachersList || [];
    const termNum = getNswTerm(isoDate);
    const termCounts = getTeacherCounts(isoDate);

    const rosterButtons = teachers.length
      ? teachers
          .map((name) => {
            const selected = name.toLowerCase() === currentName.toLowerCase();
            const count = termCounts.get(name.toLowerCase()) || 0;
            return `<button type="button" class="picker-name-btn${selected ? " is-selected" : ""}" data-pick-name="${escapeHtml(name)}" title="${count} Sunday${count === 1 ? "" : "s"} in Term ${termNum}"><span>${escapeHtml(name)}</span><span class="picker-count">${count}</span></button>`;
          })
          .join("")
      : `<span style="font-size:0.83rem;color:var(--muted);">No regular teachers saved yet — type a name below and check "Also save to regular teacher roster" to build your list.</span>`;

    const syncNote = ScheduleStore.isRemote()
      ? "Syncs live for all teachers"
      : "Saves locally · ready for live sync on Cloudflare";

    teacherPickerContent.innerHTML = `
      <div class="teacher-picker-body">
        <h2 id="teacher-picker-title">Assign ${groupLabel} Teacher</h2>
        <p class="teacher-picker-sub">${formatDate(isoDate, true)}${storyTitle ? ` &bull; ${escapeHtml(storyTitle)}` : ""}</p>

        <div>
          <div class="picker-section-label">Regular Teachers${teachers.length && termNum ? ` (Term ${termNum} counts)` : ""}</div>
          <div class="picker-roster-grid">${rosterButtons}</div>
        </div>

        <form class="picker-guest-form" id="picker-guest-form">
          <div class="picker-section-label">Guest / New Teacher</div>
          <div class="picker-guest-row">
            <input type="text" id="picker-guest-input" placeholder="Enter teacher or guest name..." value="${isAssigned && !teachers.includes(currentName) ? escapeHtml(currentName) : ""}" autocomplete="off" />
            <button type="submit" class="btn btn-primary">Assign</button>
          </div>
          <label class="picker-checkbox">
            <input type="checkbox" id="picker-add-roster" ${!teachers.length ? "checked" : ""} />
            Also save to regular teacher roster
          </label>
        </form>

        <div class="picker-footer">
          <span>${syncNote}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            ${isAssigned ? `<button type="button" class="btn btn-sm btn-amber" id="picker-clear-btn">Clear (TBA)</button>` : ""}
            <button type="button" class="btn btn-sm" id="picker-done-btn">Close</button>
          </div>
        </div>
      </div>
    `;

    teacherPickerContent.querySelectorAll("[data-pick-name]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = btn.dataset.pickName;
        setTeacherForDate(isoDate, groupKey, picked);
        closeTeacherPicker();
        showToast(`${groupLabel} teacher set to ${picked} (${formatDate(isoDate)})`, { undoable: true });
      });
    });

    document.getElementById("picker-guest-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("picker-guest-input");
      const addToRoster = document.getElementById("picker-add-roster").checked;
      const name = input.value.trim();
      if (!name) return;

      pushUndoSnapshot();
      if (addToRoster && !activeConfig.teachersList.includes(name)) {
        activeConfig.teachersList.push(name);
        activeConfig.teachersList.sort();
      }
      setTeacherForDate(isoDate, groupKey, name, true);
      closeTeacherPicker();
      showToast(`${groupLabel} teacher set to ${name} (${formatDate(isoDate)})`, { undoable: true });
    });

    const clearBtn = document.getElementById("picker-clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        setTeacherForDate(isoDate, groupKey, "TBA");
        closeTeacherPicker();
        showToast(`Cleared ${groupLabel} teacher for ${formatDate(isoDate)}`, { undoable: true });
      });
    }

    const doneBtn = document.getElementById("picker-done-btn");
    if (doneBtn) doneBtn.addEventListener("click", closeTeacherPicker);

    teacherPickerBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    const guestInput = document.getElementById("picker-guest-input");
    if (guestInput && !teachers.length) guestInput.focus();
  }

  function closeTeacherPicker() {
    teacherPickerBackdrop.hidden = true;
    if (modalBackdrop.hidden && schedulerBackdrop.hidden) {
      document.body.style.overflow = "";
    }
  }

  function renderCompactTeachers(teachers) {
    const parts = [];
    if (!isSplitMode()) {
      const name = (teachers && teachers.all) || "TBA";
      const cls = name.toUpperCase() === "TBA" ? ' class="tba-tag"' : "";
      parts.push(`<span${cls}>Teacher: ${escapeHtml(name)}</span>`);
    } else {
      if (activeAge === "all" || activeAge === "k2") {
        const name = (teachers && teachers.k2) || "TBA";
        const cls = name.toUpperCase() === "TBA" ? ' class="tba-tag"' : "";
        parts.push(`<span${cls}>G1–2: ${escapeHtml(name)}</span>`);
      }
      if (activeAge === "all" || activeAge === "36") {
        const name = (teachers && teachers["36"]) || "TBA";
        const cls = name.toUpperCase() === "TBA" ? ' class="tba-tag"' : "";
        parts.push(`<span${cls}>G3–6: ${escapeHtml(name)}</span>`);
      }
    }
    return `<span class="compact-teachers">${parts.join("")}</span>`;
  }

  function renderActionButtons(lesson, options) {
    const opts = options || {};
    const officialUrl =
      lesson.officialUrl || `https://www.thebiggeststory.com/lesson/${lesson.story}/`;
    const videoUrl = getVideoUrl(lesson);

    let videoBtn = "";
    if (opts.inlinePlay && lesson.youtubeId) {
      videoBtn = `<button type="button" class="btn" id="modal-play-inline-btn">${ICONS.play} Play Video</button>`;
    } else if (opts.heroPlay && lesson.youtubeId) {
      videoBtn = `<button type="button" class="btn" id="hero-watch-btn">${ICONS.play} Play Video</button>`;
    } else {
      videoBtn = `<a class="btn" href="${videoUrl}" target="_blank" rel="noopener">${ICONS.play} Watch Video</a>`;
    }

    const extraBtns = [];
    if (opts.heroShare) {
      extraBtns.push(
        `<button type="button" class="btn" id="hero-share-btn" title="Copy this Sunday's details for WhatsApp">${ICONS.share} Share</button>`
      );
    }
    if (opts.calendarDate) {
      extraBtns.push(
        `<button type="button" class="btn" id="modal-calendar-btn" title="Download calendar invite (.ics)">${ICONS.calendar} Calendar</button>`
      );
    }
    if (opts.inlinePlay && lesson.youtubeId) {
      extraBtns.push(
        `<a class="btn btn-sm" href="${videoUrl}" target="_blank" rel="noopener" title="Open on YouTube">YouTube ${ICONS.external}</a>`
      );
    }

    return `
      <a class="btn btn-primary" href="${officialUrl}" target="_blank" rel="noopener">${ICONS.book} Open Lesson</a>
      ${videoBtn}
      ${extraBtns.join("")}
    `;
  }

  // ---------- In-Browser PDF Merging (Lazy-loaded pdf-lib) ----------

  let pdfLibPromise = null;

  function loadPdfLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    if (pdfLibPromise) return pdfLibPromise;
    pdfLibPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/pdf-lib.min.js";
      s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(new Error("PDFLib failed to initialize")));
      s.onerror = () => {
        pdfLibPromise = null;
        reject(new Error("Could not load PDF combiner"));
      };
      document.head.appendChild(s);
    });
    return pdfLibPromise;
  }

  function findLessonPdf(lesson, kind) {
    if (!lesson || !lesson.files) return null;
    const kw = kind === "coloring" ? "coloring" : "activity";
    return lesson.files.find((f) => (f.label || "").toLowerCase().includes(kw)) || null;
  }

  async function mergeAndDownloadPdfs(paths, filename, onProgress) {
    const PDFLib = await loadPdfLib();
    const merged = await PDFLib.PDFDocument.create();
    let added = 0;

    for (let i = 0; i < paths.length; i++) {
      if (onProgress) onProgress(i + 1, paths.length);
      const res = await fetch(paths[i]);
      if (!res.ok) {
        throw new Error(`Could not load PDF (${res.status})`);
      }
      const bytes = await res.arrayBuffer();
      const src = await PDFLib.PDFDocument.load(bytes);
      const pageIndices = src.getPageIndices();
      const copied = await merged.copyPages(src, pageIndices);
      copied.forEach((p) => merged.addPage(p));
      added++;
    }

    if (!added) throw new Error("No PDFs found to combine.");
    const outBytes = await merged.save();
    const blob = new Blob([outBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function bindLessonPackButtons(rootEl) {
    rootEl.querySelectorAll(".printable-pack-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const storyId = btn.dataset.packStory;
        const lesson = LESSONS.find((l) => String(l.story) === String(storyId));
        if (!lesson) return;
        const col = findLessonPdf(lesson, "coloring");
        const act = findLessonPdf(lesson, "activity");
        if (!col || !act) return;

        const origHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:7px;">${ICONS.pdf}<span>Building 2-page PDF...</span></span>`;
        try {
          const slug = String(lesson.story).replace(/\s+/g, "_");
          await mergeAndDownloadPdfs(
            [col.path, act.path],
            `Story_${slug}_Coloring_and_Activity.pdf`
          );
          showToast(`Downloaded 2-page PDF for ${formatStoryBadge(lesson.story)}!`);
        } catch {
          showToast("PDFs are only downloadable on your private Cloudflare site.");
        } finally {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
      });
    });
  }

  function openTermPackModal(visibleItems) {
    const teachingItems = (visibleItems || []).filter(
      (i) => i.type === "lesson" || i.type === "special"
    );
    if (!teachingItems.length) {
      showToast("No lessons in the current view to combine.");
      return;
    }

    const labelParts = [];
    if (scheduleTermFilter !== "all") labelParts.push(`Term ${scheduleTermFilter}`);
    if (scheduleYearFilter !== "all") labelParts.push(scheduleYearFilter);
    if (!labelParts.length) labelParts.push("Current View");
    const packTitle = labelParts.join(" ");
    const filePrefix = `HopeCCC_${packTitle.replace(/\s+/g, "_")}`;

    // Cap to 15 lessons if someone clicks it on "All Terms" so they don't accidentally merge 104 PDFs
    const capped = teachingItems.length > 16 ? teachingItems.slice(0, 12) : teachingItems;
    const capNote =
      teachingItems.length > 16
        ? `Tip: Select a specific Term (Term 1–4) first — currently using the next ${capped.length} lessons.`
        : `${capped.length} lesson${capped.length === 1 ? "" : "s"} (${formatDate(capped[0].date)} – ${formatDate(capped[capped.length - 1].date)})`;

    termPackContent.innerHTML = `
      <div class="teacher-picker-body">
        <h2 id="term-pack-title">Download PDF Pack</h2>
        <p class="teacher-picker-sub">${escapeHtml(packTitle)} &bull; ${escapeHtml(capNote)}</p>

        <div class="pack-options-list">
          <button type="button" class="pack-option-btn" data-pack-kind="combined">
            <div>
              <span class="pack-option-title">Coloring + Activity Combined</span>
              <span class="pack-option-desc">Alternates Coloring &amp; Activity pages for each lesson (great for double-sided printing)</span>
            </div>
            ${ICONS.pdf}
          </button>
          <button type="button" class="pack-option-btn" data-pack-kind="coloring">
            <div>
              <span class="pack-option-title">All Coloring Pages (G1–2)</span>
              <span class="pack-option-desc">Every Coloring Page for this term in one PDF</span>
            </div>
            ${ICONS.pdf}
          </button>
          <button type="button" class="pack-option-btn" data-pack-kind="activity">
            <div>
              <span class="pack-option-title">All Activity Pages (G3–6)</span>
              <span class="pack-option-desc">Every Activity Page for this term in one PDF</span>
            </div>
            ${ICONS.pdf}
          </button>
        </div>

        <div class="pack-status" id="term-pack-status" role="status"></div>
      </div>
    `;

    const statusEl = document.getElementById("term-pack-status");
    const allBtns = termPackContent.querySelectorAll(".pack-option-btn");

    allBtns.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const kind = btn.dataset.packKind;
        const paths = [];
        capped.forEach((item) => {
          const col = findLessonPdf(item.lesson, "coloring");
          const act = findLessonPdf(item.lesson, "activity");
          if (kind === "coloring" && col) paths.push(col.path);
          else if (kind === "activity" && act) paths.push(act.path);
          else if (kind === "combined") {
            if (col) paths.push(col.path);
            if (act) paths.push(act.path);
          }
        });

        if (!paths.length) {
          statusEl.textContent = "No matching PDFs found in this term.";
          return;
        }

        allBtns.forEach((b) => (b.disabled = true));
        statusEl.textContent = "Preparing PDF combiner...";
        try {
          const suffix =
            kind === "coloring"
              ? "Coloring_Pages"
              : kind === "activity"
              ? "Activity_Pages"
              : "Coloring_and_Activity";
          await mergeAndDownloadPdfs(
            paths,
            `${filePrefix}_${suffix}.pdf`,
            (done, total) => {
              statusEl.textContent = `Combining pages (${done} of ${total})...`;
            }
          );
          statusEl.textContent = "Done! Your combined PDF has downloaded.";
          showToast(`Downloaded ${packTitle} PDF Pack!`);
        } catch {
          statusEl.textContent = "Could not combine PDFs — make sure you're on your Cloudflare site.";
        } finally {
          allBtns.forEach((b) => (b.disabled = false));
        }
      });
    });

    termPackBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeTermPackModal() {
    termPackBackdrop.hidden = true;
    if (modalBackdrop.hidden && schedulerBackdrop.hidden && teacherPickerBackdrop.hidden) {
      document.body.style.overflow = "";
    }
  }

  function renderPrintablesBlock(lesson) {
    const localFiles = normalizeFiles(lesson.files);
    const hasBoth =
      Boolean(findLessonPdf(lesson, "coloring")) &&
      Boolean(findLessonPdf(lesson, "activity"));
    if (!localFiles.length && !hasBoth) return "";

    const links = localFiles
      .map(
        (f) =>
          `<a class="printable-link" href="${f.path}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(formatAgeLabel(f.label))}</span></a>`
      )
      .join("");

    const packBtn = hasBoth
      ? `<button type="button" class="printable-link printable-pack-btn" data-pack-story="${escapeHtml(lesson.story)}">
           <span class="printable-pack-main">
             ${ICONS.pdf}
             <span class="printable-pack-text">
               <span class="printable-pack-title">Coloring + Activity Pack</span>
               <span class="printable-pack-sub">Combined for double-sided printing</span>
             </span>
           </span>
           <span class="printable-pack-badge">2-page PDF</span>
         </button>`
      : "";

    return `
      <div class="printables-block">
        <div class="printables-label">Printables (PDF)</div>
        <div class="printables-grid">${packBtn}${links}</div>
      </div>
    `;
  }

  function renderExtras(lesson) {
    if (!lesson.extras || !lesson.extras.length) return "";
    const links = lesson.extras
      .map(
        (e) =>
          `<a class="printable-link" href="${e.path}" target="_blank" rel="noopener">${ICONS.pdf}<span>${escapeHtml(e.label)}</span></a>`
      )
      .join("");
    return `
      <details class="extra-resources">
        <summary>Extra classroom printables (${lesson.extras.length})</summary>
        <div class="printables-grid" style="margin-top: 8px;">${links}</div>
      </details>
    `;
  }

  // ---------- Up Next Hero ----------

  function renderUpNext() {
    const { nextTeaching, immediateBlockout } = getNextSundayContext();
    if (!nextTeaching) return;
    const next = nextTeaching.lesson;
    const teachers = nextTeaching.teachers;
    const note = getNoteForDate(nextTeaching.date);

    const noticeHtml = immediateBlockout
      ? `<div class="hero-notice">No Sunday School on ${formatDate(immediateBlockout.date)} (${escapeHtml(immediateBlockout.label)}) — next lesson:</div>`
      : "";

    upNextEl.innerHTML = `
      <div class="hero-body">
        ${noticeHtml}
        <div class="hero-top-meta">
          <span class="hero-badge">Up Next &bull; ${formatDate(nextTeaching.date)}</span>
          <div class="teachers">${renderTeacherChips(teachers, nextTeaching.date, `${formatStoryBadge(next.story)}: ${next.title}`)}</div>
        </div>
        <h2 class="hero-title">${formatStoryPrefix(next.story)} ${escapeHtml(next.title)}</h2>
        <p class="hero-meta">${escapeHtml(next.passage)} &bull; ${escapeHtml(next.volume)}</p>
        ${note ? `<div class="sunday-note-badge">${ICONS.note} ${escapeHtml(note)}</div>` : ""}
        <div class="actions">
          ${renderActionButtons(next, { heroPlay: true, heroShare: true })}
        </div>
        ${renderPrintablesBlock(next)}
      </div>
      ${
        next.youtubeId
          ? `<button type="button" class="hero-art" id="hero-play-btn" aria-label="Play video for ${escapeHtml(formatStoryBadge(next.story))}: ${escapeHtml(next.title)}">
               <img ${getThumbAttrs(next.youtubeId, `${formatStoryBadge(next.story)}: ${next.title}`, false)} />
               <span class="hero-play-cue" aria-hidden="true">${ICONS.play} Play Video</span>
             </button>`
          : ""
      }
    `;

    const heroPlayBtn = document.getElementById("hero-play-btn");
    if (heroPlayBtn) {
      heroPlayBtn.addEventListener("click", () => openLessonModal(next.story, true));
    }
    const heroWatchBtn = document.getElementById("hero-watch-btn");
    if (heroWatchBtn) {
      heroWatchBtn.addEventListener("click", () => openLessonModal(next.story, true));
    }
    const heroShareBtn = document.getElementById("hero-share-btn");
    if (heroShareBtn) {
      heroShareBtn.addEventListener("click", () => {
        const text = buildSingleSundayShareText(next, nextTeaching.date, teachers);
        copyTextToClipboard(text, "Sunday details copied — ready to paste into WhatsApp!");
      });
    }
    bindTeacherChipButtons(upNextEl);
    bindLessonPackButtons(upNextEl);
  }

  // ---------- Lesson Detail Modal ----------

  function openLessonModal(storyNum, autoPlayVideo, preserveMedia) {
    const l = LESSONS.find((item) => String(item.story) === String(storyNum));
    if (!l) return;
    currentModalStory = l.story;

    const scheduledDate = getLessonDate(l);
    const teachers = getLessonTeachers(l);
    const isSpecial = typeof l.story !== "number";
    const note = getNoteForDate(scheduledDate);

    // Determine previous / next lessons: follow actual calendar order when scheduled, else curriculum order
    let prevLesson = null;
    let nextLessonNav = null;
    const scheduledTeaching = computedTimeline.filter((i) => i.type === "lesson" || i.type === "special");
    const schedIdx = scheduledTeaching.findIndex((i) => String(i.lesson.story) === String(l.story));
    if (schedIdx >= 0) {
      prevLesson = schedIdx > 0 ? scheduledTeaching[schedIdx - 1].lesson : null;
      nextLessonNav = schedIdx < scheduledTeaching.length - 1 ? scheduledTeaching[schedIdx + 1].lesson : null;
    } else {
      const lessonIdx = LESSONS.findIndex((item) => String(item.story) === String(l.story));
      prevLesson = lessonIdx > 0 ? LESSONS[lessonIdx - 1] : null;
      nextLessonNav = lessonIdx >= 0 && lessonIdx < LESSONS.length - 1 ? LESSONS[lessonIdx + 1] : null;
    }

    const existingIframe = preserveMedia && modalContent.querySelector("iframe");
    const mediaHtml = existingIframe
      ? existingIframe.parentElement.outerHTML
      : l.youtubeId
      ? autoPlayVideo
        ? `<div class="modal-video-wrap">
             <iframe
               src="https://www.youtube-nocookie.com/embed/${l.youtubeId}?autoplay=1&rel=0"
               title="${escapeHtml(l.title)}"
               allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
               allowfullscreen
             ></iframe>
           </div>`
        : `<button type="button" class="card-thumb" id="modal-thumb-play" aria-label="Play video for ${escapeHtml(formatStoryBadge(l.story))}: ${escapeHtml(l.title)}">
             <img ${getThumbAttrs(l.youtubeId, `${formatStoryBadge(l.story)}: ${l.title}`, false)} />
             <span class="modal-thumb-cue" aria-hidden="true">${ICONS.play} Play Video</span>
           </button>`
      : "";

    modalContent.innerHTML = `
      <div class="modal-scroll">
        <div id="modal-media-slot">${mediaHtml}</div>
        <div class="modal-body">
          <div class="lesson-top">
            <span class="story-pill${isSpecial ? " special-pill" : ""}">${escapeHtml(formatStoryBadge(l.story))}</span>
            <span>${escapeHtml(l.volume)} &bull; ${scheduledDate ? formatDate(scheduledDate, true) : "Unscheduled"}</span>
          </div>
          <h2 id="modal-title">${escapeHtml(l.title)}</h2>
          <p class="passage">${escapeHtml(l.passage)}</p>
          <div class="teachers">
            ${renderTeacherChips(teachers, scheduledDate, `${formatStoryBadge(l.story)}: ${l.title}`)}
          </div>
          <div class="actions" style="align-items:center;">
            ${renderActionButtons(l, { inlinePlay: true, calendarDate: scheduledDate })}
          </div>
          ${renderPrintablesBlock(l)}
          ${renderExtras(l)}
          ${
            scheduledDate
              ? `<form class="modal-note-box" id="modal-note-form">
                   <label for="modal-note-input">${ICONS.note} Sunday Note</label>
                   <div class="modal-note-row">
                     <input type="text" id="modal-note-input" placeholder="e.g. Bring scissors & glue, or room change..." value="${escapeHtml(note)}" maxlength="240" />
                     <button type="submit" class="btn btn-sm" id="modal-note-save-btn" disabled>Save</button>
                   </div>
                 </form>`
              : ""
          }
        </div>
      </div>
      <div class="modal-footer-bar">
        <div class="modal-nav-group">
          <button type="button" class="btn btn-sm" id="modal-prev-btn"${prevLesson ? "" : " disabled"}>&larr; Prev</button>
          <button type="button" class="btn btn-sm" id="modal-next-btn"${nextLessonNav ? "" : " disabled"}>Next &rarr;</button>
        </div>
        <div class="modal-share-group">
          <button type="button" class="btn btn-sm" id="modal-share-sunday-btn" title="Copy Sunday details for WhatsApp">${ICONS.share} Share</button>
          <button type="button" class="btn btn-sm" id="modal-copy-link-btn">${ICONS.copy} Link</button>
        </div>
      </div>
    `;

    const activateInlinePlayer = () => {
      if (!l.youtubeId) return;
      const slot = document.getElementById("modal-media-slot");
      if (!slot) return;
      slot.innerHTML = `
        <div class="modal-video-wrap">
          <iframe
            src="https://www.youtube-nocookie.com/embed/${l.youtubeId}?autoplay=1&rel=0"
            title="${escapeHtml(l.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
      `;
    };

    const thumbPlay = document.getElementById("modal-thumb-play");
    if (thumbPlay) thumbPlay.addEventListener("click", activateInlinePlayer);

    const inlinePlayBtn = document.getElementById("modal-play-inline-btn");
    if (inlinePlayBtn) inlinePlayBtn.addEventListener("click", activateInlinePlayer);

    const calendarBtn = document.getElementById("modal-calendar-btn");
    if (calendarBtn && scheduledDate) {
      calendarBtn.addEventListener("click", () => {
        const slug = String(l.story).replace(/\s+/g, "_");
        downloadIcsEvents(
          [{ date: scheduledDate, lesson: l, teachers }],
          `HopeCCC_Story_${slug}_${scheduledDate}.ics`
        );
      });
    }

    const shareSundayBtn = document.getElementById("modal-share-sunday-btn");
    if (shareSundayBtn) {
      shareSundayBtn.addEventListener("click", () => {
        const text = buildSingleSundayShareText(l, scheduledDate, teachers);
        copyTextToClipboard(text, "Sunday details copied — ready to paste into WhatsApp!");
      });
    }

    const copyLinkBtn = document.getElementById("modal-copy-link-btn");
    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", () => {
        const shareUrl = `${window.location.origin}${window.location.pathname}${storyToHash(l.story)}`;
        copyTextToClipboard(shareUrl, "Lesson link copied!");
      });
    }

    const noteForm = document.getElementById("modal-note-form");
    const noteInput = document.getElementById("modal-note-input");
    const noteSaveBtn = document.getElementById("modal-note-save-btn");
    if (noteInput && noteSaveBtn) {
      noteInput.addEventListener("input", () => {
        const dirty = noteInput.value.trim() !== (note || "").trim();
        noteSaveBtn.disabled = !dirty;
        noteSaveBtn.classList.toggle("btn-primary", dirty);
      });
    }
    if (noteForm && scheduledDate) {
      noteForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = noteInput.value;
        setNoteForDate(scheduledDate, val);
        if (!ScheduleStore.isRemote()) {
          showToast(val.trim() ? "Sunday note saved!" : "Sunday note cleared.", { undoable: true });
        }
      });
    }

    const prevBtn = document.getElementById("modal-prev-btn");
    if (prevBtn && prevLesson) {
      prevBtn.addEventListener("click", () => openLessonModal(prevLesson.story, false));
    }
    const nextBtn = document.getElementById("modal-next-btn");
    if (nextBtn && nextLessonNav) {
      nextBtn.addEventListener("click", () => openLessonModal(nextLessonNav.story, false));
    }

    bindTeacherChipButtons(modalContent);
    bindLessonPackButtons(modalContent);

    const hash = storyToHash(l.story);
    if (window.location.hash !== hash) {
      history.replaceState(null, "", hash);
    }

    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    if (!preserveMedia) modalCloseBtn.focus();
  }

  function closeLessonModal() {
    currentModalStory = null;
    modalBackdrop.hidden = true;
    modalContent.innerHTML = ""; // stops any playing iframe
    if (schedulerBackdrop.hidden && teacherPickerBackdrop.hidden) {
      document.body.style.overflow = "";
    }
    if (window.location.hash.startsWith("#story-")) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }

  // ---------- Main List & Chronological Schedule View ----------

  function buildWhatsAppRosterText(items) {
    const headingParts = [activeConfig.churchName || "Sunday School"];
    if (scheduleTermFilter !== "all") headingParts.push(`Term ${scheduleTermFilter}`);
    if (scheduleYearFilter !== "all") headingParts.push(scheduleYearFilter);
    if (scheduleTeacherFilter !== "all") headingParts.push(`(${scheduleTeacherFilter})`);

    const lines = [`*${headingParts.join(" — ")}*`, ""];
    items.forEach((item) => {
      if (item.type === "blockout") {
        lines.push(`• ${formatDate(item.date)} — *No Sunday School* (${item.label})`);
        return;
      }
      const l = item.lesson;
      const t = item.teachers;
      const note = getNoteForDate(item.date);
      const tText = !isSplitMode()
        ? `Teacher: ${t.all || "TBA"}`
        : activeAge === "k2"
        ? `G1–2: ${t.k2}`
        : activeAge === "36"
        ? `G3–6: ${t["36"]}`
        : `G1–2: ${t.k2} | G3–6: ${t["36"]}`;
      let line = `• ${formatDate(item.date)} — ${formatStoryBadge(l.story)}: ${l.title} (${tText})`;
      if (note) line += ` — Note: ${note}`;
      lines.push(line);
    });
    return lines.join("\n");
  }

  function renderScheduleView() {
    const q = searchQuery.trim().toLowerCase();
    const today = getLocalIsoDate();
    const { nextTeaching } = getNextSundayContext();
    const allYears = Array.from(new Set(computedTimeline.map((i) => i.date.slice(0, 4)))).sort();
    const allTeachers = getAllKnownTeachers();

    if (scheduleTeacherFilter !== "all" && !allTeachers.includes(scheduleTeacherFilter)) {
      scheduleTeacherFilter = "all";
    }
    if (scheduleYearFilter !== "all" && !allYears.includes(scheduleYearFilter)) {
      scheduleYearFilter = "all";
    }

    let items = computedTimeline;
    if (scheduleScope === "upcoming" && scheduleTermFilter === "all" && scheduleYearFilter === "all" && !q) {
      items = items.filter((item) => item.date >= today);
      if (!items.length) items = computedTimeline.slice(-12);
    }

    if (scheduleYearFilter !== "all") {
      items = items.filter((item) => item.date.startsWith(scheduleYearFilter));
    }

    if (scheduleTermFilter !== "all") {
      items = items.filter((item) => getNswTerm(item.date) === scheduleTermFilter);
    }

    const tbaCountInPeriod = items.filter(isItemUnassigned).length;
    if (scheduleOnlyTba && tbaCountInPeriod === 0) {
      scheduleOnlyTba = false;
    }

    if (scheduleTeacherFilter !== "all") {
      const target = scheduleTeacherFilter.toLowerCase();
      items = items.filter((item) => {
        if (item.type === "blockout") return false;
        const t = item.teachers || {};
        return (
          (t.all && t.all.toLowerCase() === target) ||
          (t.k2 && t.k2.toLowerCase() === target) ||
          (t["36"] && t["36"].toLowerCase() === target)
        );
      });
    }

    if (scheduleOnlyTba) {
      items = items.filter(isItemUnassigned);
    }

    if (q) {
      items = items.filter((item) => {
        const note = getNoteForDate(item.date);
        if (item.type === "blockout") {
          return (
            item.label.toLowerCase().includes(q) ||
            formatDate(item.date, true).toLowerCase().includes(q) ||
            "holiday blockout".includes(q)
          );
        }
        const l = item.lesson;
        const t = item.teachers;
        const haystack = [
          formatStoryBadge(l.story),
          l.title,
          l.passage,
          l.volume,
          getStoryKeywords(l.story),
          formatDate(item.date, true),
          t.all,
          t.k2,
          t["36"],
          note,
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    listEl.classList.remove("compact-grid");
    listEl.classList.add("schedule-list");

    const teacherOptions = allTeachers
      .map(
        (name) =>
          `<option value="${escapeHtml(name)}"${scheduleTeacherFilter === name ? " selected" : ""}>My Sundays: ${escapeHtml(name)}</option>`
      )
      .join("");

    const yearOptions = allYears
      .map(
        (y) =>
          `<option value="${y}"${scheduleYearFilter === y ? " selected" : ""}>${y}</option>`
      )
      .join("");

    const showCalendarAction =
      scheduleTeacherFilter !== "all" || scheduleTermFilter !== "all";

    const toolbarHtml = `
      <div class="schedule-toolbar">
        <div class="schedule-filter-group">
          <div class="term-pills-wrap">
            <div class="view-toggle" role="group" aria-label="Jump to school term">
              <button type="button" class="view-btn${scheduleTermFilter === "all" ? " active" : ""}" data-term="all">${scheduleScope === "upcoming" && scheduleYearFilter === "all" ? "Upcoming" : "All Terms"}</button>
              <button type="button" class="view-btn${scheduleTermFilter === "1" ? " active" : ""}" data-term="1">Term 1</button>
              <button type="button" class="view-btn${scheduleTermFilter === "2" ? " active" : ""}" data-term="2">Term 2</button>
              <button type="button" class="view-btn${scheduleTermFilter === "3" ? " active" : ""}" data-term="3">Term 3</button>
              <button type="button" class="view-btn${scheduleTermFilter === "4" ? " active" : ""}" data-term="4">Term 4</button>
            </div>
          </div>
          ${
            allYears.length > 1
              ? `<select class="schedule-select" id="schedule-year-select" aria-label="Filter by year">
                   <option value="all"${scheduleYearFilter === "all" ? " selected" : ""}>All Years</option>
                   ${yearOptions}
                 </select>`
              : ""
          }
          <select class="schedule-select" id="schedule-teacher-select" aria-label="Filter by teacher">
            <option value="all"${scheduleTeacherFilter === "all" ? " selected" : ""}>All Teachers</option>
            ${teacherOptions}
          </select>
          ${
            tbaCountInPeriod > 0 && scheduleTeacherFilter === "all"
              ? `<button type="button" class="tba-gap-pill${scheduleOnlyTba ? " active" : ""}" id="toggle-tba-filter-btn" aria-pressed="${scheduleOnlyTba}" title="Show only Sundays that still need a teacher">${tbaCountInPeriod} unassigned</button>`
              : ""
          }
          ${
            scheduleTeacherFilter !== "all"
              ? `<button type="button" class="active-filter-chip" id="clear-teacher-filter-btn" title="Clear teacher filter">${escapeHtml(scheduleTeacherFilter)} &times;</button>`
              : ""
          }
        </div>
        <div class="schedule-actions-group">
          <button type="button" class="btn btn-sm" id="term-pdf-pack-btn" title="Download combined PDFs for this view">${ICONS.pdf} <span>PDF Pack</span></button>
          <button type="button" class="btn btn-sm" id="copy-whatsapp-btn" title="Copy visible roster for WhatsApp">${ICONS.copy} <span>WhatsApp</span></button>
          ${
            showCalendarAction
              ? `<button type="button" class="btn btn-sm" id="export-ics-btn" title="Download calendar events (.ics)">${ICONS.calendar} <span>Calendar</span></button>`
              : ""
          }
          <button type="button" class="btn btn-sm" id="print-roster-btn" title="Print a clean 1-page roster">${ICONS.print} <span>Print</span></button>
        </div>
      </div>
    `;

    if (!items.length) {
      listEl.innerHTML = `${toolbarHtml}<div class="empty-state">${
        scheduleTeacherFilter !== "all"
          ? `No Sundays assigned to ${escapeHtml(scheduleTeacherFilter)} in this view yet.`
          : `No scheduled Sundays match your current filter.`
      }</div>`;
      bindScheduleViewControls(items);
      return;
    }

    // Group consecutive identical blockout Sundays into a single calm expandable strip
    const groupedEntries = [];
    items.forEach((item) => {
      const prev = groupedEntries[groupedEntries.length - 1];
      if (
        item.type === "blockout" &&
        prev &&
        prev.type === "blockout-group" &&
        prev.label === item.label
      ) {
        prev.items.push(item);
      } else if (item.type === "blockout") {
        groupedEntries.push({
          type: "blockout-group",
          label: item.label,
          items: [item],
        });
      } else {
        groupedEntries.push(item);
      }
    });

    let currentMonth = "";
    const rowsHtml = groupedEntries
      .map((entry) => {
        const firstDate = entry.type === "blockout-group" ? entry.items[0].date : entry.date;
        const monthHeading = formatMonthYear(firstDate);
        let headingHtml = "";
        if (monthHeading !== currentMonth) {
          currentMonth = monthHeading;
          const termNum = getNswTerm(firstDate);
          headingHtml = `<h3 class="schedule-month-heading"><span>${escapeHtml(monthHeading)}</span>${termNum ? `<span class="schedule-month-term">Term ${termNum}</span>` : ""}</h3>`;
        }

        if (entry.type === "blockout-group") {
          const count = entry.items.length;
          if (count === 1) {
            const b = entry.items[0];
            return `
              ${headingHtml}
              <div class="schedule-blockout-row">
                <div class="schedule-blockout-left">
                  <span class="schedule-blockout-date">${formatDate(b.date)}</span>
                  <span class="schedule-blockout-badge">No Sunday School</span>
                  <strong>${escapeHtml(b.label)}</strong>
                </div>
                <span style="font-size:0.78rem;">Curriculum pauses &amp; resumes next week</span>
              </div>
            `;
          }
          const rangeLabel = `${formatShortDate(entry.items[0].date)} – ${formatShortDate(entry.items[count - 1].date)}`;
          const pillsHtml = entry.items
            .map((b) => `<span class="schedule-holiday-date-pill">${formatDate(b.date)}</span>`)
            .join("");
          return `
            ${headingHtml}
            <details class="schedule-holiday-group">
              <summary class="schedule-holiday-summary">
                <div class="schedule-blockout-left">
                  <span class="schedule-blockout-date">${escapeHtml(rangeLabel)}</span>
                  <span class="schedule-blockout-badge">${count} Sundays</span>
                  <strong>${escapeHtml(entry.label)}</strong>
                </div>
                <span class="schedule-holiday-meta">
                  <span>Curriculum pauses</span>
                  <span class="schedule-holiday-chevron" aria-hidden="true">${ICONS.chevron}</span>
                </span>
              </summary>
              <div class="schedule-holiday-dates">${pillsHtml}</div>
            </details>
          `;
        }

        const item = entry;
        const l = item.lesson;
        const note = getNoteForDate(item.date);
        const isNext = nextTeaching && nextTeaching.date === item.date && nextTeaching.lesson.story === l.story;
        const isPast = item.date < today;
        const isSpecial = item.type === "special";

        return `
          ${headingHtml}
          <article class="schedule-row${isNext ? " is-next" : ""}${isPast ? " is-past" : ""}" data-story="${escapeHtml(l.story)}">
            <div class="schedule-date-col">
              <span class="schedule-date-main">${formatDate(item.date)}</span>
              <span class="schedule-date-sub">${isNext ? "Up Next" : isPast ? "Completed" : `Term ${getNswTerm(item.date)}`}</span>
            </div>
            <div class="schedule-row-thumb">
              ${l.youtubeId ? `<img ${getThumbAttrs(l.youtubeId, l.title, true)} />` : ""}
            </div>
            <div class="schedule-info-col">
              <div class="schedule-info-title">
                <span class="story-pill${isSpecial ? " special-pill" : ""}">${escapeHtml(formatStoryBadge(l.story))}</span>
                <button type="button" class="schedule-row-trigger" data-open-story="${escapeHtml(l.story)}">${escapeHtml(l.title)}</button>
              </div>
              <div class="schedule-info-meta">${escapeHtml(l.passage)} &bull; ${escapeHtml(l.volume)}</div>
              ${note ? `<div class="sunday-note-badge">${ICONS.note} ${escapeHtml(note)}</div>` : ""}
            </div>
            <div class="schedule-teachers-col">
              ${renderTeacherChips(item.teachers, item.date, `${formatStoryBadge(l.story)}: ${l.title}`)}
            </div>
          </article>
        `;
      })
      .join("");

    listEl.innerHTML = toolbarHtml + rowsHtml;
    bindScheduleViewControls(items);
  }

  function bindScheduleViewControls(visibleItems) {
    listEl.querySelectorAll("[data-term]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = btn.dataset.term;
        scheduleTermFilter = chosen;
        if (chosen !== "all" && scheduleYearFilter === "all") {
          const firstYear = computedTimeline[0] ? computedTimeline[0].date.slice(0, 4) : "all";
          scheduleYearFilter = firstYear;
        }
        renderList();
      });
    });

    const yearSelect = document.getElementById("schedule-year-select");
    if (yearSelect) {
      yearSelect.addEventListener("change", (e) => {
        scheduleYearFilter = e.target.value;
        renderList();
      });
    }

    const teacherSelect = document.getElementById("schedule-teacher-select");
    if (teacherSelect) {
      teacherSelect.addEventListener("change", (e) => {
        scheduleTeacherFilter = e.target.value;
        if (scheduleTeacherFilter !== "all") scheduleOnlyTba = false;
        renderList();
      });
    }

    const tbaBtn = document.getElementById("toggle-tba-filter-btn");
    if (tbaBtn) {
      tbaBtn.addEventListener("click", () => {
        scheduleOnlyTba = !scheduleOnlyTba;
        renderList();
      });
    }

    const clearTeacherBtn = document.getElementById("clear-teacher-filter-btn");
    if (clearTeacherBtn) {
      clearTeacherBtn.addEventListener("click", () => {
        scheduleTeacherFilter = "all";
        renderList();
      });
    }

    const termPackBtn = document.getElementById("term-pdf-pack-btn");
    if (termPackBtn) {
      termPackBtn.addEventListener("click", () => openTermPackModal(visibleItems || []));
    }

    const whatsappBtn = document.getElementById("copy-whatsapp-btn");
    if (whatsappBtn) {
      whatsappBtn.addEventListener("click", () => {
        const text = buildWhatsAppRosterText(visibleItems || []);
        copyTextToClipboard(text, "Roster copied — ready to paste into WhatsApp!");
      });
    }

    const icsBtn = document.getElementById("export-ics-btn");
    if (icsBtn) {
      icsBtn.addEventListener("click", () => {
        const teaching = (visibleItems || []).filter((i) => i.type === "lesson" || i.type === "special");
        const parts = ["HopeCCC"];
        if (scheduleTeacherFilter !== "all") parts.push(scheduleTeacherFilter.replace(/\s+/g, "_"));
        if (scheduleTermFilter !== "all") parts.push(`Term_${scheduleTermFilter}`);
        if (scheduleYearFilter !== "all") parts.push(scheduleYearFilter);
        downloadIcsEvents(teaching, `${parts.join("_")}_Sundays.ics`);
      });
    }

    const printBtn = document.getElementById("print-roster-btn");
    if (printBtn) {
      printBtn.addEventListener("click", () => window.print());
    }

    const inlineBtn = document.getElementById("inline-open-scheduler-btn");
    if (inlineBtn) inlineBtn.addEventListener("click", () => openScheduler("timeline"));

    listEl.querySelectorAll(".schedule-row").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button, a, input, select")) return;
        openLessonModal(row.dataset.story, false);
      });
    });
    listEl.querySelectorAll("[data-open-story]").forEach((btn) => {
      btn.addEventListener("click", () => openLessonModal(btn.dataset.openStory, false));
    });
    bindTeacherChipButtons(listEl);
    bindLessonPackButtons(listEl);
  }

  function renderList() {
    // Toggle Grid/Legacy switcher visibility on Schedule tab
    viewToggleEl.style.display = activeVol === "schedule" ? "none" : "inline-flex";

    if (activeVol === "schedule") {
      renderScheduleView();
      return;
    }

    listEl.classList.remove("schedule-list");
    const q = searchQuery.trim().toLowerCase();
    const { nextTeaching } = getNextSundayContext();

    const filtered = LESSONS.filter((l) => {
      if (activeVol !== "all" && l.volume !== activeVol) return false;
      if (!q) return true;
      const teachers = getLessonTeachers(l);
      const scheduledDate = getLessonDate(l);
      const haystack = [
        formatStoryBadge(l.story),
        l.title,
        l.passage,
        l.volume,
        getStoryKeywords(l.story),
        scheduledDate ? formatDate(scheduledDate, true) : "",
        teachers.all,
        teachers.k2,
        teachers["36"],
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (!filtered.length) {
      listEl.classList.remove("compact-grid");
      listEl.innerHTML = `<div class="empty-state">${
        q
          ? `No stories match "${escapeHtml(searchQuery)}".`
          : `No stories added for ${escapeHtml(activeVol)} yet.`
      }</div>`;
      return;
    }

    if (activeView === "grid") {
      listEl.classList.add("compact-grid");
      listEl.innerHTML = filtered
        .map((l) => {
          const scheduledDate = getLessonDate(l);
          const teachers = getLessonTeachers(l);
          const isNext = nextTeaching && String(nextTeaching.lesson.story) === String(l.story);
          return `
            <button type="button" class="compact-card" data-story="${escapeHtml(l.story)}">
              <div class="compact-thumb">
                ${
                  l.youtubeId
                    ? `<img ${getThumbAttrs(l.youtubeId, `${formatStoryBadge(l.story)}: ${l.title}`, true)} />`
                    : ""
                }
              </div>
              <div class="compact-body">
                <span class="compact-kicker">${escapeHtml(formatStoryBadge(l.story))} &bull; ${escapeHtml(l.passage)}</span>
                <span class="compact-title">${escapeHtml(l.title)}</span>
                <span class="compact-date">${scheduledDate ? formatDate(scheduledDate, true) : "Not scheduled yet"}</span>
                ${renderCompactTeachers(teachers)}
                ${isNext ? `<span class="current-pill">Up Next</span>` : ""}
              </div>
            </button>
          `;
        })
        .join("");

      listEl.querySelectorAll(".compact-card").forEach((card) => {
        card.addEventListener("click", () => openLessonModal(card.dataset.story, false));
      });
      return;
    }

    listEl.classList.remove("compact-grid");
    listEl.innerHTML = filtered
      .map((l) => {
        const scheduledDate = getLessonDate(l);
        const teachers = getLessonTeachers(l);
        const isSpecial = typeof l.story !== "number";
        return `
          <article class="lesson-card">
            ${
              l.youtubeId
                ? `<button type="button" class="card-thumb legacy-play-thumb" data-story="${escapeHtml(l.story)}" aria-label="Open ${escapeHtml(formatStoryBadge(l.story))}: ${escapeHtml(l.title)}">
                     <img ${getThumbAttrs(l.youtubeId, `${formatStoryBadge(l.story)}: ${l.title}`, true)} />
                     <span class="play-badge" aria-hidden="true">&#9654;</span>
                   </button>`
                : ""
            }
            <div class="lesson-body">
              <div class="lesson-top">
                <span class="story-pill${isSpecial ? " special-pill" : ""}">${escapeHtml(formatStoryBadge(l.story))}</span>
                <span>${escapeHtml(l.volume)} &bull; ${scheduledDate ? formatDate(scheduledDate, true) : "Unscheduled"}</span>
              </div>
              <h3>${escapeHtml(l.title)}</h3>
              <p class="passage">${escapeHtml(l.passage)}</p>
              <div class="teachers">
                ${renderTeacherChips(teachers, scheduledDate, `${formatStoryBadge(l.story)}: ${l.title}`)}
              </div>
              <div class="lesson-bottom">
                <div class="actions">
                  ${renderActionButtons(l)}
                </div>
                ${renderPrintablesBlock(l)}
                ${renderExtras(l)}
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    listEl.querySelectorAll(".legacy-play-thumb").forEach((btn) => {
      btn.addEventListener("click", () => openLessonModal(btn.dataset.story, true));
    });
    bindTeacherChipButtons(listEl);
    bindLessonPackButtons(listEl);
  }

  // ---------- Visual Scheduler & Blockout Manager ----------

  function generateConfigFileText(cfg) {
    const clean = {
      churchName: cfg.churchName,
      apiEndpoint: cfg.rawApiEndpoint || cfg.apiEndpoint || "auto",
      startDate: snapToSunday(cfg.startDate),
      startStory: Number(cfg.startStory) || 1,
      teacherMode: cfg.teacherMode === "split" ? "split" : "combined",
      teachersList: [...(cfg.teachersList || [])].sort(),
      blockouts: [...(cfg.blockouts || [])].sort((a, b) => a.date.localeCompare(b.date)),
      specials: [...(cfg.specials || [])].sort((a, b) => a.date.localeCompare(b.date)),
      roster: Object.fromEntries(
        Object.entries(cfg.roster || {})
          .filter(
            ([, v]) =>
              v &&
              ((v.all && v.all !== "TBA") ||
                (v.k2 && v.k2 !== "TBA") ||
                (v["36"] && v["36"] !== "TBA"))
          )
          .sort(([a], [b]) => a.localeCompare(b))
      ),
      notes: Object.fromEntries(
        Object.entries(cfg.notes || {})
          .filter(([, v]) => typeof v === "string" && v.trim())
          .sort(([a], [b]) => a.localeCompare(b))
      ),
    };
    return (
      `// ============================================================================\n` +
      `// SUNDAY SCHOOL SCHEDULE CONFIGURATION\n` +
      `// Generated via the in-app Scheduler. Replace this file in your repo to publish.\n` +
      `// ============================================================================\n\n` +
      `const SCHEDULE_CONFIG = ${JSON.stringify(clean, null, 2)};\n`
    );
  }

  function downloadConfigFile() {
    const content = generateConfigFileText(activeConfig);
    const blob = new Blob([content], { type: "application/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "schedule-config.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded schedule-config.js");
  }

  function applyHolidayPreset(year) {
    const preset = NSW_PRESETS[year];
    if (!preset) return;
    const alreadyOn = isPresetApplied(preset, activeConfig.blockouts);
    if (alreadyOn) {
      if (!window.confirm(`Remove NSW ${year} school holiday blockouts?`)) return;
      pushUndoSnapshot();
      const removeDates = new Set(preset.map((b) => b.date));
      activeConfig.blockouts = (activeConfig.blockouts || []).filter(
        (b) => !(b.type === "holiday" && removeDates.has(b.date))
      );
      saveDraft(`Removed NSW ${year} school holiday blockouts.`, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) {
        showToast(`Removed NSW ${year} school holiday blockouts.`, { undoable: true });
      }
      return;
    }
    pushUndoSnapshot();
    const map = new Map((activeConfig.blockouts || []).map((b) => [b.date, b]));
    preset.forEach((b) => map.set(b.date, { ...b }));
    activeConfig.blockouts = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    saveDraft(`Applied NSW ${year} school holiday blockouts.`, { undoable: true });
    renderScheduler();
    if (!ScheduleStore.isRemote()) {
      showToast(`Applied NSW ${year} school holiday blockouts.`, { undoable: true });
    }
  }

  function applySpecialPreset(key, label) {
    const preset = SPECIAL_PRESETS[key];
    if (!preset) return;
    const alreadyOn = isPresetApplied(preset, activeConfig.specials);
    if (alreadyOn) {
      if (!window.confirm(`Remove ${label} special Sundays from the schedule?`)) return;
      pushUndoSnapshot();
      const removeDates = new Set(preset.map((s) => s.date));
      activeConfig.specials = (activeConfig.specials || []).filter((s) => !removeDates.has(s.date));
      saveDraft(`Removed ${label} stories from the schedule.`, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) {
        showToast(`Removed ${label} stories from the schedule.`, { undoable: true });
      }
      return;
    }
    pushUndoSnapshot();
    const presetDates = new Set(preset.map((s) => s.date));
    // Clear any overlapping holiday blockouts on these special dates so the stories actually show up
    activeConfig.blockouts = (activeConfig.blockouts || []).filter(
      (b) => !(b.type === "holiday" && presetDates.has(b.date))
    );
    const map = new Map((activeConfig.specials || []).map((s) => [s.date, s]));
    preset.forEach((s) => map.set(s.date, { ...s }));
    activeConfig.specials = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    saveDraft(`Slotted ${label} stories into the schedule.`, { undoable: true });
    renderScheduler();
    if (!ScheduleStore.isRemote()) {
      showToast(`Slotted ${label} stories into the schedule.`, { undoable: true });
    }
  }

  function toggleBlockoutDate(isoDate, defaultLabel) {
    pushUndoSnapshot();
    const idx = (activeConfig.blockouts || []).findIndex((b) => b.date === isoDate);
    let msg = "";
    if (idx >= 0) {
      activeConfig.blockouts.splice(idx, 1);
      msg = `Unblocked ${formatDate(isoDate)}.`;
    } else {
      activeConfig.blockouts.push({
        date: isoDate,
        label: defaultLabel || "No Sunday School",
        type: "custom",
      });
      activeConfig.blockouts.sort((a, b) => a.date.localeCompare(b.date));
      msg = `Blocked ${formatDate(isoDate)} — subsequent lessons shifted.`;
    }
    saveDraft(msg, { undoable: true });
    renderScheduler();
    if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
  }

  function updateBlockoutLabel(isoDate, newLabel) {
    const found = (activeConfig.blockouts || []).find((b) => b.date === isoDate);
    if (found) {
      pushUndoSnapshot();
      found.label = newLabel.trim() || "No Sunday School";
      saveDraft("Updated blockout label.", { undoable: true });
    }
  }

  function setSpecialForDate(isoDate, storyName) {
    pushUndoSnapshot();
    activeConfig.specials = (activeConfig.specials || []).filter((s) => s.date !== isoDate);
    if (storyName) {
      activeConfig.specials.push({
        date: isoDate,
        story: storyName,
        pausesRegular: true,
      });
      activeConfig.specials.sort((a, b) => a.date.localeCompare(b.date));
    }
    const msg = storyName
      ? `Slotted ${storyName} on ${formatDate(isoDate)}.`
      : `Restored regular story on ${formatDate(isoDate)}.`;
    saveDraft(msg, { undoable: true });
    renderScheduler();
    if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
  }

  function setTeacherForDate(isoDate, group, value, skipSnapshot) {
    if (!skipSnapshot) pushUndoSnapshot();
    if (!activeConfig.roster) activeConfig.roster = {};
    if (!activeConfig.roster[isoDate]) {
      activeConfig.roster[isoDate] = { all: "TBA", k2: "TBA", "36": "TBA" };
    }
    const clean = value.trim() || "TBA";
    activeConfig.roster[isoDate][group] = clean;
    if (
      (!activeConfig.roster[isoDate].all || activeConfig.roster[isoDate].all === "TBA") &&
      (!activeConfig.roster[isoDate].k2 || activeConfig.roster[isoDate].k2 === "TBA") &&
      (!activeConfig.roster[isoDate]["36"] || activeConfig.roster[isoDate]["36"] === "TBA")
    ) {
      delete activeConfig.roster[isoDate];
    }
    saveDraft(null, { undoable: true });
  }

  function parseBackupConfigText(rawText) {
    const trimmed = String(rawText || "").trim();
    let jsonStr = trimmed;
    if (!trimmed.startsWith("{")) {
      const start = trimmed.indexOf("{");
      const end = trimmed.lastIndexOf("}");
      if (start < 0 || end <= start) {
        throw new Error("Could not find schedule data in this file.");
      }
      jsonStr = trimmed.slice(start, end + 1);
    }
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== "object" || !parsed.startDate) {
      throw new Error("This file doesn't look like a Sunday School Hub backup.");
    }
    return parsed;
  }

  function openScheduler(tab) {
    if (tab) activeSchedTab = tab;
    document.querySelectorAll(".sched-tab-btn").forEach((b) => {
      const active = b.dataset.schedTab === activeSchedTab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    syncDraftIndicators();
    renderScheduler();
    schedulerBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeScheduler() {
    schedulerBackdrop.hidden = true;
    if (modalBackdrop.hidden) {
      document.body.style.overflow = "";
    }
  }

  function isPresetApplied(presetList, existingList) {
    const existingDates = new Set((existingList || []).map((item) => item.date));
    return presetList.every((p) => existingDates.has(p.date));
  }

  function renderScheduler() {
    if (activeSchedTab === "teachers") {
      renderSchedulerTeachersTab();
      return;
    }
    if (activeSchedTab === "settings") {
      renderSchedulerSettingsTab();
      return;
    }

    const years = Array.from(new Set(computedTimeline.map((item) => item.date.slice(0, 4)))).sort();
    if (schedYearFilter !== "all" && !years.includes(schedYearFilter)) {
      schedYearFilter = "all";
    }

    const visibleRows =
      schedYearFilter === "all"
        ? computedTimeline
        : computedTimeline.filter((i) => i.date.startsWith(schedYearFilter));

    const nsw2027On = isPresetApplied(NSW_PRESETS["2027"], activeConfig.blockouts);
    const nsw2028On = isPresetApplied(NSW_PRESETS["2028"], activeConfig.blockouts);
    const nsw2029On = isPresetApplied(NSW_PRESETS["2029"], activeConfig.blockouts);
    const easter2027On = isPresetApplied(SPECIAL_PRESETS.easter2027, activeConfig.specials);
    const xmas2027On = isPresetApplied(SPECIAL_PRESETS.christmas2027, activeConfig.specials);
    const easter2028On = isPresetApplied(SPECIAL_PRESETS.easter2028, activeConfig.specials);
    const xmas2028On = isPresetApplied(SPECIAL_PRESETS.christmas2028, activeConfig.specials);
    const hasHolidays = (activeConfig.blockouts || []).some((b) => b.type === "holiday");

    const teacherDatalist = `
      <datalist id="teachers-datalist">
        ${(activeConfig.teachersList || [])
          .map((name) => `<option value="${escapeHtml(name)}"></option>`)
          .join("")}
      </datalist>
    `;

    const specialOptionsHtml = (selected) =>
      `<option value="">Regular Story</option>` +
      specialLessons
        .map(
          (s) =>
            `<option value="${escapeHtml(s.story)}"${selected === s.story ? " selected" : ""}>${escapeHtml(s.story)}</option>`
        )
        .join("");

    const rowsHtml = visibleRows
      .map((item) => {
        if (item.type === "blockout") {
          return `
            <div class="sched-row is-blockout">
              <span class="sched-row-date">${formatDate(item.date, true)}</span>
              <div class="sched-row-story">
                <input type="text" class="blockout-label-input" data-date="${item.date}" value="${escapeHtml(item.label)}" aria-label="Blockout reason for ${item.date}" />
              </div>
              <span style="font-size:0.76rem;color:var(--amber);font-weight:600;">Curriculum paused</span>
              <span></span>
              <span></span>
              <button type="button" class="btn btn-sm" data-toggle-block="${item.date}">Unblock</button>
            </div>
          `;
        }

        const isSpecial = item.type === "special";
        const allVal = item.teachers.all === "TBA" ? "" : item.teachers.all;
        const k2Val = item.teachers.k2 === "TBA" ? "" : item.teachers.k2;
        const g36Val = item.teachers["36"] === "TBA" ? "" : item.teachers["36"];

        return `
          <div class="sched-row${isSpecial ? " is-special" : ""}">
            <span class="sched-row-date">${formatDate(item.date, true)}</span>
            <div class="sched-row-story">
              <strong>${escapeHtml(formatStoryBadge(item.lesson.story))}:</strong> ${escapeHtml(item.lesson.title)}
            </div>
            <select class="special-slot-select" data-date="${item.date}" aria-label="Lesson type for ${item.date}">
              ${specialOptionsHtml(isSpecial ? item.lesson.story : "")}
            </select>
            ${
              isSplitMode()
                ? `<input type="text" list="teachers-datalist" class="teacher-input" data-date="${item.date}" data-group="k2" value="${escapeHtml(k2Val)}" placeholder="G1–2 teacher" aria-label="G1–2 teacher for ${item.date}" />
                   <input type="text" list="teachers-datalist" class="teacher-input" data-date="${item.date}" data-group="36" value="${escapeHtml(g36Val)}" placeholder="G3–6 teacher" aria-label="G3–6 teacher for ${item.date}" />`
                : `<input type="text" list="teachers-datalist" class="teacher-input" style="grid-column: span 2;" data-date="${item.date}" data-group="all" value="${escapeHtml(allVal)}" placeholder="Assign teacher" aria-label="Teacher for ${item.date}" />`
            }
            <button type="button" class="btn btn-sm btn-amber" data-toggle-block="${item.date}">Block</button>
          </div>
        `;
      })
      .join("");

    schedulerBody.innerHTML = `
      ${teacherDatalist}
      <div class="sched-panel">
        <h3>School Holidays &amp; Special Sundays</h3>
        <div class="preset-row">
          <button type="button" class="btn btn-sm ${nsw2027On ? "btn-preset-active" : ""}" id="preset-nsw-2027">${nsw2027On ? ICONS.check : ICONS.plus} NSW 2027 Holidays</button>
          <button type="button" class="btn btn-sm ${nsw2028On ? "btn-preset-active" : ""}" id="preset-nsw-2028">${nsw2028On ? ICONS.check : ICONS.plus} NSW 2028 Holidays</button>
          <button type="button" class="btn btn-sm ${nsw2029On ? "btn-preset-active" : ""}" id="preset-nsw-2029">${nsw2029On ? ICONS.check : ICONS.plus} NSW 2029 Holidays</button>
          <button type="button" class="btn btn-sm ${easter2027On ? "btn-preset-active" : ""}" id="preset-easter-2027">${easter2027On ? ICONS.check : ICONS.plus} Easter 2027</button>
          <button type="button" class="btn btn-sm ${xmas2027On ? "btn-preset-active" : ""}" id="preset-xmas-2027">${xmas2027On ? ICONS.check : ICONS.plus} Christmas 2027</button>
          <button type="button" class="btn btn-sm ${easter2028On ? "btn-preset-active" : ""}" id="preset-easter-2028">${easter2028On ? ICONS.check : ICONS.plus} Easter 2028</button>
          <button type="button" class="btn btn-sm ${xmas2028On ? "btn-preset-active" : ""}" id="preset-xmas-2028">${xmas2028On ? ICONS.check : ICONS.plus} Christmas 2028</button>
          ${hasHolidays ? `<button type="button" class="btn btn-sm btn-danger-ghost" id="preset-clear-holidays">Clear Holidays</button>` : ""}
        </div>
      </div>

      <div class="sched-panel">
        <h3>Block Out Custom Dates (Church Camp, All-Age Service, etc.)</h3>
        <div class="sched-grid">
          <label class="sched-field">
            From Date
            <input type="date" id="range-from" value="" />
          </label>
          <label class="sched-field">
            To Date
            <input type="date" id="range-to" value="" />
          </label>
          <label class="sched-field" style="flex:1;min-width:180px;">
            Reason / Label
            <input type="text" id="range-label" placeholder="e.g. Church Camp or Combined Service" value="" />
          </label>
          <button type="button" class="btn btn-primary" id="range-add-btn">${ICONS.plus} Block Sundays</button>
        </div>
      </div>

      <div class="sched-panel" style="background:var(--surface);">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
          <h3 style="margin:0;">Sunday-by-Sunday Schedule (${visibleRows.length} Sundays)</h3>
          <div class="view-toggle" role="group" aria-label="Filter scheduler by year">
            <button type="button" class="view-btn${schedYearFilter === "all" ? " active" : ""}" data-sched-year="all">All</button>
            ${years
              .map(
                (y) =>
                  `<button type="button" class="view-btn${schedYearFilter === y ? " active" : ""}" data-sched-year="${y}">${y}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="sched-timeline">${rowsHtml}</div>
      </div>
    `;

    document.getElementById("preset-nsw-2027").addEventListener("click", () => applyHolidayPreset("2027"));
    document.getElementById("preset-nsw-2028").addEventListener("click", () => applyHolidayPreset("2028"));
    document.getElementById("preset-nsw-2029").addEventListener("click", () => applyHolidayPreset("2029"));
    document.getElementById("preset-easter-2027").addEventListener("click", () =>
      applySpecialPreset("easter2027", "Easter 2027")
    );
    document.getElementById("preset-xmas-2027").addEventListener("click", () =>
      applySpecialPreset("christmas2027", "Christmas 2027")
    );
    document.getElementById("preset-easter-2028").addEventListener("click", () =>
      applySpecialPreset("easter2028", "Easter 2028")
    );
    document.getElementById("preset-xmas-2028").addEventListener("click", () =>
      applySpecialPreset("christmas2028", "Christmas 2028")
    );

    const clearHolidaysBtn = document.getElementById("preset-clear-holidays");
    if (clearHolidaysBtn) {
      clearHolidaysBtn.addEventListener("click", () => {
        if (!window.confirm("Remove all NSW school holiday blockouts? Custom blockouts will stay.")) {
          return;
        }
        pushUndoSnapshot();
        activeConfig.blockouts = (activeConfig.blockouts || []).filter((b) => b.type !== "holiday");
        saveDraft("Cleared NSW holiday blockouts.", { undoable: true });
        renderScheduler();
        if (!ScheduleStore.isRemote()) showToast("Cleared NSW holiday blockouts.", { undoable: true });
      });
    }

    document.getElementById("range-add-btn").addEventListener("click", () => {
      const from = document.getElementById("range-from").value;
      const to = document.getElementById("range-to").value || from;
      const label = document.getElementById("range-label").value.trim() || "No Sunday School";
      if (!from) {
        showToast("Please pick a start date first.");
        return;
      }
      const sundays = getSundaysInRange(from, to);
      if (!sundays.length) {
        showToast("No Sundays found in that date range.");
        return;
      }
      pushUndoSnapshot();
      const map = new Map((activeConfig.blockouts || []).map((b) => [b.date, b]));
      sundays.forEach((d) => map.set(d, { date: d, label, type: "custom" }));
      activeConfig.blockouts = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
      const msg = `Blocked ${sundays.length} Sunday${sundays.length === 1 ? "" : "s"} (${label}).`;
      saveDraft(msg, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
    });

    schedulerBody.querySelectorAll("[data-sched-year]").forEach((btn) => {
      btn.addEventListener("click", () => {
        schedYearFilter = btn.dataset.schedYear;
        renderScheduler();
      });
    });

    schedulerBody.querySelectorAll("[data-toggle-block]").forEach((btn) => {
      btn.addEventListener("click", () => toggleBlockoutDate(btn.dataset.toggleBlock));
    });

    schedulerBody.querySelectorAll(".blockout-label-input").forEach((inp) => {
      inp.addEventListener("change", (e) => updateBlockoutLabel(inp.dataset.date, e.target.value));
    });

    schedulerBody.querySelectorAll(".special-slot-select").forEach((sel) => {
      sel.addEventListener("change", (e) => setSpecialForDate(sel.dataset.date, e.target.value));
    });

    schedulerBody.querySelectorAll(".teacher-input").forEach((inp) => {
      inp.addEventListener("change", (e) =>
        setTeacherForDate(inp.dataset.date, inp.dataset.group, e.target.value)
      );
    });
  }

  function renderSchedulerTeachersTab() {
    const teachers = activeConfig.teachersList || [];
    const totalCounts = getTeacherCounts(null);

    schedulerBody.innerHTML = `
      <div class="sched-panel">
        <h3>Saved Teacher Roster</h3>
        <p style="margin:0 0 10px;font-size:0.84rem;color:var(--muted);">
          Add one teacher or paste several names at once (separated by commas or new lines) so anyone can assign or swap them with one tap on any Sunday.
        </p>
        <div class="sched-grid" style="align-items:flex-end;">
          <label class="sched-field" style="flex:1;min-width:220px;">
            Teacher Name(s)
            <textarea id="new-teacher-name" class="roster-bulk-textarea" rows="2" placeholder="e.g. Sarah, David, Grace, Luke"></textarea>
          </label>
          <button type="button" class="btn btn-primary" id="add-teacher-btn">${ICONS.plus} Add Teacher(s)</button>
        </div>
        <div class="teacher-chips-list">
          ${
            teachers.length
              ? teachers
                  .map((name) => {
                    const count = totalCounts.get(name.toLowerCase()) || 0;
                    return `<span class="roster-pill">${escapeHtml(name)}${count ? ` <span class="roster-pill-count">(${count})</span>` : ""} <button type="button" data-remove-teacher="${escapeHtml(name)}" aria-label="Remove ${escapeHtml(name)}">&times;</button></span>`;
                  })
                  .join("")
              : `<span style="font-size:0.83rem;color:var(--muted);">No regular teachers added yet.</span>`
          }
        </div>
      </div>
    `;

    const addTeachers = () => {
      const inp = document.getElementById("new-teacher-name");
      const raw = inp.value || "";
      const names = raw
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!names.length) return;

      const existingLower = new Set((activeConfig.teachersList || []).map((t) => t.toLowerCase()));
      const added = [];
      names.forEach((n) => {
        if (!existingLower.has(n.toLowerCase())) {
          existingLower.add(n.toLowerCase());
          added.push(n);
        }
      });

      if (!added.length) {
        showToast("Those teacher names are already in your roster.");
        inp.value = "";
        return;
      }

      pushUndoSnapshot();
      activeConfig.teachersList.push(...added);
      activeConfig.teachersList.sort((a, b) => a.localeCompare(b));
      const msg =
        added.length === 1
          ? `Added ${added[0]} to the teacher roster.`
          : `Added ${added.length} teachers to the roster.`;
      saveDraft(msg, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
    };

    document.getElementById("add-teacher-btn").addEventListener("click", addTeachers);
    document.getElementById("new-teacher-name").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.target.value.includes("\n")) {
        e.preventDefault();
        addTeachers();
      }
    });

    schedulerBody.querySelectorAll("[data-remove-teacher]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.removeTeacher;
        pushUndoSnapshot();
        activeConfig.teachersList = activeConfig.teachersList.filter((t) => t !== target);
        const msg = `Removed ${target} from the teacher roster.`;
        saveDraft(msg, { undoable: true });
        renderScheduler();
        if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
      });
    });
  }

  function renderSchedulerSettingsTab() {
    const previewCode = generateConfigFileText(activeConfig);
    const isLive = ScheduleStore.isRemote();
    const storyOptions = regularLessons
      .map(
        (l) =>
          `<option value="${l.story}"${Number(activeConfig.startStory) === l.story ? " selected" : ""}>Story ${l.story}: ${escapeHtml(l.title)}</option>`
      )
      .join("");

    schedulerBody.innerHTML = `
      <div class="sched-panel">
        <h3>Class Setup</h3>
        <p style="margin:0 0 10px;font-size:0.84rem;color:var(--muted);">
          Choose whether Sunday School runs as one combined G1–6 class (1 teacher) or splits into two rooms (G1–2 &amp; G3–6).
        </p>
        <div class="class-mode-toggle" role="group" aria-label="Teacher class setup">
          <button type="button" class="view-btn${!isSplitMode() ? " active" : ""}" data-teacher-mode="combined">1 Combined Class (G1–6)</button>
          <button type="button" class="view-btn${isSplitMode() ? " active" : ""}" data-teacher-mode="split">2 Split Classes (G1–2 &amp; G3–6)</button>
        </div>
      </div>

      <div class="sched-panel">
        <h3>Curriculum Start Date</h3>
        <p style="margin:0 0 10px;font-size:0.84rem;color:var(--muted);">
          Changing the start date or starting story shifts all 104 lessons automatically for all teachers.
        </p>
        <div class="sched-grid">
          <label class="sched-field">
            First Sunday
            <input type="date" id="sched-start-date" value="${activeConfig.startDate}" />
          </label>
          <label class="sched-field" style="flex:1;min-width:220px;">
            Starting Story
            <select id="sched-start-story">${storyOptions}</select>
          </label>
        </div>
      </div>

      <details class="backup-details"${isLive ? "" : " open"}>
        <summary>Backup &amp; Restore Schedule</summary>
        <p style="margin:0 0 10px;font-size:0.82rem;color:var(--muted);">
          Save a safe copy of your schedule, holidays, notes, and teacher roster to your computer — or restore an earlier backup anytime.
        </p>
        <div class="actions" style="margin-bottom:4px;">
          <button type="button" class="btn btn-primary btn-sm" id="export-download-btn">Download Backup File</button>
          <button type="button" class="btn btn-sm" id="import-restore-btn">${ICONS.upload} Restore from Backup</button>
          <input type="file" id="import-restore-file" accept=".js,.json,application/javascript,application/json,text/plain" hidden />
          ${isLive ? "" : `<button type="button" class="btn btn-sm btn-danger-ghost" id="export-reset-btn">Discard Local Draft</button>`}
        </div>
        <details class="advanced-code-details">
          <summary>Advanced: View raw config code</summary>
          <div class="actions" style="margin-bottom:8px;">
            <button type="button" class="btn btn-sm" id="export-copy-btn">${ICONS.copy} Copy Config Code</button>
          </div>
          <textarea class="export-preview" readonly aria-label="Schedule backup file">${escapeHtml(previewCode)}</textarea>
        </details>
      </details>
    `;

    schedulerBody.querySelectorAll("[data-teacher-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (activeConfig.teacherMode === btn.dataset.teacherMode) return;
        pushUndoSnapshot();
        activeConfig.teacherMode = btn.dataset.teacherMode;
        const msg =
          activeConfig.teacherMode === "split"
            ? "Switched to 2 split classes (G1–2 & G3–6)."
            : "Switched to 1 combined class (G1–6).";
        saveDraft(msg, { undoable: true });
        renderScheduler();
        if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
      });
    });

    const startDateInput = document.getElementById("sched-start-date");
    startDateInput.addEventListener("change", (e) => {
      const snapped = snapToSunday(e.target.value);
      if (snapped === activeConfig.startDate) return;
      if (
        !window.confirm(
          `Change the curriculum start date to ${formatDate(snapped, true)}? This will shift all 104 lessons live for all teachers.`
        )
      ) {
        startDateInput.value = activeConfig.startDate;
        return;
      }
      pushUndoSnapshot();
      activeConfig.startDate = snapped;
      const msg =
        snapped !== e.target.value
          ? `Snapped start date to Sunday (${formatDate(snapped, true)}).`
          : `Updated curriculum start to ${formatDate(snapped, true)}.`;
      saveDraft(msg, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) showToast(msg, { undoable: true });
    });

    const startStorySelect = document.getElementById("sched-start-story");
    startStorySelect.addEventListener("change", (e) => {
      const nextStory = Number(e.target.value) || 1;
      if (nextStory === Number(activeConfig.startStory)) return;
      if (
        !window.confirm(
          `Change the starting story to Story ${nextStory}? This will shift the curriculum live for all teachers.`
        )
      ) {
        startStorySelect.value = String(activeConfig.startStory);
        return;
      }
      pushUndoSnapshot();
      activeConfig.startStory = nextStory;
      saveDraft(`Updated starting story to Story ${nextStory}.`, { undoable: true });
      renderScheduler();
      if (!ScheduleStore.isRemote()) {
        showToast(`Updated starting story to Story ${nextStory}.`, { undoable: true });
      }
    });

    document.getElementById("export-download-btn").addEventListener("click", downloadConfigFile);

    const restoreBtn = document.getElementById("import-restore-btn");
    const restoreFileInput = document.getElementById("import-restore-file");
    if (restoreBtn && restoreFileInput) {
      restoreBtn.addEventListener("click", () => restoreFileInput.click());
      restoreFileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        restoreFileInput.value = "";
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = parseBackupConfigText(text);
          if (
            !window.confirm(
              `Restore schedule backup from "${file.name}"? Your current schedule will be replaced (you can still click Undo).`
            )
          ) {
            return;
          }
          pushUndoSnapshot();
          activeConfig = {
            ...activeConfig,
            churchName: parsed.churchName || activeConfig.churchName,
            startDate: snapToSunday(parsed.startDate),
            startStory: Math.max(1, Math.min(104, Number(parsed.startStory) || 1)),
            teacherMode: parsed.teacherMode === "split" ? "split" : "combined",
            teachersList: Array.isArray(parsed.teachersList) ? parsed.teachersList : [],
            blockouts: Array.isArray(parsed.blockouts) ? parsed.blockouts : [],
            specials: Array.isArray(parsed.specials) ? parsed.specials : [],
            roster: parsed.roster && typeof parsed.roster === "object" ? parsed.roster : {},
            notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
          };
          saveDraft("Backup restored live!", { undoable: true });
          renderScheduler();
          if (!ScheduleStore.isRemote()) showToast("Backup restored!", { undoable: true });
        } catch (err) {
          showToast(err.message || "Could not read that backup file.");
        }
      });
    }

    document.getElementById("export-copy-btn").addEventListener("click", () => {
      copyTextToClipboard(generateConfigFileText(activeConfig), "Config code copied to clipboard!");
    });
    const resetBtn = document.getElementById("export-reset-btn");
    if (resetBtn) resetBtn.addEventListener("click", discardDraft);
  }

  // ---------- Render & Event Wiring ----------

  function recomputeAndRender() {
    if (activeConfig.churchName) {
      churchEl.textContent = activeConfig.churchName;
    }
    computeSchedule(activeConfig);
    renderUpNext();
    renderList();
  }

  function syncToolbarUI() {
    document.querySelectorAll(".toggle-btn").forEach((btn) => {
      const active = btn.dataset.age === activeAge;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll(".view-btn[data-view]").forEach((btn) => {
      const active = btn.dataset.view === activeView;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.vol === activeVol;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeVol = btn.dataset.vol;
      syncToolbarUI();
      renderList();
    });
  });

  document.querySelectorAll(".toggle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAge = btn.dataset.age;
      savePref(PREF_AGE_KEY, activeAge);
      syncToolbarUI();
      renderUpNext();
      renderList();
    });
  });

  document.querySelectorAll(".view-btn[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeView = btn.dataset.view;
      savePref(PREF_VIEW_KEY, activeView);
      syncToolbarUI();
      renderList();
    });
  });

  // Lesson modal events
  modalCloseBtn.addEventListener("click", closeLessonModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeLessonModal();
  });

  // Scheduler modal events
  openSchedulerBtn.addEventListener("click", () => openScheduler("timeline"));
  if (openSchedulerBtnMobile) {
    openSchedulerBtnMobile.addEventListener("click", () => openScheduler("timeline"));
  }
  footerSchedulerBtn.addEventListener("click", () => openScheduler("timeline"));
  schedulerCloseBtn.addEventListener("click", closeScheduler);
  if (schedulerDoneBtn) schedulerDoneBtn.addEventListener("click", closeScheduler);
  schedulerBackdrop.addEventListener("click", (e) => {
    if (e.target === schedulerBackdrop) closeScheduler();
  });
  bannerDownloadBtn.addEventListener("click", downloadConfigFile);
  bannerResetBtn.addEventListener("click", discardDraft);
  if (toastUndoBtn) {
    toastUndoBtn.addEventListener("click", () => performUndo());
  }

  document.querySelectorAll(".sched-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSchedTab = btn.dataset.schedTab;
      document.querySelectorAll(".sched-tab-btn").forEach((b) => {
        const active = b.dataset.schedTab === activeSchedTab;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderScheduler();
    });
  });

  // Teacher picker modal events
  teacherPickerCloseBtn.addEventListener("click", closeTeacherPicker);
  teacherPickerBackdrop.addEventListener("click", (e) => {
    if (e.target === teacherPickerBackdrop) closeTeacherPicker();
  });

  // Term pack modal events
  termPackCloseBtn.addEventListener("click", closeTermPackModal);
  termPackBackdrop.addEventListener("click", (e) => {
    if (e.target === termPackBackdrop) closeTermPackModal();
  });

  if (signoutBtn) {
    signoutBtn.addEventListener("click", () => {
      fetch("/api/logout", { method: "POST" }).finally(() => {
        window.location.reload();
      });
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!termPackBackdrop.hidden) closeTermPackModal();
      else if (!teacherPickerBackdrop.hidden) closeTeacherPicker();
      else if (!modalBackdrop.hidden) closeLessonModal();
      else if (!schedulerBackdrop.hidden) closeScheduler();
    }
  });

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderList();
  });

  window.addEventListener("hashchange", () => {
    const target = hashToLesson(window.location.hash);
    if (target) openLessonModal(target.story, false);
  });

  // Init
  syncDraftIndicators();
  syncToolbarUI();
  recomputeAndRender();
  ScheduleStore.loadRemote();

  // Open deep-linked lesson or scheduler from URL hash on load
  if (window.location.hash === "#schedule") {
    openScheduler("timeline");
  } else {
    const initialLesson = hashToLesson(window.location.hash);
    if (initialLesson) openLessonModal(initialLesson.story, false);
  }
})();
