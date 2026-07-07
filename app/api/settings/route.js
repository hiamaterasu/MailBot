import { NextResponse } from "next/server";
const db = require("@/lib/db");

export const dynamic = "force-dynamic";

export async function GET() {
  const s = db.read().settings;
  // Never leak the SMTP password to the client.
  const { smtpPass, ...safe } = s;
  return NextResponse.json({ settings: { ...safe, smtpPassSet: !!smtpPass } });
}

const FIELDS = [
  "mode",
  "smtpHost",
  "smtpPort",
  "smtpSecure",
  "smtpUser",
  "smtpPass",
  "fromName",
  "fromEmail",
];

export async function PUT(req) {
  const patch = await req.json().catch(() => ({}));
  db.update((s) => {
    for (const f of FIELDS) {
      if (patch[f] === undefined) continue;
      if (f === "smtpPort") s.settings[f] = Number(patch[f]);
      else if (f === "smtpSecure") s.settings[f] = !!patch[f];
      else if (f === "smtpPass" && patch[f] === "") continue; // don't clear on empty
      else s.settings[f] = patch[f];
    }
    db.addLog(s, "info", `Settings updated (mode: ${s.settings.mode}).`);
  });
  const s = db.read().settings;
  const { smtpPass, ...safe } = s;
  return NextResponse.json({ settings: { ...safe, smtpPassSet: !!smtpPass } });
}
