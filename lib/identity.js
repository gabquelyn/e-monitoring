// Face recognition with face-api.js (128-number embeddings). Runs fully in the browser.
let loading = null;

export function loadFaceId() {
  if (!loading) {
    loading = (async () => {
      const faceapi = await import("@vladmandic/face-api/dist/face-api.esm-nobundle.js");
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri("/models/tiny_face_detector"),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models/face_landmark_68_tiny"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/models/face_recognition"),
      ]);
      return faceapi;
    })().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

// Returns a 128-number descriptor for the most prominent face, or null if none is found.
export async function describeFace(video) {
  const faceapi = await loadFaceId();
  const r = await faceapi
    .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks(true)
    .withFaceDescriptor();
  return r ? r.descriptor : null;
}

export const descriptorDistance = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));

export const averageDescriptors = (list) => {
  const out = new Float32Array(list[0].length);
  list.forEach((d) => d.forEach((v, i) => (out[i] += v / list.length)));
  return out;
};
