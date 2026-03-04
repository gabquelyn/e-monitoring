import * as tf from "@tensorflow/tfjs";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";
import "@tensorflow/tfjs-backend-webgl";
import { getMouthOpenRatio } from "../utils/mouth";
import { smoothTilt, getHeadTilt } from "../utils/tilt";
import { useEffect, useRef } from "react";
import lerp from "../utils/lerp";
import IMPORTANT_POINTS from "../utils/points";

const useDetector = (videoRef, canvasRef, onUpdate) => {
  const currentFaceRef = useRef(null);
  const ctxRef = useRef(null);
  const isRunningRef = useRef(true);
  const isDetectingRef = useRef(false);

  // push updates from component
  const lastSyncRef = useRef(0);
  const UI_SYNC_INTERVAL = 100;

  const detectionRef = useRef({
    tilt: 0,
    mouthOpen: false,
    loaded: false,
    faces: [],
  });

  // for linear interpolation (motion smoothing to make up for time difference between set Timeout detection and Request animation frame rendering)
  const renderStateRef = useRef({
    tilt: 0,
    mouthOpen: false,
    points: [],
  });

  useEffect(() => {
    isRunningRef.current = true;
    const ACTIVE_FPS = 15;
    const IDLE_FPS = 5;
    let renderRaf;
    let detector;
    let detectTimeout;

    // Carry out only the detection for now
    // pushing updates from here
    const runDetection = async () => {
      if (!isRunningRef.current) {
        return console.log("REturnred here", isRunningRef);
      }

      // to prevent stacked inference calls
      if (isDetectingRef.current) {
        scheduleNext();
        return;
      }

      isDetectingRef.current = true;

      const video = videoRef.current?.video;
      if (!video || video.readyState !== 4) {
        isDetectingRef.current = false;
        scheduleNext();
        return;
      }

      const faces = await detector.estimateFaces(video);

      if (!isRunningRef.current) return;

      if (faces.length > 0) {
        const face = faces[0];
        currentFaceRef.current = face;
        detectionRef.current = {
          faces,
          loaded: true,
          tilt: smoothTilt(getHeadTilt(face.keypoints)),
          mouthOpen: getMouthOpenRatio(face.keypoints) > 0.25,
        };
      } else {
        detectionRef.current.faces = [];
      }

      isDetectingRef.current = false;

      // push update to ui
      const now = performance.now();

      if (onUpdate && now - lastSyncRef.current > UI_SYNC_INTERVAL) {
        lastSyncRef.current = now;

        onUpdate?.((prev) => {
          if (
            prev?.tilt === detectionRef.current.tilt &&
            prev?.mouthOpen === detectionRef.current.mouthOpen
          ) {
            return prev;
          }

          return {
            tilt: detectionRef.current.tilt,
            mouthOpen: detectionRef.current.mouthOpen,
            loaded: detectionRef.current.loaded,
            currentFace: currentFaceRef.current,
          };
        });
      }
      scheduleNext();
    };

    // In place of RFA, controlled detection using setTimeout to schedule detection
    const scheduleNext = () => {
      if (!isRunningRef.current) return;

      const fps = currentFaceRef.current > 0 ? ACTIVE_FPS : IDLE_FPS;
      const delay = 1000 / fps;
      detectTimeout = setTimeout(runDetection, delay);
    };

    // carry out only the rendering alone
    const renderLoop = async () => {
      if (!isRunningRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) {
        renderRaf = requestAnimationFrame(renderLoop);
        return;
      }

      // all these are for smoothening, linear interpolation with a lerp function
      const target = detectionRef.current;
      const render = renderStateRef.current;
      const SMOOTH = 0.4;

      render.tilt = lerp(render.tilt, target.tilt, SMOOTH);
      render.mouthOpen = target.mouthOpen;

      if (target.faces.length > 0) {
        const keypoints = target.faces[0].keypoints;

        if (render.points.length === 0) {
          // first frame copy
          render.points = keypoints.map((p) => ({ ...p }));
        }

        keypoints.forEach((point, i) => {
          render.points[i].x = lerp(render.points[i].x, point.x, SMOOTH);

          render.points[i].y = lerp(render.points[i].y, point.y, SMOOTH);
        });
      }

      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext("2d");
      }
      const ctx = ctxRef.current;
      const { faces, tilt, mouthOpen } = detectionRef.current;

      // reduce the 468 points to important ones (face.keypoints => [1, 13, 33, 263])
      // using the render for the smooothing

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      IMPORTANT_POINTS.forEach((i) => {
        const point = render.points[i];
        if (!point) return;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
        ctx.fillStyle = "lime";
        ctx.fill();
        // Head tilt detection

        // Mouth
        if (render.mouthOpen) {
          const upperLip = render.points[13];
          ctx.beginPath();
          ctx.arc(upperLip.x, upperLip.y, 3, 0, 2 * Math.PI);
          ctx.fillStyle = "red";
          ctx.fill();
        }

        // Head tilt
        if (render.tilt > 10) ctx.fillStyle = "red";
        else if (render.tilt < -10) ctx.fillStyle = "blue";
        else ctx.fillStyle = "green";

        ctx.fillText(
          `Tilt: ${render.tilt.toFixed(1)}°`,
          render.points[1].x,
          render.points[1].y - 10,
        );
      });

      // for multiple faces but with no smoothing

      // faces.forEach((face) => {
      //   face.keypoints.forEach((point) => {
      //     ctx.beginPath();
      //     ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
      //     ctx.fillStyle = "lime";
      //     ctx.fill();
      //   });

      //   // talking detection
      //   if (mouthOpen) {
      //     // optionally draw red circle on mouth
      //     const upperLip = face.keypoints[13];
      //     ctx.beginPath();
      //     ctx.arc(upperLip.x, upperLip.y, 3, 0, 2 * Math.PI);
      //     ctx.fillStyle = "red";
      //     ctx.fill();
      //   }

      //   // Head tilt detection

      //   if (tilt > 10)
      //     ctx.fillStyle = "red"; // tilted right
      //   else if (tilt < -10)
      //     ctx.fillStyle = "blue"; // tilted left
      //   else ctx.fillStyle = "green"; // straight

      //   ctx.fillText(
      //     `Tilt: ${tilt.toFixed(1)}°`,
      //     face.keypoints[1].x,
      //     face.keypoints[1].y - 10,
      //   );
      // });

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

      scheduleNext();
      renderRaf = requestAnimationFrame(renderLoop);
    };

    init();

    return () => {
      isRunningRef.current = false;
      clearTimeout(detectTimeout);
      cancelAnimationFrame(renderRaf);
      detector?.dispose();
    };
  }, [videoRef, canvasRef]);
};

export default useDetector;
