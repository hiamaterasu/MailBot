import { NextResponse } from "next/server";
const db = require("@/lib/db");
const { timezoneForCountry } = require("@/lib/timezones");

export const dynamic = "force-dynamic";

export async function GET() {
  const s = db.read();
  const withState = s.recipients.map((r) => {
    const st = s.schedule[r.id] || { sentCount: 0, completed: false };
    return { ...r, sentCount: st.sentCount || 0, completed: !!st.completed };
  });
  return NextResponse.json({ recipients: withState });
}

function parseCsv(csv) {
  // columns: email, name, country  (header optional)
  const rows = [];
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const cols = line.split(",").map((c) => c.trim());
    if (/^e-?mail$/i.test(cols[0])) continue; // skip header
    if (!cols[0] || !cols[0].includes("@")) continue;
    rows.push({ email: cols[0], name: cols[1] || "", country: cols[2] || "" });
  }
  return rows;
}

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  let incoming = [];
  if (Array.isArray(body.recipients)) incoming = body.recipients;
  else if (body.csv) incoming = parseCsv(body.csv);
  else if (body.email) incoming = [body];

  const created = db.update((s) => {
    const added = [];
    for (const item of incoming) {
      if (!item.email) continue;
      const rec = {
        id: db.nextId(s),
        email: String(item.email).trim(),
        name: String(item.name || "").trim(),
        country: String(item.country || "").trim(),
        timezone: timezoneForCountry(item.country),
        status: "active",
        createdAt: new Date().toISOString(),
      };
      s.recipients.push(rec);
      s.schedule[rec.id] = { sentCount: 0, nextAt: null, completed: false };
      added.push(rec);
    }
    db.addLog(s, "info", `Added ${added.length} recipient(s).`);
    return added;
  });

  return NextResponse.json({ added: created.length, recipients: created });
}

export async function DELETE() {
  db.update((s) => {
    s.recipients = [];
    s.schedule = {};
    db.addLog(s, "warn", "All recipients cleared.");
  });
  return NextResponse.json({ ok: true });
}
