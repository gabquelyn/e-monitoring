import * as tf from "@tensorflow/tfjs";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";
import "@tensorflow/tfjs-backend-webgl";
import { getMouthOpenRatio } from "../utils/mouth";
import { smoothTilt, getHeadTilt } from "../utils/tilt";
import { useFace } from "../faceContext";
import { useEffect, useRef } from "react";

const useDetector = (videoRef, canvasRef) => {
  const { setData } = useFace();
  const currentFaceRef = useRef(null);
  const ctxRef = useRef(null);
  const isRunningRef = useRef(true);
  const isDetectingRef = useRef(false);
  const detectionRef = useRef({
    tilt: 0,
    mouthOpen: false,
    loaded: true,
    faces: [],
  });

  useEffect(() => {
    isRunningRef.current = true;

    let lastTime = 0;
    const ACTIVE_FPS = 15;
    const IDLE_FPS = 5;
    // let rafId;
    let detectRaf;
    let renderRaf;
    let detector;

    // Carry out only the detection for now
    const detectionLoop = async (time) => {
      if (!isRunningRef.current) {
        return console.log("REturnred here", isRunningRef);
      }

      const currentFPS =
        currentFaceRef.current?.length > 0 ? ACTIVE_FPS : IDLE_FPS;
      const interval = 1000 / currentFPS;

      // frame reduction
      if (time - lastTime < interval) {
        detectRaf = requestAnimationFrame(detectionLoop);
        return;
      }

      const video = videoRef.current?.video;
      if (!video || video.readyState !== 4) return;

      // to prevent stacked inference calls
      if (isDetectingRef.current) {
        detectRaf = requestAnimationFrame(detectionLoop);
        return;
      }

      isDetectingRef.current = true;

      const faces = await detector.estimateFaces(video);

      isDetectingRef.current = false;
      
      if (!isRunningRef.current) return;

      lastTime = time;

      if (faces.length > 0) {
        const face = faces[0];
        currentFaceRef.current = face;
        detectionRef.current = {
          faces,
          tilt: smoothTilt(getHeadTilt(face.keypoints)),
          mouthOpen: getMouthOpenRatio(face.keypoints) > 0.25,
        };
      } else {
        detectionRef.current.faces = [];
      }
      detectRaf = requestAnimationFrame(detectionLoop);
    };

    // carry out only the rendering alone
    const renderLoop = async () => {
      if (!isRunningRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) {
        renderRaf = requestAnimationFrame(renderLoop);
        return;
      }
      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext("2d");
      }
      const ctx = ctxRef.current;
      const { faces, tilt, mouthOpen } = detectionRef.current;

      // reduce the 468 points to important ones (face.keypoints => [1, 13, 33, 263])
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      faces.forEach((face) => {
        face.keypoints.forEach((point) => {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
          ctx.fillStyle = "lime";
          ctx.fill();
        });

        // talking detection
        if (mouthOpen) {
          // optionally draw red circle on mouth
          const upperLip = face.keypoints[13];
          ctx.beginPath();
          ctx.arc(upperLip.x, upperLip.y, 3, 0, 2 * Math.PI);
          ctx.fillStyle = "red";
          ctx.fill();
        }

        // Head tilt detection

        if (tilt > 10)
          ctx.fillStyle = "red"; // tilted right
        else if (tilt < -10)
          ctx.fillStyle = "blue"; // tilted left
        else ctx.fillStyle = "green"; // straight

        ctx.fillText(
          `Tilt: ${tilt.toFixed(1)}°`,
          face.keypoints[1].x,
          face.keypoints[1].y - 10,
        );
      });
      renderRaf = requestAnimationFrame(renderLoop);
    };

    // initialize detector engine
    const init = async () => {
      await tf.setBackend("webgl");
      await tf.ready();

      detector = await faceLandmarksDetection.createDetector(
        faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh,
        {
          runtime: "tfjs",
          refineLandmarks: true,
        },
      );

      setData((prev) => ({ ...prev, loaded: true }));
      detectRaf = requestAnimationFrame(detectionLoop);
      renderRaf = requestAnimationFrame(renderLoop);
    };

    init();

    return () => {
      // cancelAnimationFrame(rafId);
      isRunningRef.current = false;
      cancelAnimationFrame(detectRaf);
      cancelAnimationFrame(renderRaf);
      detector?.dispose();
    };
  }, [videoRef, canvasRef]);

  return {
    latest: currentFaceRef.current,
  };
};

export default useDetector;
