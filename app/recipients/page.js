"use client";
import { useEffect, useState, useCallback } from "react";

async function api(path, opts) {
  const res = await fetch(path, { cache: "no-store", ...opts });
  return res.json();
}

export default function RecipientsPage() {
  const [recipients, setRecipients] = useState([]);
  const [form, setForm] = useState({ email: "", name: "", country: "" });
  const [csv, setCsv] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const d = await api("/api/recipients");
    setRecipients(d.recipients || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 1600); };

  const addOne = async (e) => {
    e.preventDefault();
    if (!form.email) return;
    await api("/api/recipients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ email: "", name: "", country: "" });
    await load();
    flash("Recipient added");
  };

  const importCsv = async () => {
    if (!csv.trim()) return;
    const d = await api("/api/recipients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv }),
    });
    setCsv("");
    await load();
    flash(`Imported ${d.added} recipient(s)`);
  };

  const seed = async () => { await api("/api/seed", { method: "POST" }); await load(); flash("Demo recipients loaded"); };
  const remove = async (id) => { await api(`/api/recipients/${id}`, { method: "DELETE" }); await load(); };
  const clearAll = async () => { if (confirm("Remove ALL recipients?")) { await api("/api/recipients", { method: "DELETE" }); await load(); } };

  return (
    <div>
      <h1 className="page-title">Recipients</h1>
      <p className="page-sub">The list of people to email — address, name, and country (country sets the time zone).</p>

      <div className="grid cols-2">
        <div className="card">
          <h3>Add a recipient</h3>
          <form onSubmit={addOne}>
            <label>Email address</label>
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="smith@example.com" />
            <label>Recipient name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Smith" />
            <label>Country</label>
            <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="United States" />
            <div className="btn-row">
              <button className="btn" type="submit">Add recipient</button>
              <button className="btn secondary" type="button" onClick={seed}>Load demo list</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Bulk import (CSV)</h3>
          <p className="hint">One per line: <span className="mono">email, name, country</span></p>
          <textarea value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"jane@acme.com, Jane, United Kingdom\nkato@acme.jp, Kato, Japan"} style={{ minHeight: 150 }} />
          <div className="btn-row">
            <button className="btn" onClick={importCsv}>Import list</button>
          </div>
        </div>
      </div>

      <div className="card section-gap">
        <h3 style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Recipient list ({recipients.length})</span>
          {recipients.length > 0 && <button className="btn danger" onClick={clearAll} style={{ padding: "4px 12px" }}>Clear all</button>}
        </h3>
        {recipients.length === 0 ? (
          <div className="empty">No recipients yet. Add one above or load the demo list.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Country</th><th>Time zone</th><th>Progress</th><th></th></tr>
            </thead>
            <tbody>
              {recipients.map((r) => (
                <tr key={r.id}>
                  <td>{r.name || <span className="muted">—</span>}</td>
                  <td className="mono">{r.email}</td>
                  <td>{r.country || <span className="muted">—</span>}</td>
                  <td className="mono muted">{r.timezone}</td>
                  <td>{r.sentCount || 0} sent {r.completed ? <span className="badge completed">done</span> : null}</td>
                  <td><button className="btn secondary" style={{ padding: "3px 10px" }} onClick={() => remove(r.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
