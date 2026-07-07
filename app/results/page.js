"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

export default function ResultsPage() {
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    const d = await api("/api/results");
    setResults(d.results || []);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const loadSample = async () => {
    setBusy(true);
    await api("/api/results", { method: "POST" });
    await load();
    setBusy(false);
  };
  const clearResults = async () => {
    setBusy(true);
    await api("/api/results", { method: "DELETE" });
    await load();
    setBusy(false);
  };

  return (
    <div>
      <h1 className="page-title">Results</h1>
      <p className="page-sub">Every message the bot has sent. Click a row to open its detail page.</p>

      <div className="btn-row" style={{ marginTop: 0, marginBottom: 16 }}>
        <button className="btn secondary" onClick={loadSample} disabled={busy}>Load sample data</button>
        {results.length > 0 && <button className="btn secondary" onClick={clearResults} disabled={busy}>Clear results</button>}
      </div>

      <div className="card">
        {results.length === 0 ? (
          <div className="empty">
            No messages sent yet. Start the bot from the Dashboard, or click <b>Load sample data</b> to preview this page.
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Sent at</th><th>Type</th><th>Recipient</th><th>Country</th><th>Local time</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className="clickable" onClick={() => router.push(`/results/${r.id}`)}>
                  <td className="mono">{new Date(r.sentAt).toLocaleString()}</td>
                  <td><span className={`badge ${r.type}`}>{r.label}</span></td>
                  <td>{r.recipientName} <span className="muted mono">{r.recipientEmail}</span></td>
                  <td>{r.country}</td>
                  <td className="mono muted">{r.localTimeAtSend}</td>
                  <td>
                    <span className={`badge ${r.status}`}>{r.status}</span>
                    {r.simulated && <span className="muted" style={{ marginLeft: 6, fontSize: 11 }}>sim</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
