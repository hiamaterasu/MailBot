"use client";
import { useEffect, useState, useCallback } from "react";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

export default function LogsPage() {
  const [logs, setLogs] = useState([]);

  const load = useCallback(async () => {
    const d = await api("/api/logs");
    setLogs(d.logs || []);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const clear = async () => { await api("/api/logs", { method: "DELETE" }); await load(); };

  return (
    <div>
      <h1 className="page-title">Activity Log</h1>
      <p className="page-sub">Every action the bot takes is recorded here, newest first.</p>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          <span className="muted">{logs.length} entries</span>
          {logs.length > 0 && <button className="btn secondary" style={{ padding: "3px 12px" }} onClick={clear}>Clear log</button>}
        </div>
        {logs.length === 0 ? (
          <div className="empty">No activity yet.</div>
        ) : (
          <div>
            {logs.map((l) => (
              <div className="log-line" key={l.id}>
                <span className="ts">{new Date(l.ts).toLocaleTimeString()}</span>
                <span className={`lvl ${l.level}`}>{l.level.toUpperCase()}</span>
                <span>{l.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
