import { NextResponse } from "next/server";
const db = require("@/lib/db");
const { timezoneForCountry } = require("@/lib/timezones");

export const dynamic = "force-dynamic";

const DEMO = [
  { email: "smith@example.com", name: "Smith", country: "United States" },
  { email: "tanaka@example.com", name: "Tanaka", country: "Japan" },
  { email: "muller@example.com", name: "Muller", country: "Germany" },
  { email: "sharma@example.com", name: "Sharma", country: "India" },
  { email: "dubois@example.com", name: "Dubois", country: "France" },
  { email: "silva@example.com", name: "Silva", country: "Brazil" },
  { email: "chen@example.com", name: "Chen", country: "Singapore" },
  { email: "okonkwo@example.com", name: "Okonkwo", country: "Nigeria" },
];

export async function POST() {
  const added = db.update((s) => {
    const list = [];
    for (const item of DEMO) {
      const rec = {
        id: db.nextId(s),
        email: item.email,
        name: item.name,
        country: item.country,
        timezone: timezoneForCountry(item.country),
        status: "active",
        createdAt: new Date().toISOString(),
      };
      s.recipients.push(rec);
      s.schedule[rec.id] = { sentCount: 0, nextAt: null, completed: false };
      list.push(rec);
    }
    db.addLog(s, "info", `Seeded ${list.length} demo recipients.`);
    return list;
  });
  return NextResponse.json({ added: added.length });
}
