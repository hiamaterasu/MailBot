"use client";
import { useEffect, useState, useCallback } from "react";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
function hourLabel(h) {
  const ampm = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${ampm}`;
}

const DEFAULT_FOLLOWUP = {
  greeting: "Following up",
  body: "Just checking back in — a quick reply would be great.\n\nBest regards,\nThe Team",
};

export default function CampaignPage() {
  const [c, setC] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const d = await api("/api/campaign");
    setC(d.campaign);
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setC((prev) => ({ ...prev, [k]: v }));

  // Update one field of one follow-up message.
  const setFollowup = (i, key, value) =>
    setC((prev) => {
      const followups = prev.followups.map((f, idx) => (idx === i ? { ...f, [key]: value } : f));
      return { ...prev, followups };
    });

  // Resize the follow-up list to `n` messages (adds editable blocks or trims).
  const setCount = (n) =>
    setC((prev) => {
      let count = parseInt(n, 10);
      if (isNaN(count) || count < 0) count = 0;
      if (count > 20) count = 20;
      const followups = prev.followups.slice();
      while (followups.length < count) {
        const last = followups[followups.length - 1] || DEFAULT_FOLLOWUP;
        followups.push({ greeting: last.greeting, body: last.body });
      }
      followups.length = count;
      return { ...prev, followUpCount: count, followups };
    });

  const removeFollowup = (i) =>
    setC((prev) => {
      const followups = prev.followups.filter((_, idx) => idx !== i);
      return { ...prev, followups, followUpCount: followups.length };
    });

  const addFollowup = () => setCount((c?.followUpCount || 0) + 1);

  const save = async () => {
    const d = await api("/api/campaign", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(c),
    });
    setC(d.campaign);
    setToast("Saved");
    setTimeout(() => setToast(""), 1500);
  };

  if (!c) return <div className="empty">Loading…</div>;

  const previewInitial = `${c.initialGreeting} Smith,\n\n${c.initialBody}`;

  return (
    <div>
      <h1 className="page-title">Message Editor</h1>
      <p className="page-sub">
        Write the message content and control follow-ups, timing, and the send window.
        The bot appends the recipient's name to your greeting — e.g. <b>"{c.initialGreeting} Smith,"</b>
      </p>

      <div className="card">
        <h3>Subject</h3>
        <input value={c.subject} onChange={(e) => set("subject", e.target.value)} />
      </div>

      <div className="card section-gap">
        <h3>Initial message</h3>
        <div className="grid cols-2">
          <div>
            <label>Greeting phrase (name is appended automatically)</label>
            <input value={c.initialGreeting} onChange={(e) => set("initialGreeting", e.target.value)} placeholder="Hello" />
            <label>Message body</label>
            <textarea value={c.initialBody} onChange={(e) => set("initialBody", e.target.value)} style={{ minHeight: 150 }} />
          </div>
          <div>
            <label>Preview</label>
            <pre className="body" style={{ minHeight: 150 }}>{previewInitial}</pre>
          </div>
        </div>
      </div>

      <div className="card section-gap">
        <h3 style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Follow-up messages ({c.followUpCount})</span>
          <span style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 400 }}>
            <span className="muted" style={{ fontSize: 12 }}>Number of follow-ups</span>
            <input
              type="number"
              min="0"
              max="20"
              value={c.followUpCount}
              onChange={(e) => setCount(e.target.value)}
              style={{ width: 80 }}
            />
          </span>
        </h3>
        <p className="hint" style={{ marginTop: 0 }}>
          Each follow-up below is sent in order, one interval apart. Total per person = 1 initial + {c.followUpCount} follow-up(s).
        </p>

        {c.followups.length === 0 ? (
          <div className="empty">No follow-ups. Only the initial message will be sent.</div>
        ) : (
          <div className="grid cols-2">
            {c.followups.map((f, i) => (
              <div key={i} className="card" style={{ background: "var(--panel-2)" }}>
                <h3 style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span><span className="badge followup">Follow-up #{i + 1}</span></span>
                  <button className="btn danger" style={{ padding: "3px 10px" }} onClick={() => removeFollowup(i)}>Remove</button>
                </h3>
                <label>Greeting phrase (name appended automatically)</label>
                <input value={f.greeting} onChange={(e) => setFollowup(i, "greeting", e.target.value)} placeholder="Hi again" />
                <label>Message body</label>
                <textarea value={f.body} onChange={(e) => setFollowup(i, "body", e.target.value)} style={{ minHeight: 120 }} />
                <label>Preview</label>
                <pre className="body">{`${f.greeting} Smith,\n\n${f.body}`}</pre>
              </div>
            ))}
          </div>
        )}

        <div className="btn-row">
          <button className="btn secondary" onClick={addFollowup}>+ Add follow-up</button>
        </div>
      </div>

      <div className="card section-gap">
        <h3>Timing rules</h3>
        <div className="grid cols-2">
          <div>
            <label>Interval between messages</label>
            <div className="row">
              <input type="number" min="0" value={c.intervalValue} onChange={(e) => set("intervalValue", e.target.value)} />
              <select value={c.intervalUnit} onChange={(e) => set("intervalUnit", e.target.value)}>
                <option value="seconds">seconds</option>
                <option value="minutes">minutes</option>
                <option value="hours">hours</option>
                <option value="days">days</option>
              </select>
            </div>
            <p className="hint">Wait time before the next follow-up to the same person.</p>
          </div>
          <div>
            <label>Global send cadence (seconds)</label>
            <input type="number" min="1" value={c.cadenceSeconds} onChange={(e) => set("cadenceSeconds", e.target.value)} />
            <p className="hint">One message is sent every N seconds (spec: 30s).</p>
          </div>
        </div>

        <div className="grid cols-2 section-gap">
          <div>
            <label>Start sending at (recipient local time)</label>
            <select value={c.windowStartHour} onChange={(e) => set("windowStartHour", e.target.value)}>
              {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </select>
            <p className="hint">Spec default: 9:00 PM in each recipient's time zone.</p>
          </div>
          <div>
            <label>Stop sending after (recipient local time)</label>
            <select value={c.windowEndHour} onChange={(e) => set("windowEndHour", e.target.value)}>
              {HOURS.map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
            </select>
            <p className="hint">Sends only inside this local time window.</p>
          </div>
        </div>
      </div>

      <div className="btn-row">
        <button className="btn" onClick={save}>Save all settings</button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
