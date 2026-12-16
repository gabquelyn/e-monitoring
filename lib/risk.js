import { EVENT_TYPES } from "./config";

// Each event type adds `per` points per episode, capped at `cap`. Score is capped at 100.
const WEIGHTS = {
  identity_mismatch: { per: 25, cap: 50 },
  multiple_faces: { per: 15, cap: 45 },
  no_face: { per: 8, cap: 30 },
  looking_away: { per: 3, cap: 30 },
  head_tilt: { per: 1, cap: 10 },
  mouth_open: { per: 1, cap: 10 },
};

export function computeRisk(events) {
  const counts = Object.fromEntries(EVENT_TYPES.map((t) => [t, 0]));
  const totalsMs = Object.fromEntries(EVENT_TYPES.map((t) => [t, 0]));
  for (const e of events) {
    if (!(e.type in counts)) continue;
    counts[e.type] += 1;
    totalsMs[e.type] += e.durationMs || 0;
  }
  const raw = EVENT_TYPES.reduce(
    (sum, t) => sum + Math.min(WEIGHTS[t].cap, WEIGHTS[t].per * counts[t]),
    0,
  );
  const score = Math.min(100, Math.round(raw));
  const level = score < 25 ? "Low" : score < 60 ? "Medium" : "High";
  return { score, level, counts, totalsMs };
}
