import { DETECTION as D } from "./config";

export const DEFAULT_BASELINE = { tilt: 0, yaw: 0, pitch: null, gaze: 0.1 };

// Turns raw measurements into yes/no flags, relative to the person's baseline.
export function evaluateSignals(raw, base = DEFAULT_BASELINE) {
  const gazeAway = raw.gaze - base.gaze >= D.GAZE_DELTA;
  const headTurned = Math.abs(raw.yaw - base.yaw) >= D.YAW_DELTA;
  const headUpDown = base.pitch != null && Math.abs(raw.pitch - base.pitch) >= D.PITCH_DELTA;
  return {
    lookingAway: gazeAway || headTurned || headUpDown,
    headTilted: Math.abs(raw.tilt - base.tilt) >= D.TILT_DEG,
    mouthOpen: raw.mouthRatio >= D.MOUTH_OPEN_RATIO,
  };
}

export const averageBaseline = (list) => {
  const m = (k) => list.reduce((s, x) => s + x[k], 0) / list.length;
  return { tilt: m("tilt"), yaw: m("yaw"), pitch: m("pitch"), gaze: m("gaze") };
};
