import { NextResponse } from "next/server";
const db = require("@/lib/db");
const engine = require("@/lib/engine");
const { timezoneForCountry, localTimeInZone } = require("@/lib/timezones");

export const dynamic = "force-dynamic";

function status() {
  const s = db.read();
  engine.ensureLoop();
  const total = s.recipients.length;
  const totalPlanned = s.recipients.length * engine.totalMessages(s.campaign);
  let completed = 0;
  const perRecipient = s.recipients.map((r) => {
    const st = s.schedule[r.id] || { sentCount: 0, completed: false };
    if (st.completed) completed += 1;
    const tz = r.timezone || timezoneForCountry(r.country);
    return {
      id: r.id,
      name: r.name,
      email: r.email,
      country: r.country,
      timezone: tz,
      localTime: localTimeInZone(tz).label,
      localHour: localTimeInZone(tz).hour,
      sentCount: st.sentCount || 0,
      total: engine.totalMessages(s.campaign),
      completed: !!st.completed,
    };
  });
  return {
    engine: s.engine,
    campaign: s.campaign,
    stats: {
      recipients: total,
      totalPlanned,
      totalSent: s.engine.totalSent || 0,
      followupsSent: s.engine.followupsSent || 0,
      completedRecipients: completed,
      resultsCount: s.results.length,
    },
    perRecipient,
  };
}

export async function GET() {
  return NextResponse.json(status());
}

export async function POST(req) {
  const { action } = await req.json().catch(() => ({}));
  if (action === "start") engine.start();
  else if (action === "stop") engine.stop();
  else if (action === "tick") await engine.tick();
  else if (action === "reset") {
    engine.stop();
    db.update((s) => {
      s.schedule = {};
      for (const r of s.recipients) s.schedule[r.id] = { sentCount: 0, nextAt: null, completed: false };
      s.results = [];
      s.engine.totalSent = 0;
      s.engine.followupsSent = 0;
      s.engine.lastSendAt = null;
      s.engine.startedAt = null;
      db.addLog(s, "warn", "Engine reset — schedule and results cleared.");
    });
  } else {
    return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
  return NextResponse.json(status());
}
