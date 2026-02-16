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

let tiltHistory = [];

export const smoothTilt = (angle) => {
  tiltHistory.push(angle);
  if (tiltHistory.length > 5) tiltHistory.shift();
  return tiltHistory.reduce((a,b)=>a+b,0)/tiltHistory.length;
};