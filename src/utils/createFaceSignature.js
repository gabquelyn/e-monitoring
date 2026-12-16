import { distance } from "./distance";
 const createFaceSignature = (keypoints) => {
  const leftEye = keypoints[33];
  const rightEye = keypoints[263];
  const nose = keypoints[1];
  const chin = keypoints[152];
  const jawLeft = keypoints[234];
  const jawRight = keypoints[454];
  const mouthLeft = keypoints[61];
  const mouthRight = keypoints[291];

  // base reference size (normalization)
  const faceWidth = distance(jawLeft, jawRight);

  return {
    eyeDistance: distance(leftEye, rightEye) / faceWidth,
    noseToChin: distance(nose, chin) / faceWidth,
    mouthWidth: distance(mouthLeft, mouthRight) / faceWidth,
    faceWidth,
  };
};
export default createFaceSignature;