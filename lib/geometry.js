export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (start, end, alpha) => start + (end - start) * alpha;

// Inner-lip gap as a fraction of mouth width.
export const getMouthOpenRatio = (kp) => distance(kp[13], kp[14]) / distance(kp[61], kp[291]);

// Sideways head tilt (roll) in degrees.
export const getHeadTilt = (kp) => Math.atan2(kp[263].y - kp[33].y, kp[263].x - kp[33].x) * (180 / Math.PI);

// Head turn (yaw): where the nose sits between the cheeks. 0 when facing the camera.
export const getYaw = (kp) => (kp[1].x - kp[234].x) / (kp[454].x - kp[234].x + 1e-6) - 0.5;

// Head up/down (pitch): where the nose sits between forehead and chin. Compared to a baseline.
export const getPitch = (kp) => (kp[1].y - kp[10].y) / (kp[152].y - kp[10].y + 1e-6);

// Eyes off-centre sideways: ~0.1 when looking straight ahead, higher as the irises move to the side.
export const getGazeScore = (kp) => {
  if (!kp[468] || !kp[473]) return 0.1;
  const off = (iris, a, b) => Math.abs(iris.x - (a.x + b.x) / 2) / (Math.abs(a.x - b.x) / 2 + 1e-6);
  return Math.min(1, (off(kp[468], kp[33], kp[133]) + off(kp[473], kp[362], kp[263])) / 2);
};

export const createSmoother = (size = 5) => {
  const history = [];
  return (v) => {
    history.push(v);
    if (history.length > size) history.shift();
    return history.reduce((a, b) => a + b, 0) / history.length;
  };
};

// Landmarks drawn on the overlay.
export const IMPORTANT_POINTS = [
  1, 2, 4, 5, 9, 33, 133, 160, 159, 158, 153, 144, 145, 362, 263, 387, 386, 385, 380, 373, 374,
  70, 105, 107, 336, 300, 334, 13, 14, 17, 78, 308, 82, 312, 87, 317, 80, 310,
  152, 172, 149, 148, 176, 400, 378, 379, 55, 285, 205, 425, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477,
];
