"use client";
import { useEffect, useState, useCallback } from "react";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

export default function SettingsPage() {
  const [s, setS] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const d = await api("/api/settings");
    setS({ ...d.settings, smtpPass: "" });
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setS((prev) => ({ ...prev, [k]: v }));

  const save = async () => {
    await api("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    await load();
    setToast("Settings saved");
    setTimeout(() => setToast(""), 1500);
  };

  if (!s) return <div className="empty">Loading…</div>;

  return (
    <div>
      <h1 className="page-title">SMTP Settings</h1>
      <p className="page-sub">Emails are sent over SMTP via the API. Leave in Simulate mode to demo without real credentials.</p>

      <div className="card">
        <h3>Sending mode</h3>
        <div className="row">
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="radio" style={{ width: 18 }} checked={s.mode === "simulate"} onChange={() => set("mode", "simulate")} />
            <span>Simulate (no real emails — logged as sent)</span>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <input type="radio" style={{ width: 18 }} checked={s.mode === "smtp"} onChange={() => set("mode", "smtp")} />
            <span>SMTP (send real emails)</span>
          </label>
        </div>
      </div>

      <div className="card section-gap">
        <h3>SMTP server</h3>
        <div className="grid cols-2">
          <div>
            <label>Host</label>
            <input value={s.smtpHost} onChange={(e) => set("smtpHost", e.target.value)} placeholder="smtp.gmail.com" />
          </div>
          <div>
            <label>Port</label>
            <input type="number" value={s.smtpPort} onChange={(e) => set("smtpPort", e.target.value)} placeholder="587" />
          </div>
        </div>
        <div className="grid cols-2">
          <div>
            <label>Username</label>
            <input value={s.smtpUser} onChange={(e) => set("smtpUser", e.target.value)} placeholder="you@gmail.com" />
          </div>
          <div>
            <label>Password {s.smtpPassSet && <span className="muted">(already set — leave blank to keep)</span>}</label>
            <input type="password" value={s.smtpPass} onChange={(e) => set("smtpPass", e.target.value)} placeholder="••••••••" />
          </div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
          <input type="checkbox" style={{ width: 18 }} checked={!!s.smtpSecure} onChange={(e) => set("smtpSecure", e.target.checked)} />
          <span>Use TLS/SSL (secure connection, usually port 465)</span>
        </label>
      </div>

      <div className="card section-gap">
        <h3>From identity</h3>
        <div className="grid cols-2">
          <div><label>From name</label><input value={s.fromName} onChange={(e) => set("fromName", e.target.value)} /></div>
          <div><label>From email</label><input value={s.fromEmail} onChange={(e) => set("fromEmail", e.target.value)} /></div>
        </div>
      </div>

      <div className="btn-row">
        <button className="btn" onClick={save}>Save settings</button>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
