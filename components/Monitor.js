"use client";
import { useState } from "react";
import MonitorApp from "./MonitorApp";

// Camera and detection only start after the person agrees.
export default function Monitor() {
  const [consented, setConsented] = useState(false);
  const [checked, setChecked] = useState(false);

  if (consented) return <MonitorApp />;

  return (
    <div className="max-w-xl mx-auto mt-16 bg-[#1E293B] border border-slate-700 rounded-xl p-8 space-y-5">
      <h1 className="text-xl font-semibold text-cyan-400">Before you start</h1>
      <p className="text-sm text-slate-300">
        This session uses your camera to check that you are present and focused. Video is analysed
        in your browser and is never uploaded or recorded.
      </p>
      <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
        <li>Stored on the server: timestamps and types of events, such as “looking away for 4 s”.</li>
        <li>Not stored: video, images, audio or facial landmarks.</li>
        <li>A face profile (a few proportions) stays in this tab’s memory and is discarded when you close it.</li>
      </ul>
      <label className="flex items-start gap-3 text-sm text-slate-200 cursor-pointer">
        <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>I understand and agree to use my camera for this monitoring session.</span>
      </label>
      <button
        disabled={!checked}
        onClick={() => setConsented(true)}
        className="w-full rounded-lg py-3 font-medium bg-emerald-500 hover:bg-emerald-600 transition disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Allow camera and continue
      </button>
    </div>
  );
}
