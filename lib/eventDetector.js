import { DETECTION as D } from "./config";

const RULES = {
  no_face: { minMs: D.NO_FACE_MS, severity: "medium" },
  multiple_faces: { minMs: D.MULTI_FACE_MS, severity: "high" },
  looking_away: { minMs: D.LOOK_AWAY_MS, severity: "low" },
  mouth_open: { minMs: D.MOUTH_OPEN_MS, severity: "low" },
  head_tilt: { minMs: D.HEAD_TILT_MS, severity: "low" },
  identity_mismatch: { minMs: D.IDENTITY_MS, severity: "high" },
};

/**
 * Turns per-frame flags into events. An event is one episode: a condition that lasted at
 * least its minimum duration. Short dropouts (GRACE_MS) don't end an episode. The event is
 * emitted when the episode ends, or on flush.
 */
export function createEventDetector(onEvent) {
  const open = {};

  const close = (type) => {
    const s = open[type];
    if (!s) return;
    delete open[type];
    const durationMs = s.last - s.since;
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

  const update = (type, active, ts, meta) => {
    const s = open[type];
    if (active) {
      if (!s) open[type] = { since: ts, last: ts, meta };
      else {
        s.last = ts;
        if (meta) s.meta = meta;
      }
    } else if (s && ts - s.last >= D.GRACE_MS) {
      close(type);
    }
  };

  return {
    // f: { ts, faceDetected, facesCount, lookingAway, mouthOpen, headTilted, identityMismatch }
    push(f) {
      const { ts, faceDetected: face } = f;
      update("no_face", !face, ts);
      update("multiple_faces", f.facesCount > 1, ts, { faces: f.facesCount });
      update("looking_away", face && f.lookingAway, ts);
      update("mouth_open", face && f.mouthOpen, ts);
      update("head_tilt", face && f.headTilted, ts);
      update("identity_mismatch", f.identityMismatch === true, ts);
    },
    flush() {
      Object.keys(open).forEach(close);
    },
  };
}
