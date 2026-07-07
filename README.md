# MailBot — Automated Email Bot

A timezone-aware email bot with a Next.js interface. It builds a recipient list,
sends an initial message plus configurable follow-ups over **SMTP**, starting
when it is **9:00 PM in each recipient's own time zone**, one message every 30
seconds. Everything is sent via API — no manual clicking. All activity is logged.

## Run

```bash
npm install
npm run build
npm run start      # http://localhost:3000   (or: npm run dev)
```

## How each requirement is met

| Spec | Where |
|---|---|
| Recipient list (email, name, country) + generated display | **Recipients** page → `app/recipients`, `app/api/recipients` |
| Logs all activity | **Activity Log** page → `lib/db.js addLog`, `app/api/logs` |
| I write the email content, editable anytime | **Message Editor** page → `app/campaign` |
| Greeting = my phrase + recipient name ("Hello" → "Hello Smith,") | `lib/mailer.js composeMessage` |
| Multiple follow-ups (count is configurable) | `followUpCount` → `lib/engine.js` |
| Configurable follow-up greeting & body | Message Editor |
| Configurable interval between messages | `intervalValue` / `intervalUnit` |
| Send time window | `windowStartHour` / `windowEndHour` |
| Starts at 9 PM in recipient's time zone, one every 30s | `lib/engine.js` (`isEligible`, `cadenceSeconds`), `lib/timezones.js` |
| Logs send time + counts follow-ups sent | Dashboard counters, `engine.followupsSent` |
| Results list + click-through detail page | **Results** → `app/results`, `app/results/[id]` |
| Next.js UI | entire `app/` (App Router) |
| SMTP sending via API | `lib/mailer.js` (nodemailer), `app/api/engine` |

## Try it in 60 seconds

1. **Recipients** → *Load demo list* (8 people across time zones).
2. **Message Editor** → tick **Test mode** (ignores the 9 PM gate), set interval to
   a few seconds, **Save**.
3. **Dashboard** → **Start Bot**. Watch counters and per-recipient progress update live.
4. **Results** → click any row to open its detail + full timeline.

Turn **Test mode** off to see the real behavior: the bot only sends to a
recipient while it is 9:00–11:00 PM in *their* time zone.

## Real SMTP

Sending defaults to **Simulate** mode (no real emails; everything is logged as
sent). To send for real, go to **SMTP Settings**, choose **SMTP**, and enter your
host / port / credentials (e.g. `smtp.gmail.com:587` with an app password).

## Notes / trade-offs

- Storage is a single JSON file (`data/db.json`) — perfect for one operator, no
  DB to set up. Swap `lib/db.js` for a real database to scale.
- The scheduler is an in-process loop (`setInterval`) that lives as long as
  `npm run start` runs. For always-on production use a persistent worker/queue.
- Country → time zone uses a representative IANA zone per country
  (`lib/timezones.js`); extend the map as needed.
