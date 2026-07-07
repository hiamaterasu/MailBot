"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

async function api(path) {
  const res = await fetch(path, { cache: "no-store" });
  return res.json();
}

export default function ResultDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    api(`/api/results/${id}`).then((d) => {
      if (d.error) setErr(true);
      else setData(d);
    });
  }, [id]);

  if (err) return <div className="empty">Result not found. <Link href="/results">Back to results</Link></div>;
  if (!data) return <div className="empty">Loading…</div>;

  const { result, timeline } = data;

  return (
    <div>
      <p><Link href="/results">← Back to results</Link></p>
      <h1 className="page-title">{result.label} → {result.recipientName}</h1>
      <p className="page-sub">
        <span className={`badge ${result.status}`}>{result.status}</span>{" "}
        {result.simulated && <span className="muted">simulated send · </span>}
        Message ID <span className="mono">{result.messageId || "—"}</span>
      </p>

      <div className="grid cols-2">
        <div className="card">
          <h3>Delivery details</h3>
          <table>
            <tbody>
              <tr><td className="muted">Recipient</td><td>{result.recipientName}</td></tr>
              <tr><td className="muted">Email</td><td className="mono">{result.recipientEmail}</td></tr>
              <tr><td className="muted">Country</td><td>{result.country}</td></tr>
              <tr><td className="muted">Time zone</td><td className="mono">{result.timezone}</td></tr>
              <tr><td className="muted">Message type</td><td>{result.label}</td></tr>
              <tr><td className="muted">Sent at (server)</td><td className="mono">{new Date(result.sentAt).toLocaleString()}</td></tr>
              <tr><td className="muted">Recipient local time</td><td className="mono">{result.localTimeAtSend}</td></tr>
              {result.error && <tr><td className="muted">Error</td><td style={{ color: "var(--danger)" }}>{result.error}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3>Message content</h3>
          <label>Subject</label>
          <pre className="body">{result.subject}</pre>
          <label>Body (greeting + name completed)</label>
          <pre className="body">{result.body}</pre>
        </div>
      </div>

      <div className="card section-gap">
        <h3>Full timeline for {result.recipientName} ({timeline.length} message{timeline.length !== 1 ? "s" : ""})</h3>
        <table>
          <thead><tr><th>#</th><th>Type</th><th>Sent at</th><th>Local time</th><th>Status</th></tr></thead>
          <tbody>
            {timeline.map((t, i) => (
              <tr key={t.id} className={t.id === result.id ? "" : "clickable"}>
                <td>{i + 1}</td>
                <td><span className={`badge ${t.type}`}>{t.label}</span></td>
                <td className="mono">{new Date(t.sentAt).toLocaleString()}</td>
                <td className="mono muted">{t.localTimeAtSend}</td>
                <td><span className={`badge ${t.status}`}>{t.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
