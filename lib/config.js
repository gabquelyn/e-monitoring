// Starting thresholds. Head and gaze values are measured relative to the person's own
// baseline, captured at registration. Tune them with the calibration panel on the Monitor page.
export const DETECTION = {
  // How long a condition must last before it counts as an event (ms)
  NO_FACE_MS: 1500,
  MULTI_FACE_MS: 700,
  LOOK_AWAY_MS: 1000,
  MOUTH_OPEN_MS: 1000,
  HEAD_TILT_MS: 1500,
  IDENTITY_MS: 0,
  // A condition may drop out for this long without ending the event (absorbs flicker)
  GRACE_MS: 400,

  // Signals
  GAZE_DELTA: 0.25, // eyes off-centre, vs baseline
  YAW_DELTA: 0.1, // head turned left/right, vs baseline (~20°)
  PITCH_DELTA: 0.07, // head up/down, vs baseline
  TILT_DEG: 15, // head tilted sideways (roll), vs baseline
  MOUTH_OPEN_RATIO: 0.15, // inner-lip gap as a fraction of mouth width

  // Identity (face-api.js 128-d embeddings; same person is usually < 0.5)
  IDENTITY_DISTANCE: 0.55,
  IDENTITY_CHECK_MS: 2500,
  IDENTITY_STRIKES: 2,

  MAX_FACES: 3,
};

export const EVENT_TYPES = ["no_face", "multiple_faces", "looking_away", "mouth_open", "head_tilt", "identity_mismatch"];
export const SEVERITIES = ["low", "medium", "high"];

export const EVENT_LABELS = {
  no_face: "Face not visible",
  multiple_faces: "More than one face",
  looking_away: "Looking away",
  mouth_open: "Mouth open",
  head_tilt: "Head tilted",
  identity_mismatch: "Different person",
};
