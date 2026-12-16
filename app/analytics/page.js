"use client";
import { useEffect, useState } from "react";
import { EVENT_LABELS } from "@/lib/config";

const fmt = (ms = 0) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
};
const levelColor = (l) => (l === "High" ? "text-rose-400" : l === "Medium" ? "text-amber-400" : "text-emerald-400");

export default function Analytics() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setSessions)
      .catch(() => setError("Could not load sessions. Check that MONGODB_URI is set and the database is reachable."));
  }, []);

  const open = async (id) => {
    setDetail({ loading: true });
    const r = await fetch(`/api/sessions/${id}`);
    setDetail(r.ok ? await r.json() : null);
  };

  const ended = (sessions || []).filter((s) => s.status === "ended");
  const avg = ended.length ? Math.round(ended.reduce((a, s) => a + s.riskScore, 0) / ended.length) : null;
  const totals = ended.reduce((acc, s) => {
    Object.entries(s.eventCounts || {}).forEach(([t, n]) => (acc[t] = (acc[t] || 0) + n));
    return acc;
  }, {});
  const maxTotal = Math.max(1, ...Object.values(totals));

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <h1 className="text-xl font-semibold text-cyan-400">Analytics</h1>
      {error && <p className="text-rose-400 text-sm">{error}</p>}
      {!sessions && !error && <p className="text-slate-400 text-sm">Loading…</p>}
      {sessions && sessions.length === 0 && <p className="text-slate-400 text-sm">No sessions yet. Run one from the Monitor page.</p>}

      {ended.length > 0 && (
        <section className="grid sm:grid-cols-[200px_1fr] gap-6">
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl p-5">
            <p className="text-sm text-slate-400">Average risk score</p>
            <p className="text-4xl font-semibold mt-1">{avg}</p>
            <p className="text-xs text-slate-500 mt-1">across {ended.length} ended sessions</p>
          </div>
          <div className="bg-[#1E293B] border border-slate-700 rounded-xl p-5 space-y-2">
            <p className="text-sm text-slate-400 mb-2">Events by type</p>
            {Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([t, n]) => (
              <div key={t} className="flex items-center gap-3 text-sm">
                <span className="w-36 shrink-0">{EVENT_LABELS[t]}</span>
                <div className="flex-1 bg-slate-800 rounded h-3"><div className="bg-cyan-500 h-3 rounded" style={{ width: `${(n / maxTotal) * 100}%` }} /></div>
                <span className="w-8 text-right text-slate-400">{n}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {sessions && sessions.length > 0 && (
        <section className="overflow-x-auto bg-[#1E293B] border border-slate-700 rounded-xl">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-400">
              <tr><th className="p-3">Started</th><th className="p-3">Duration</th><th className="p-3">Status</th><th className="p-3">Risk</th><th className="p-3">Events</th><th /></tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-t border-slate-700">
                  <td className="p-3">{new Date(s.startedAt).toLocaleString()}</td>
                  <td className="p-3">{s.status === "ended" ? fmt(s.durationMs) : "–"}</td>
                  <td className="p-3">{s.status}</td>
                  <td className={`p-3 ${levelColor(s.riskLevel)}`}>{s.status === "ended" ? `${s.riskScore} (${s.riskLevel})` : "–"}</td>
                  <td className="p-3">{s.eventCounts ? Object.values(s.eventCounts).reduce((a, b) => a + b, 0) : "–"}</td>
                  <td className="p-3"><button onClick={() => open(s.id)} className="text-cyan-400 hover:underline">Timeline</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {detail && !detail.loading && (
        <section className="bg-[#1E293B] border border-slate-700 rounded-xl p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-cyan-400">Event timeline</h2>
            <button onClick={() => setDetail(null)} className="text-sm text-slate-400 hover:text-slate-200">Close</button>
          </div>
          {detail.events.length === 0 ? (
            <p className="text-sm text-slate-400">No events were flagged in this session.</p>
          ) : (
            <ul className="text-sm space-y-1">
              {detail.events.map((e) => (
                <li key={e.id} className="flex gap-4">
                  <span className="w-20 text-slate-400 font-mono">{new Date(e.startedAt).toLocaleTimeString()}</span>
                  <span className="w-44">{EVENT_LABELS[e.type]}</span>
                  <span className="text-slate-400">{(e.durationMs / 1000).toFixed(1)} s · {e.severity}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
