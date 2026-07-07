// Tiny file-backed JSON store. Single-user email bot — no concurrent writers,
// so a read-modify-write against one JSON file is sufficient and dependency-free.

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const DEFAULTS = {
  recipients: [],
  campaign: {
    subject: "Quick hello",
    // The greeting phrase I provide; the bot appends the recipient name:
    //   "Hello" -> "Hello Smith,"
    initialGreeting: "Hello",
    initialBody:
      "I wanted to reach out and introduce myself. I would love to connect with you.\n\nBest regards,\nThe Team",
    followUpCount: 2,
    // One editable message per follow-up. followups[i] is follow-up #(i+1).
    followups: [
      {
        greeting: "Hi again",
        body:
          "Just following up on my previous message in case it slipped through. Would love to hear from you.\n\nBest regards,\nThe Team",
      },
      {
        greeting: "Following up once more",
        body:
          "I know things get busy — just floating this back to the top of your inbox. A quick reply would mean a lot.\n\nBest regards,\nThe Team",
      },
    ],
    // Interval between messages to the same recipient (initial -> follow-up -> ...)
    intervalValue: 2,
    intervalUnit: "days", // seconds | minutes | hours | days
    // The bot starts sending to a recipient when it is this hour in THEIR time zone.
    windowStartHour: 21, // 9:00 PM
    windowEndHour: 23, // stop sending after 11:00 PM local
    // Global cadence: one message every N seconds across all recipients.
    cadenceSeconds: 30,
  },
  settings: {
    mode: "simulate", // "simulate" (no real send, logged) | "smtp" (real send)
    smtpHost: "",
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: "",
    smtpPass: "",
    fromName: "MailBot",
    fromEmail: "bot@example.com",
  },
  // schedule[recipientId] = { sentCount, nextAt (ms epoch|null), completed }
  schedule: {},
  results: [],
  logs: [],
  engine: {
    running: false,
    startedAt: null,
    lastSendAt: null,
    totalSent: 0,
    followupsSent: 0,
  },
  _seq: 1,
};

function ensureFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULTS, null, 2));
  }
}

// Ensure the followups array exists and is exactly followUpCount long.
// Migrates older files that used single followupGreeting/followupBody fields.
function normalizeFollowups(campaign) {
  const count = Math.max(0, Number(campaign.followUpCount) || 0);
  let list = Array.isArray(campaign.followups) ? campaign.followups.slice() : null;
  if (!list) {
    // Migrate legacy single-follow-up fields into the array.
    const g = campaign.followupGreeting || "Hi again";
    const b =
      campaign.followupBody ||
      "Just following up on my previous message in case it slipped through. Would love to hear from you.\n\nBest regards,\nThe Team";
    list = Array.from({ length: count }, () => ({ greeting: g, body: b }));
  }
  // Grow/shrink to match the configured count.
  while (list.length < count) {
    const prev = list[list.length - 1] || { greeting: "Following up", body: "" };
    list.push({ greeting: prev.greeting, body: prev.body });
  }
  if (list.length > count) list = list.slice(0, count);
  campaign.followups = list.map((f) => ({
    greeting: (f && f.greeting) || "",
    body: (f && f.body) || "",
  }));
  delete campaign.followupGreeting;
  delete campaign.followupBody;
  return campaign;
}

function read() {
  ensureFile();
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    // Shallow-merge defaults so new fields appear on older files.
    const merged = {
      ...DEFAULTS,
      ...parsed,
      campaign: { ...DEFAULTS.campaign, ...(parsed.campaign || {}) },
      settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) },
      engine: { ...DEFAULTS.engine, ...(parsed.engine || {}) },
    };
    normalizeFollowups(merged.campaign);
    return merged;
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
}

function write(db) {
  ensureFile();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  return db;
}

// Read, mutate via callback, write. Returns whatever the callback returns.
function update(mutator) {
  const db = read();
  const result = mutator(db);
  write(db);
  return result === undefined ? db : result;
}

function nextId(db) {
  const id = db._seq || 1;
  db._seq = id + 1;
  return String(id);
}

function addLog(db, level, message) {
  db.logs.unshift({
    id: nextId(db),
    ts: new Date().toISOString(),
    level, // info | send | warn | error
    message,
  });
  if (db.logs.length > 2000) db.logs.length = 2000;
}

module.exports = { read, write, update, nextId, addLog, normalizeFollowups, DB_FILE, DEFAULTS };
