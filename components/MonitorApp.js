"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import useDetector from "@/hooks/useDetector";
import { createEventDetector } from "@/lib/eventDetector";
import { averageDescriptors, describeFace, descriptorDistance, loadFaceId } from "@/lib/identity";
import { DEFAULT_BASELINE, averageBaseline } from "@/lib/signals";
import { DETECTION as D, EVENT_LABELS } from "@/lib/config";

const RES = { width: 480, height: 360 };
const FLUSH_MS = 5000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export default function MonitorApp() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionRef = useRef(null);
  const eventDetectorRef = useRef(null);
  const bufferRef = useRef([]);
  const flushingRef = useRef(false);
  const identityRef = useRef({ descriptor: null, strikes: 0, mismatch: false, checking: false });
  const baselineRef = useRef(DEFAULT_BASELINE);

  const [status, setStatus] = useState({ modelReady: false, faceDetected: false, facesCount: 0, raw: null, flags: {} });
  const [idReady, setIdReady] = useState(false);
  const [idDist, setIdDist] = useState(null);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [recent, setRecent] = useState([]);
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleFrame = useCallback((f) => {
    if (!sessionRef.current) return;
    const id = identityRef.current;
    if (!f.faceDetected) {
      id.strikes = 0;
      id.mismatch = false;
    }
    eventDetectorRef.current?.push({
      ts: f.ts,
      faceDetected: f.faceDetected,
      facesCount: f.facesCount,
      lookingAway: f.flags.lookingAway,
      headTilted: f.flags.headTilted,
      mouthOpen: f.flags.mouthOpen,
      identityMismatch: id.mismatch,
    });
  }, []);

  const handleUpdate = useCallback((next) => setStatus((prev) => ({ ...prev, ...next })), []);

  const { latestFrameRef } = useDetector(webcamRef, canvasRef, { onUpdate: handleUpdate, onFrame: handleFrame, baselineRef });

  const flushEvents = useCallback(async () => {
    const s = sessionRef.current;
    if (!s || flushingRef.current || bufferRef.current.length === 0) return;
    flushingRef.current = true;
    const batch = bufferRef.current.splice(0);
    try {
      const res = await fetch(`/api/sessions/${s.id}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ events: batch }),
      });
      if (!res.ok) throw new Error("Upload failed");
    } catch {
      bufferRef.current.unshift(...batch); // keep them and retry on the next tick
    } finally {
      flushingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    const tick = setInterval(() => setElapsed(Date.now() - session.startedAt), 1000);
    const flush = setInterval(flushEvents, FLUSH_MS);
    return () => {
      clearInterval(tick);
      clearInterval(flush);
    };
  }, [session, flushEvents]);

  useEffect(() => {
    loadFaceId().then(() => setIdReady(true)).catch(() => setError("Could not load the face recognition model."));
  }, []);

  // While a session runs, compare the face on camera with the registered one.
  useEffect(() => {
    if (!session) return;
    const check = setInterval(async () => {
      const id = identityRef.current;
      const video = webcamRef.current?.video;
      if (id.checking || !id.descriptor || !video || !latestFrameRef.current?.faceDetected) return;
      id.checking = true;
      try {
        const d = await describeFace(video);
        if (d) {
          const dist = descriptorDistance(id.descriptor, d);
          setIdDist(dist);
          id.strikes = dist > D.IDENTITY_DISTANCE ? id.strikes + 1 : 0;
          id.mismatch = id.strikes >= D.IDENTITY_STRIKES;
        }
      } catch (e) {
        console.error(e);
      }
      id.checking = false;
    }, D.IDENTITY_CHECK_MS);
    return () => clearInterval(check);
  }, [session, latestFrameRef]);

  const registerFace = async () => {
    setError("");
    setBusy(true);
    setMessage("Look straight at the camera and hold still…");
    const raws = [];
    const descriptors = [];
    try {
      for (let i = 0; i < 10; i++) {
        const f = latestFrameRef.current;
        if (f?.faceDetected && f.facesCount === 1 && f.raw) {
          raws.push(f.raw);
          if (i % 2 === 0) {
            const d = await describeFace(webcamRef.current.video);
            if (d) descriptors.push(d);
          }
        }
        await sleep(150);
      }
    } catch (e) {
      console.error(e);
    }
    if (raws.length < 6 || descriptors.length < 3) {
      setMessage("");
      setError("Could not capture a steady face. Make sure only you are in frame, well lit, and try again.");
    } else {
      baselineRef.current = averageBaseline(raws);
      identityRef.current = { descriptor: averageDescriptors(descriptors), strikes: 0, mismatch: false, checking: false };
      setRegistered(true);
      setMessage("Face registered. You can start the session.");
    }
    setBusy(false);
  };

  const startSession = async () => {
    setError("");
    setSummary(null);
    setIdDist(null);
    identityRef.current.strikes = 0;
    identityRef.current.mismatch = false;
    setBusy(true);
    try {
      const res = await fetch("/api/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!res.ok) throw new Error();
      const { id, startedAt } = await res.json();
      bufferRef.current = [];
      eventDetectorRef.current = createEventDetector((ev) => {
        bufferRef.current.push(ev);
        setRecent((r) => [ev, ...r].slice(0, 6));
      });
      sessionRef.current = { id, startedAt: Date.parse(startedAt) };
      setRecent([]);
      setElapsed(0);
      setSession({ id, startedAt: Date.parse(startedAt) });
      setMessage("");
    } catch {
      setError("Could not start the session. Check that MONGODB_URI is set and the database is reachable.");
    }
    setBusy(false);
  };

  const endSession = async () => {
    const s = sessionRef.current;
    if (!s) return;
    setBusy(true);
    eventDetectorRef.current?.flush();
    while (flushingRef.current) await sleep(50);
    await flushEvents();
    sessionRef.current = null;
    try {
      if (bufferRef.current.length > 0) throw new Error("unsent");
      const res = await fetch(`/api/sessions/${s.id}`, { method: "PATCH" });
      if (!res.ok) throw new Error();
      setSummary(await res.json());
    } catch {
      setError("The session ended, but some events could not be saved. Check your connection.");
    }
    setSession(null);
    setBusy(false);
  };

  const live = session !== null;
  const ready = status.modelReady;
  const tone = (ok) => (ok ? "text-emerald-400" : "text-rose-500");

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
      <section className="space-y-6">
        <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-black" style={{ width: RES.width, height: RES.height, maxWidth: "100%" }}>
          <Webcam width={RES.width} height={RES.height} videoConstraints={{ ...RES, facingMode: "user" }} ref={webcamRef} className="absolute inset-0" />
          <canvas ref={canvasRef} width={RES.width} height={RES.height} className="absolute inset-0" />
          {!ready && !status.error && (
            <div className="absolute inset-0 grid place-items-center bg-black/60 text-sm text-slate-300">Loading face model…</div>
          )}
        </div>

        <div className="bg-[#1E293B] rounded-xl p-6 border border-slate-700 space-y-4 max-w-xl">
          <h2 className="text-cyan-400 font-semibold text-lg">{live ? "Session running" : "Start a session"}</h2>
          <div className="flex items-center gap-3 text-sm">
            <Step n={1} label="Register" done={registered} />
            <div className="h-[2px] w-8 bg-slate-600" />
            <Step n={2} label="Monitor" done={live} active={registered && !live} />
          </div>

          {message && <p className="text-sm text-slate-300">{message}</p>}
          {(error || status.error) && <p className="text-sm text-rose-400">{error || status.error}</p>}

          {!live && (
            <div className="grid gap-3 sm:grid-cols-2">
              <button onClick={registerFace} disabled={busy || !ready || !idReady || status.facesCount !== 1}
                className="rounded-lg py-3 font-medium bg-slate-600 hover:bg-slate-500 transition disabled:opacity-40 disabled:cursor-not-allowed">
                {registered ? "Register again" : "Register face"}
              </button>
              <button onClick={startSession} disabled={busy || !registered}
                className="rounded-lg py-3 font-medium bg-emerald-500 hover:bg-emerald-600 transition disabled:opacity-40 disabled:cursor-not-allowed">
                Start session
              </button>
            </div>
          )}
          {!live && ready && status.facesCount !== 1 && <p className="text-xs text-slate-400">Registration needs exactly one face in view.</p>}
          {!live && ready && !idReady && <p className="text-xs text-slate-400">Loading face recognition…</p>}
        </div>

        {summary && <SummaryCard s={summary} />}
      </section>

      <aside className="bg-[#1E293B] border border-slate-700 rounded-xl p-6 space-y-6 h-fit">
        <div>
          <h2 className="text-lg font-semibold mb-3 text-cyan-400">System status</h2>
          <div className="space-y-3 text-sm">
            <Row label="Face detection"><span className={tone(status.faceDetected)}>{status.faceDetected ? "Face found" : ready ? "No face" : "Loading"}</span></Row>
            <Row label="Faces in view"><span className={status.facesCount > 1 ? "text-rose-500" : "text-slate-200"}>{status.facesCount}</span></Row>
            <Row label="Gaze"><span className={status.faceDetected && !status.flags?.lookingAway ? "text-emerald-400" : "text-amber-400"}>{status.faceDetected ? (status.flags?.lookingAway ? "Away" : "On screen") : "–"}</span></Row>
            <Row label="Audio monitor"><span className="text-slate-500">Not built yet</span></Row>
          </div>
        </div>

        <div className="border-t border-slate-700 pt-4 space-y-3">
          <h2 className="text-lg font-semibold text-cyan-400">Session</h2>
          <Row label="Status"><span className={live ? "text-emerald-400" : "text-slate-400"}>{live ? "● Recording events" : "Not started"}</span></Row>
          <Row label="Duration"><span className="font-mono">{fmt(elapsed)}</span></Row>
          <div>
            <p className="text-xs text-slate-400 mb-2">Recent events</p>
            {recent.length === 0 ? (
              <p className="text-sm text-slate-500">None yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {recent.map((e, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{EVENT_LABELS[e.type]}</span>
                    <span className="text-slate-400">{(e.durationMs / 1000).toFixed(1)} s</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <Calibration status={status} base={baselineRef.current} idDist={idDist} />

        {live && (
          <button onClick={endSession} disabled={busy} className="w-full bg-rose-600 hover:bg-rose-700 transition rounded-xl py-2 font-medium disabled:opacity-50">
            End session
          </button>
        )}
      </aside>
    </div>
  );
}

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-3"><span className="text-slate-300">{label}</span>{children}</div>
);

const Step = ({ n, label, done, active }) => (
  <div className={`flex items-center gap-2 ${done || active ? "" : "opacity-60"}`}>
    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${done ? "bg-emerald-500" : active ? "bg-cyan-500" : "bg-slate-600"}`}>{done ? "✓" : n}</span>
    <span className={done ? "text-emerald-400" : "text-slate-300"}>{label}</span>
  </div>
);

export function SummaryCard({ s }) {
  const color = s.riskLevel === "High" ? "text-rose-400" : s.riskLevel === "Medium" ? "text-amber-400" : "text-emerald-400";
  return (
    <div className="bg-[#1E293B] rounded-xl p-6 border border-slate-700 space-y-3 max-w-xl">
      <h2 className="text-cyan-400 font-semibold text-lg">Session summary</h2>
      <p className="text-sm text-slate-300">Duration {fmt(s.durationMs)} · Risk score <span className={`font-semibold ${color}`}>{s.riskScore}/100 ({s.riskLevel})</span></p>
      <ul className="text-sm space-y-1">
        {Object.entries(s.eventCounts || {}).filter(([, n]) => n > 0).map(([t, n]) => (
          <li key={t} className="flex justify-between"><span>{EVENT_LABELS[t]}</span><span className="text-slate-400">{n}×</span></li>
        ))}
        {Object.values(s.eventCounts || {}).every((n) => n === 0) && <li className="text-slate-400">No events were flagged.</li>}
      </ul>
      <a href="/analytics" className="inline-block text-sm text-cyan-400 hover:underline">View in analytics</a>
    </div>
  );
}

function Calibration({ status, base, idDist }) {
  const r = status.raw;
  const rows = r
    ? [
        ["Eyes off-centre", r.gaze - base.gaze, D.GAZE_DELTA],
        ["Head turn", Math.abs(r.yaw - base.yaw), D.YAW_DELTA],
        ["Head up/down", base.pitch == null ? 0 : Math.abs(r.pitch - base.pitch), D.PITCH_DELTA],
        ["Head tilt (°)", Math.abs(r.tilt - base.tilt), D.TILT_DEG],
        ["Mouth open", r.mouthRatio, D.MOUTH_OPEN_RATIO],
      ]
    : [];
  return (
    <details className="border-t border-slate-700 pt-4">
      <summary className="cursor-pointer text-sm text-slate-300">Calibration values</summary>
      <p className="text-xs text-slate-500 mt-2">Amber means the value is over its threshold. Thresholds are in lib/config.js.</p>
      <div className="mt-2 space-y-1 text-xs font-mono">
        {rows.length === 0 && <p className="text-slate-500">No face in view.</p>}
        {rows.map(([label, v, t]) => (
          <div key={label} className={`flex justify-between ${v >= t ? "text-amber-400" : "text-slate-300"}`}>
            <span>{label}</span><span>{v.toFixed(2)} / {t}</span>
          </div>
        ))}
        <div className={`flex justify-between ${idDist != null && idDist > D.IDENTITY_DISTANCE ? "text-amber-400" : "text-slate-300"}`}>
          <span>Face distance</span><span>{idDist == null ? "–" : idDist.toFixed(2)} / {D.IDENTITY_DISTANCE}</span>
        </div>
      </div>
    </details>
  );
}
