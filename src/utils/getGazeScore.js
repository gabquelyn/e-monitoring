export const getGazeScore = (keypoints) => {
  if (!keypoints[468] || !keypoints[473]) return 0.5; // iris not available
 
  // Left eye: outer corner 33, inner corner 133, iris centre 468
  const leftOuter = keypoints[33];
  const leftInner = keypoints[133];
  const leftIris  = keypoints[468];
 
  // Right eye: inner corner 362, outer corner 263, iris centre 473
  const rightInner = keypoints[362];
  const rightOuter = keypoints[263];
  const rightIris  = keypoints[473];
 
  const leftEyeW   = Math.abs(leftOuter.x - leftInner.x);
  const rightEyeW  = Math.abs(rightOuter.x - rightInner.x);
 
  const leftOffset  = Math.abs(leftIris.x  - (leftOuter.x  + leftInner.x)  / 2) / (leftEyeW  / 2 + 1e-6);
  const rightOffset = Math.abs(rightIris.x - (rightOuter.x + rightInner.x) / 2) / (rightEyeW / 2 + 1e-6);
 
  // vertical gaze (looking up/down)
  const leftEyeH  = Math.abs(keypoints[159].y - keypoints[145].y);
  const rightEyeH = Math.abs(keypoints[386].y - keypoints[374].y);
  const leftVert  = Math.abs(leftIris.y  - (keypoints[159].y + keypoints[145].y) / 2) / (leftEyeH  / 2 + 1e-6);
  const rightVert = Math.abs(rightIris.y - (keypoints[386].y + keypoints[374].y) / 2) / (rightEyeH / 2 + 1e-6);
 
  return Math.min(1, ((leftOffset + rightOffset + leftVert * 0.5 + rightVert * 0.5) / 3));
};