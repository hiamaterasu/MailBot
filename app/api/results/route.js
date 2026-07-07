import { NextResponse } from "next/server";
const db = require("@/lib/db");
const { composeMessage } = require("@/lib/mailer");
const { timezoneForCountry, localTimeInZone } = require("@/lib/timezones");

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ results: db.read().results });
}

const DEMO_RECIPIENTS = [
  { email: "smith@example.com", name: "Smith", country: "United States" },
  { email: "tanaka@example.com", name: "Tanaka", country: "Japan" },
  { email: "muller@example.com", name: "Muller", country: "Germany" },
  { email: "sharma@example.com", name: "Sharma", country: "India" },
  { email: "dubois@example.com", name: "Dubois", country: "France" },
  { email: "silva@example.com", name: "Silva", country: "Brazil" },
];

// POST generates sample results so the Results page can be previewed without
// actually running the bot. It does not send any real email.
export async function POST() {
  const out = db.update((s) => {
    // Make sure there are some recipients to attribute results to.
    if (s.recipients.length === 0) {
      for (const item of DEMO_RECIPIENTS) {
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
      }
    }

    const campaign = s.campaign;
    const followups = Array.isArray(campaign.followups) ? campaign.followups : [];
    const totalPerPerson = 1 + followups.length;

    s.results = [];
    let totalSent = 0;
    let followupsSent = 0;

    // Walk backwards from "now" so the newest sample looks recent.
    let clock = Date.now() - 3 * 60 * 60 * 1000; // start 3h ago
    const stepMs = 30 * 1000; // 30s cadence, matching the real engine

    s.recipients.forEach((r, ri) => {
      const tz = r.timezone || timezoneForCountry(r.country);
      // Vary how far each recipient has progressed so the list looks realistic.
      const sentForThis = 1 + (ri % totalPerPerson); // between 1 and total
      for (let seq = 0; seq < sentForThis; seq++) {
        const isFollowup = seq >= 1;
        const fu = isFollowup ? followups[seq - 1] || {} : null;
        const greeting = isFollowup ? fu.greeting || "Hi again" : campaign.initialGreeting;
        const body = isFollowup ? fu.body || "" : campaign.initialBody;
        const text = composeMessage(greeting, body, r.name);
        const sentAt = new Date(clock);
        clock += stepMs;
        // Make one message look failed to show that state too.
        const failed = ri === 3 && seq === 0;
        s.results.unshift({
          id: db.nextId(s),
          recipientId: r.id,
          recipientEmail: r.email,
          recipientName: r.name,
          country: r.country,
          timezone: tz,
          type: isFollowup ? "followup" : "initial",
          sequence: seq,
          label: isFollowup ? `Follow-up #${seq}` : "Initial",
          subject: campaign.subject,
          greeting: `${greeting} ${r.name},`,
          body: text,
          status: failed ? "failed" : "sent",
          simulated: true,
          messageId: failed ? null : `sample-${r.id}-${seq}`,
          error: failed ? "SMTP connection refused (sample)" : null,
          sentAt: sentAt.toISOString(),
          localTimeAtSend: localTimeInZone(tz, sentAt).label,
        });
        if (!failed) {
          totalSent += 1;
          if (isFollowup) followupsSent += 1;
        }
      }
      const st = s.schedule[r.id] || { sentCount: 0, nextAt: null, completed: false };
      st.sentCount = sentForThis;
      st.completed = sentForThis >= totalPerPerson;
      s.schedule[r.id] = st;
    });

    s.engine.totalSent = totalSent;
    s.engine.followupsSent = followupsSent;
    s.engine.lastSendAt = new Date(clock).toISOString();
    db.addLog(s, "info", `Generated ${s.results.length} sample result(s) for preview.`);
    return { count: s.results.length };
  });

  return NextResponse.json(out);
}

export async function DELETE() {
  db.update((s) => {
    s.results = [];
    for (const id of Object.keys(s.schedule)) {
      s.schedule[id] = { sentCount: 0, nextAt: null, completed: false };
    }
    s.engine.totalSent = 0;
    s.engine.followupsSent = 0;
    db.addLog(s, "warn", "Results cleared.");
  });
  return NextResponse.json({ ok: true });
}
