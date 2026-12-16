import { DETECTION as D } from "./config";

const RULES = {
  no_face: { minMs: D.NO_FACE_MS, severity: "medium" },
  multiple_faces: { minMs: D.MULTI_FACE_MS, severity: "high" },
  looking_away: { minMs: D.LOOK_AWAY_MS, severity: "low" },
  mouth_open: { minMs: D.MOUTH_OPEN_MS, severity: "low" },
  head_tilt: { minMs: D.TILT_MS, severity: "low" },
  identity_mismatch: { minMs: D.IDENTITY_MS, severity: "high" },
};

/**
 * Turns per-frame detections into events. An event is one "episode": a condition that
 * stayed true for at least its minimum duration. It is emitted when the episode ends
 * (or on flush), so it carries a start time and a total duration.
 */
export function createEventDetector(onEvent) {
  const open = {};

  const update = (type, active, ts, meta) => {
    const s = open[type];
    if (active) {
      if (!s) open[type] = { since: ts, meta };
      else if (meta) s.meta = meta;
    } else if (s) {
      close(type, ts);
    }
  };

  const close = (type, ts) => {
    const s = open[type];
    if (!s) return;
    delete open[type];
    const durationMs = ts - s.since;
    if (durationMs >= RULES[type].minMs) {
      onEvent({
        type,
        startedAt: new Date(s.since).toISOString(),
        durationMs: Math.round(durationMs),
        severity: RULES[type].severity,
        meta: s.meta || {},
      });
    }
  };

  return {
    push(f) {
      const { ts, faceDetected } = f;
      update("no_face", !faceDetected, ts);
      update("multiple_faces", f.facesCount > 1, ts, { faces: f.facesCount });
      update("looking_away", faceDetected && f.gazeScore >= D.GAZE_AWAY, ts);
      update("mouth_open", faceDetected && f.mouthOpen, ts);
      update("head_tilt", faceDetected && Math.abs(f.tilt) >= D.TILT_DEG, ts);
      update("identity_mismatch", f.identityMismatch === true, ts);
    },
    flush(ts) {
      Object.keys(open).forEach((t) => close(t, ts));
    },
  };
}
