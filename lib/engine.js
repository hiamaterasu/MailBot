// The sending engine. Runs an in-process tick loop that, on each tick:
//   * respects the global cadence (one message every `cadenceSeconds`),
//   * only sends to a recipient once it is >= 9:00 PM (windowStartHour) in THEIR
//     time zone and still inside the local send window,
//   * sends the initial message first, then up to `followUpCount` follow-ups,
//     spaced `intervalValue intervalUnit` apart,
//   * logs every send and updates the running counters.
//
// A singleton is stashed on globalThis so Next.js hot-reloads don't spawn
// multiple concurrent loops.

const db = require("./db");
const { sendMail, composeMessage } = require("./mailer");
const { timezoneForCountry, localTimeInZone } = require("./timezones");

const TICK_MS = 5000; // how often we evaluate who is due

function intervalSeconds(campaign) {
  const v = Number(campaign.intervalValue) || 0;
  switch (campaign.intervalUnit) {
    case "seconds":
      return v;
    case "minutes":
      return v * 60;
    case "hours":
      return v * 3600;
    case "days":
    default:
      return v * 86400;
  }
}

function totalMessages(campaign) {
  return 1 + (Number(campaign.followUpCount) || 0);
}

// Decide whether a recipient may receive their next message right now.
function isEligible(recipient, state, campaign, nowMs) {
  const sent = state.sentCount || 0;
  if (sent >= totalMessages(campaign)) return { ok: false, reason: "completed" };

  // Follow-up spacing.
  if (sent >= 1 && state.nextAt && nowMs < state.nextAt) {
    return { ok: false, reason: "waiting-interval" };
  }

  // 9 PM / local send-window gate: only send while it is within the configured
  // window in the recipient's own time zone.
  const tz = recipient.timezone || timezoneForCountry(recipient.country);
  const local = localTimeInZone(tz, new Date(nowMs));
  const start = Number(campaign.windowStartHour);
  const end = Number(campaign.windowEndHour);
  const inWindow =
    end > start
      ? local.hour >= start && local.hour < end
      : local.hour >= start || local.hour < end; // window wrapping past midnight
  if (!inWindow) {
    return { ok: false, reason: `outside-window (local ${local.hour}:00)` };
  }
  return { ok: true };
}

async function tick() {
  const store = db.read();
  if (!store.engine.running) return;

  const nowMs = Date.now();
  const campaign = store.campaign;

  // Global cadence: at most one send per cadenceSeconds.
  const cadenceMs = (Number(campaign.cadenceSeconds) || 30) * 1000;
  if (store.engine.lastSendAt && nowMs - new Date(store.engine.lastSendAt).getTime() < cadenceMs) {
    return;
  }

  const active = store.recipients.filter((r) => r.status !== "paused");

  // Build the list of recipients due for a message, then pick the one that has
  // waited longest (earliest nextAt; brand-new recipients first).
  const due = [];
  for (const r of active) {
    const state = store.schedule[r.id] || { sentCount: 0, nextAt: null, completed: false };
    const elig = isEligible(r, state, campaign, nowMs);
    if (elig.ok) due.push({ r, state });
  }
  if (due.length === 0) return;

  due.sort((a, b) => {
    const an = a.state.nextAt || 0;
    const bn = b.state.nextAt || 0;
    if (an !== bn) return an - bn;
    return Number(a.r.id) - Number(b.r.id);
  });

  const { r, state } = due[0];
  const isFollowup = (state.sentCount || 0) >= 1;
  const sequence = state.sentCount || 0; // 0 = initial, 1..n = follow-up #
  const followups = Array.isArray(campaign.followups) ? campaign.followups : [];
  const fu = isFollowup ? followups[sequence - 1] || followups[followups.length - 1] || {} : null;
  const greeting = isFollowup ? fu.greeting : campaign.initialGreeting;
  const body = isFollowup ? fu.body : campaign.initialBody;
  const text = composeMessage(greeting, body, r.name);
  const tz = r.timezone || timezoneForCountry(r.country);

  let outcome;
  try {
    outcome = await sendMail({
      settings: store.settings,
      to: r.email,
      toName: r.name,
      subject: campaign.subject,
      text,
    });
  } catch (err) {
    outcome = { error: err.message || String(err) };
  }

  // Persist result + schedule + counters in one atomic read-modify-write.
  db.update((s) => {
    const st = s.schedule[r.id] || { sentCount: 0, nextAt: null, completed: false };
    const failed = outcome && outcome.error;
    const seconds = intervalSeconds(s.campaign);

    s.results.unshift({
      id: db.nextId(s),
      recipientId: r.id,
      recipientEmail: r.email,
      recipientName: r.name,
      country: r.country,
      timezone: tz,
      type: isFollowup ? "followup" : "initial",
      sequence, // 0 initial, 1.. follow-up index
      label: isFollowup ? `Follow-up #${sequence}` : "Initial",
      subject: s.campaign.subject,
      greeting: `${greeting} ${r.name},`,
      body: text,
      status: failed ? "failed" : "sent",
      simulated: outcome && outcome.simulated ? true : false,
      messageId: outcome ? outcome.messageId : null,
      error: failed ? outcome.error : null,
      sentAt: new Date().toISOString(),
      localTimeAtSend: localTimeInZone(tz, new Date()).label,
    });

    if (!failed) {
      st.sentCount = (st.sentCount || 0) + 1;
      st.lastSentAt = Date.now();
      st.nextAt = Date.now() + seconds * 1000;
      st.completed = st.sentCount >= totalMessages(s.campaign);
      s.engine.totalSent = (s.engine.totalSent || 0) + 1;
      if (isFollowup) s.engine.followupsSent = (s.engine.followupsSent || 0) + 1;
      s.engine.lastSendAt = new Date().toISOString();
      db.addLog(
        s,
        "send",
        `${isFollowup ? `Follow-up #${sequence}` : "Initial"} sent to ${r.name} <${r.email}> (${r.country}, local ${localTimeInZone(tz).label})${outcome.simulated ? " [simulated]" : ""}`
      );
    } else {
      // On failure, retry this recipient on the next eligible tick.
      db.addLog(s, "error", `Send to ${r.email} failed: ${outcome.error}`);
    }
    s.schedule[r.id] = st;
  });
}

function getLoop() {
  if (!globalThis.__mailbotLoop) {
    globalThis.__mailbotLoop = { timer: null };
  }
  return globalThis.__mailbotLoop;
}

function start() {
  const loop = getLoop();
  db.update((s) => {
    s.engine.running = true;
    s.engine.startedAt = s.engine.startedAt || new Date().toISOString();
    db.addLog(s, "info", "Engine started.");
  });
  if (!loop.timer) {
    loop.timer = setInterval(() => {
      tick().catch((e) => {
        db.update((s) => db.addLog(s, "error", `Tick error: ${e.message}`));
      });
    }, TICK_MS);
    // Kick an immediate tick so the first send isn't delayed a whole interval.
    tick().catch(() => {});
  }
  return db.read().engine;
}

function stop() {
  const loop = getLoop();
  if (loop.timer) {
    clearInterval(loop.timer);
    loop.timer = null;
  }
  db.update((s) => {
    s.engine.running = false;
    db.addLog(s, "info", "Engine stopped.");
  });
  return db.read().engine;
}

// If the store says the engine should be running (e.g. after a server restart),
// make sure the loop is actually ticking.
function ensureLoop() {
  const store = db.read();
  const loop = getLoop();
  if (store.engine.running && !loop.timer) {
    loop.timer = setInterval(() => {
      tick().catch(() => {});
    }, TICK_MS);
  }
}

module.exports = { start, stop, tick, ensureLoop, intervalSeconds, totalMessages };
