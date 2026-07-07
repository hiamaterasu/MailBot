import { NextResponse } from "next/server";
const db = require("@/lib/db");
const { timezoneForCountry } = require("@/lib/timezones");

export const dynamic = "force-dynamic";

export async function PUT(req, { params }) {
  const patch = await req.json().catch(() => ({}));
  const updated = db.update((s) => {
    const r = s.recipients.find((x) => x.id === params.id);
    if (!r) return null;
    if (patch.email !== undefined) r.email = String(patch.email).trim();
    if (patch.name !== undefined) r.name = String(patch.name).trim();
    if (patch.country !== undefined) {
      r.country = String(patch.country).trim();
      r.timezone = timezoneForCountry(r.country);
    }
    if (patch.status !== undefined) r.status = patch.status;
    return r;
  });
  if (!updated) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ recipient: updated });
}

export async function DELETE(req, { params }) {
  db.update((s) => {
    s.recipients = s.recipients.filter((x) => x.id !== params.id);
    delete s.schedule[params.id];
    db.addLog(s, "info", `Removed recipient ${params.id}.`);
  });
  return NextResponse.json({ ok: true });
}
