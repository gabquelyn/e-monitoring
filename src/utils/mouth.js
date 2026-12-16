import { distance } from "./distance";
export const getMouthOpenRatio = (keypoints) => {
  const upperLip = keypoints[13];
  const lowerLip = keypoints[14];
  const leftCorner = keypoints[61];
  const rightCorner = keypoints[291];

  const vertical = distance(upperLip, lowerLip);
  const horizontal = distance(leftCorner, rightCorner);

  return vertical / horizontal;
};