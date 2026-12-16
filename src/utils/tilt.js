export const getHeadTilt = (keypoints) => {
  const leftEye = keypoints[33];
  const rightEye = keypoints[263];

  // positive = tilt right, negative = tilt left
  const tiltAngle = Math.atan2(
    rightEye.y - leftEye.y, 
    rightEye.x - leftEye.x
  ) * (180 / Math.PI); // convert to degrees

  return tiltAngle;
};

export const smoothTilt = (angle) => {
  const history = [];
  return (angle) => {
    history.push(angle);
    if (history.length > 5) history.shift();
    return history.reduce((a, b) => a + b, 0) / history.length;
  };
};