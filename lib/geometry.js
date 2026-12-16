export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (start, end, alpha) => start + (end - start) * alpha;

export const getMouthOpenRatio = (kp) =>
  distance(kp[13], kp[14]) / distance(kp[61], kp[291]);

export const getHeadTilt = (kp) =>
  Math.atan2(kp[263].y - kp[33].y, kp[263].x - kp[33].x) * (180 / Math.PI);

export const createTiltSmoother = (size = 5) => {
  const history = [];
  return (angle) => {
    history.push(angle);
    if (history.length > size) history.shift();
    return history.reduce((a, b) => a + b, 0) / history.length;
  };
};

// Returns ~0 when the irises are centred in the eyes, higher as they move off-centre.
export const getGazeScore = (kp) => {
  if (!kp[468] || !kp[473]) return 0.5; // iris landmarks unavailable
  const off = (iris, a, b) =>
    Math.abs(iris.x - (a.x + b.x) / 2) / (Math.abs(a.x - b.x) / 2 + 1e-6);
  const vert = (iris, top, bottom) =>
    Math.abs(iris.y - (top.y + bottom.y) / 2) / (Math.abs(top.y - bottom.y) / 2 + 1e-6);
  const l = off(kp[468], kp[33], kp[133]);
  const r = off(kp[473], kp[362], kp[263]);
  const lv = vert(kp[468], kp[159], kp[145]);
  const rv = vert(kp[473], kp[386], kp[374]);
  return Math.min(1, (l + r + lv * 0.5 + rv * 0.5) / 3);
};

// Landmarks drawn on the overlay.
export const IMPORTANT_POINTS = [
  1, 2, 4, 5, 9,
  33, 133, 160, 159, 158, 153, 144, 145,
  362, 263, 387, 386, 385, 380, 373, 374,
  70, 105, 107, 336, 300, 334,
  13, 14, 17, 78, 308, 82, 312, 87, 317, 80, 310,
  152, 172, 149, 148, 176, 400, 378, 379,
  55, 285, 205, 425,
  468, 469, 470, 471, 472, 473, 474, 475, 476, 477,
];
