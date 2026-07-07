import { NextResponse } from "next/server";
const db = require("@/lib/db");

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ campaign: db.read().campaign });
}

const FIELDS = [
  "subject",
  "initialGreeting",
  "initialBody",
  "followUpCount",
  "intervalValue",
  "intervalUnit",
  "windowStartHour",
  "windowEndHour",
  "cadenceSeconds",
];

export async function PUT(req) {
  const patch = await req.json().catch(() => ({}));
  const campaign = db.update((s) => {
    for (const f of FIELDS) {
      if (patch[f] === undefined) continue;
      if (["followUpCount", "intervalValue", "windowStartHour", "windowEndHour", "cadenceSeconds"].includes(f)) {
        s.campaign[f] = Number(patch[f]);
      } else {
        s.campaign[f] = patch[f];
      }
    }
    // Accept the per-follow-up message array.
    if (Array.isArray(patch.followups)) {
      s.campaign.followups = patch.followups.map((f) => ({
        greeting: (f && f.greeting) || "",
        body: (f && f.body) || "",
      }));
      // The array is the source of truth for how many follow-ups exist.
      if (patch.followUpCount === undefined) {
        s.campaign.followUpCount = s.campaign.followups.length;
      }
    }
    // Keep followUpCount and the followups array consistent.
    db.normalizeFollowups(s.campaign);
    db.addLog(s, "info", "Campaign settings updated.");
    return s.campaign;
  });
  return NextResponse.json({ campaign });
}
