"use client";
import { useEffect, useState, useCallback } from "react";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const d = await api("/api/engine");
    setData(d);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000); // live refresh
    return () => clearInterval(t);
  }, [load]);

  const act = async (action) => {
    const d = await api("/api/engine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setData(d);
    setToast(`Engine: ${action}`);
    setTimeout(() => setToast(""), 1500);
  };

  const seed = async () => {
    await api("/api/seed", { method: "POST" });
    await load();
    setToast("Demo recipients added");
    setTimeout(() => setToast(""), 1500);
  };

  if (!data) return <div className="empty">Loading…</div>;

  const { engine, stats, campaign, perRecipient } = data;
  const running = engine.running;
  const pct = stats.totalPlanned ? Math.round((stats.totalSent / stats.totalPlanned) * 100) : 0;

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">
        Bot status, live counters, and per-recipient send progress.
      </p>

      <div className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span className={`pill ${running ? "on" : "off"}`}>{running ? "● RUNNING" : "○ STOPPED"}</span>
          <span className="muted">
            {`Sends when it is ${fmtHour(campaign.windowStartHour)} in each recipient's time zone`}
            {" · "}1 message / {campaign.cadenceSeconds}s
          </span>
        </div>
        <div className="btn-row" style={{ marginTop: 0 }}>
          {running ? (
            <button className="btn danger" onClick={() => act("stop")}>Stop</button>
          ) : (
            <button className="btn green" onClick={() => act("start")}>Start Bot</button>
          )}
          <button className="btn secondary" onClick={() => act("tick")}>Send one now</button>
          <button className="btn secondary" onClick={() => act("reset")}>Reset</button>
        </div>
      </div>

      <div className="grid cols-4">
        <div className="stat"><div className="label">Recipients</div><div className="value">{stats.recipients}</div></div>
        <div className="stat"><div className="label">Messages sent</div><div className="value green">{stats.totalSent}</div></div>
        <div className="stat"><div className="label">Follow-ups sent</div><div className="value blue">{stats.followupsSent}</div></div>
        <div className="stat"><div className="label">Completed</div><div className="value">{stats.completedRecipients}/{stats.recipients}</div></div>
      </div>

      <div className="card section-gap">
        <h3>Overall progress — {stats.totalSent} / {stats.totalPlanned} planned messages ({pct}%)</h3>
        <div className="progress"><span style={{ width: `${pct}%` }} /></div>
      </div>

      <div className="card section-gap">
        <h3>Recipients — {campaign.followUpCount} follow-up(s) each, {intervalLabel(campaign)} apart</h3>
        {perRecipient.length === 0 ? (
          <div className="empty">
            No recipients yet. <button className="btn" onClick={seed} style={{ marginLeft: 10 }}>Load demo recipients</button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Country</th><th>Local time now</th><th>Sent</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {perRecipient.map((r) => {
                const gate = r.localHour < campaign.windowStartHour || (campaign.windowEndHour > campaign.windowStartHour && r.localHour >= campaign.windowEndHour);
                return (
                  <tr key={r.id}>
                    <td>{r.name || <span className="muted">—</span>}</td>
                    <td className="mono">{r.email}</td>
                    <td>{r.country} <span className="muted mono">({r.timezone})</span></td>
                    <td className="mono">{r.localTime}</td>
                    <td>{r.sentCount} / {r.total}</td>
                    <td>
                      {r.completed ? <span className="badge completed">Completed</span>
                        : gate ? <span className="badge" style={{ background: "rgba(139,155,178,.15)", color: "var(--muted)" }}>Waiting for {fmtHour(campaign.windowStartHour)}</span>
                        : <span className="badge active">In progress</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function fmtHour(h) {
  h = Number(h);
  const ampm = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${ampm}`;
}
function intervalLabel(c) {
  return `${c.intervalValue} ${c.intervalUnit}`;
}
