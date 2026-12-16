import { getMouthOpenRatio } from "../utils/mouth";
import { smoothTilt, getHeadTilt } from "../utils/tilt";
import { useEffect, useRef } from "react";
import lerp from "../utils/lerp";
import IMPORTANT_POINTS from "../utils/points";
import { getGazeScore } from "../utils/getGazeScore";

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
    gazeScore: 0.5,
    faceDetected: false,
  });

  // for linear interpolation (motion smoothing to make up for time difference between set Timeout detection and Request animation frame rendering)
  const renderStateRef = useRef({
    tilt: 0,
    mouthOpen: false,
    points: [],
  });

  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    isRunningRef.current = true;
    const ACTIVE_FPS = 15;
    const IDLE_FPS = 5;
    let renderRaf, detector, detectTimeout;
    const smoothTilting = smoothTilt();

    // Carry out only the detection for now
    // pushing updates from here
    const runDetection = async () => {
      if (!isRunningRef.current) {
        return console.log("Returnred here", isRunningRef);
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
          tilt: smoothTilting(getHeadTilt(face.keypoints)),
          mouthOpen: getMouthOpenRatio(face.keypoints) > 0.25,
          faceDetected: true,
          gazeScore: getGazeScore(face.keypoints),
        };
      } else {
        currentFaceRef.current = null;
        detectionRef.current = {
          faces: [],
          loaded: false,
          faceDetected: false,
          tilt: 0,
          mouthOpen: false,
          gazeScore: 0.5,
        };
      }

      isDetectingRef.current = false;

      // push update to ui
      const now = performance.now();

      if (onUpdateRef.current && now - lastSyncRef.current > UI_SYNC_INTERVAL) {
        lastSyncRef.current = now;
        onUpdateRef.current((prev) => {
          const d = detectionRef.current;
          if (
            prev?.tilt === d.tilt &&
            prev?.mouthOpen === d.mouthOpen &&
            prev?.gazeScore === d.gazeScore &&
            prev?.faceDetected === d.faceDetected
          )
            return prev;
          return {
            tilt: d.tilt,
            mouthOpen: d.mouthOpen,
            loaded: d.loaded,
            faceDetected: d.faceDetected,
            gazeScore: d.gazeScore,
            currentFace: currentFaceRef.current,
          };
        });
      }
      scheduleNext();
    };

    // In place of RFA, controlled detection using setTimeout to schedule detection

    const scheduleNext = () => {
      if (!isRunningRef.current) return;
      const fps = currentFaceRef.current !== null ? ACTIVE_FPS : IDLE_FPS;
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
          render.points = keypoints.map((p) => ({ ...p }));
        }
        keypoints.forEach((pt, i) => {
          if (!render.points[i]) return;
          render.points[i].x = lerp(render.points[i].x, pt.x, SMOOTH);
          render.points[i].y = lerp(render.points[i].y, pt.y, SMOOTH);
        });
      }

      if (!ctxRef.current) ctxRef.current = canvas.getContext("2d");

      const ctx = ctxRef.current;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (target.faces.length > 0) {
        // Gaze indicator ring around irises
        [468, 473].forEach((idx) => {
          const pt = render.points[idx];
          if (!pt) return;
          const onCamera = target.gazeScore < 0.3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, 2 * Math.PI);
          ctx.strokeStyle = onCamera ? "#10b981" : "#f59e0b";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        // Landmark dots
        IMPORTANT_POINTS.forEach((i) => {
          const pt = render.points[i];
          if (!pt) return;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1, 0, 2 * Math.PI);
          ctx.fillStyle = "rgba(99,255,180,0.7)";
          ctx.fill();
        });

        // Mouth indicator
        if (render.mouthOpen) {
          const upperLip = render.points[13];
          if (upperLip) {
            ctx.beginPath();
            ctx.arc(upperLip.x, upperLip.y, 4, 0, 2 * Math.PI);
            ctx.fillStyle = "#f87171";
            ctx.fill();
          }
        }

        // Tilt label
        const noseTop = render.points[1];
        if (noseTop) {
          ctx.fillStyle =
            Math.abs(render.tilt) < 10
              ? "#10b981"
              : Math.abs(render.tilt) < 20
                ? "#f59e0b"
                : "#ef4444";
          ctx.font = "11px monospace";
          ctx.fillText(
            `tilt ${render.tilt.toFixed(1)}°`,
            noseTop.x - 22,
            noseTop.y - 14,
          );
        }
      }

      renderRaf = requestAnimationFrame(renderLoop);
    };

    // initialize detector engine
    const init = async () => {
      // Dynamic import — keeps bundle clean in real project
      const tf = await import("@tensorflow/tfjs");
      const fld = await import("@tensorflow-models/face-landmarks-detection");
      await import("@tensorflow/tfjs-backend-webgl");

      await tf.setBackend("webgl");
      await tf.ready();

      detector = await fld.createDetector(
        fld.SupportedModels.MediaPipeFaceMesh,
        { runtime: "tfjs", refineLandmarks: true },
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
