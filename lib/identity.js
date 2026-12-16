import { distance } from "./geometry";

// Scale-normalised face proportions. This is a lightweight heuristic for "same person
// still in front of the camera", not a biometric-grade identity check.
export const createFaceSignature = (kp) => {
  const faceWidth = distance(kp[234], kp[454]);
  return {
    eyeDistance: distance(kp[33], kp[263]) / faceWidth,
    noseToChin: distance(kp[1], kp[152]) / faceWidth,
    mouthWidth: distance(kp[61], kp[291]) / faceWidth,
    eyeToNose: distance(kp[168], kp[1]) / faceWidth,
  };
};

const KEYS = ["eyeDistance", "noseToChin", "mouthWidth", "eyeToNose"];

export const averageSignatures = (list) =>
  Object.fromEntries(KEYS.map((k) => [k, list.reduce((s, x) => s + x[k], 0) / list.length]));

export const compareSignatures = (a, b) =>
  KEYS.reduce((s, k) => s + Math.abs(a[k] - b[k]), 0) / KEYS.length;
