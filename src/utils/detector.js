import * as tf from "@tensorflow/tfjs";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";
import "@tensorflow/tfjs-backend-webgl";

let detector = null;

export const runDetector = async (video, canvas) => {
  await tf.setBackend("webgl");
  await tf.ready();

  detector = await faceLandmarksDetection.createDetector(
    faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh,
    {
      runtime: "tfjs",
      refineLandmarks: true,
    }
  );

  const ctx = canvas.getContext("2d");

  const detect = async () => {
    const faces = await detector.estimateFaces(video);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    faces.forEach((face) => {
      face.keypoints.forEach((point) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
        ctx.fillStyle = "lime";
        ctx.fill();
      });
    });

    requestAnimationFrame(detect);
  };

  detect();
};