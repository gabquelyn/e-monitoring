// Starting thresholds. They are hand-picked, not yet calibrated against labelled data.
export const DETECTION = {
  NO_FACE_MS: 2000,
  MULTI_FACE_MS: 1000,
  LOOK_AWAY_MS: 3000,
  MOUTH_OPEN_MS: 2000,
  TILT_MS: 3000,
  IDENTITY_MS: 0,

  GAZE_AWAY: 0.45,
  MOUTH_OPEN_RATIO: 0.25,
  TILT_DEG: 20,

  IDENTITY_DIFF: 0.08,
  IDENTITY_CHECK_MS: 2000,
  IDENTITY_STRIKES: 3,
};

export const EVENT_TYPES = [
  "no_face",
  "multiple_faces",
  "looking_away",
  "mouth_open",
  "head_tilt",
  "identity_mismatch",
];

export const SEVERITIES = ["low", "medium", "high"];

export const EVENT_LABELS = {
  no_face: "Face not visible",
  multiple_faces: "More than one face",
  looking_away: "Looking away",
  mouth_open: "Mouth open",
  head_tilt: "Head tilted",
  identity_mismatch: "Different person",
};
