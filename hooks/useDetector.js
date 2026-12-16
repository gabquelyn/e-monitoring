"use client";
import { useEffect, useRef } from "react";
import { DETECTION as D } from "@/lib/config";
import {
  IMPORTANT_POINTS,
  createTiltSmoother,
  getGazeScore,
  getHeadTilt,
  getMouthOpenRatio,
  lerp,
} from "@/lib/geometry";

const ACTIVE_FPS = 15;
const IDLE_FPS = 5;
const UI_SYNC_MS = 100;
const SMOOTH = 0.4;

/**
 * Runs MediaPipe FaceMesh (TensorFlow.js, WebGL) on the webcam stream.
 *  - onFrame(frame): called after every detection (used for event logging)
 *  - onUpdate(state): throttled to ~10/s (used for UI status)
 * Returns latestFrameRef, which always holds the most recent frame.
 */
export default function useDetector(videoRef, canvasRef, { onUpdate, onFrame }) {
  const latestFrameRef = useRef(null);
  const onUpdateRef = useRef(onUpdate);
  const onFrameRef = useRef(onFrame);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
    onFrameRef.current = onFrame;
  });

  useEffect(() => {
    let running = true;
    let busy = false;
    let detector = null;
    let detectTimer;
    let raf;
    let lastSync = 0;
    const smoothTilt = createTiltSmoother();
    const target = { faces: [], tilt: 0, mouthOpen: false, gazeScore: 0.5 };
    const render = { tilt: 0, points: [] };
    let ctx = null;

    const schedule = () => {
      if (!running) return;
      const fps = latestFrameRef.current?.faceDetected ? ACTIVE_FPS : IDLE_FPS;
      detectTimer = setTimeout(runDetection, 1000 / fps);
    };

    const runDetection = async () => {
      if (!running) return;
      const video = videoRef.current?.video;
      // Skip if the model isn't ready, the camera isn't ready, or a detection is still running.
      if (!detector || !video || video.readyState !== 4 || busy) return schedule();

      busy = true;
      let faces = [];
      try {
        faces = await detector.estimateFaces(video);
      } catch (err) {
        console.error("Face detection failed:", err);
      }
      busy = false;
      if (!running) return;

      const face = faces[0];
      const kp = face?.keypoints;
      if (face) {
        target.faces = faces;
        target.tilt = smoothTilt(getHeadTilt(kp));
        target.mouthOpen = getMouthOpenRatio(kp) > D.MOUTH_OPEN_RATIO;
        target.gazeScore = getGazeScore(kp);
      } else {
        Object.assign(target, { faces: [], tilt: 0, mouthOpen: false, gazeScore: 0.5 });
        render.points = [];
      }

      const frame = {
        ts: Date.now(),
        faceDetected: !!face,
        facesCount: faces.length,
        tilt: target.tilt,
        mouthOpen: target.mouthOpen,
        gazeScore: target.gazeScore,
        keypoints: kp || null,
      };
      latestFrameRef.current = frame;
      onFrameRef.current?.(frame);

      const now = performance.now();
      if (now - lastSync > UI_SYNC_MS) {
        lastSync = now;
        const { keypoints, ts, ...status } = frame;
        onUpdateRef.current?.({ modelReady: true, ...status });
      }
      schedule();
    };

    const renderLoop = () => {
      if (!running) return;
      const canvas = canvasRef.current;
      if (canvas) {
        if (!ctx) ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        render.tilt = lerp(render.tilt, target.tilt, SMOOTH);

        if (target.faces.length > 0) {
          const kps = target.faces[0].keypoints;
          if (render.points.length === 0) render.points = kps.map((p) => ({ ...p }));
          kps.forEach((pt, i) => {
            const rp = render.points[i];
            if (!rp) return;
            rp.x = lerp(rp.x, pt.x, SMOOTH);
            rp.y = lerp(rp.y, pt.y, SMOOTH);
          });
          const pts = render.points;

          [468, 473].forEach((i) => {
            if (!pts[i]) return;
            ctx.beginPath();
            ctx.arc(pts[i].x, pts[i].y, 5, 0, 2 * Math.PI);
            ctx.strokeStyle = target.gazeScore < D.GAZE_AWAY ? "#10b981" : "#f59e0b";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          });

          ctx.fillStyle = "rgba(99,255,180,0.7)";
          IMPORTANT_POINTS.forEach((i) => {
            if (!pts[i]) return;
            ctx.beginPath();
            ctx.arc(pts[i].x, pts[i].y, 1, 0, 2 * Math.PI);
            ctx.fill();
          });

          if (target.mouthOpen && pts[13]) {
            ctx.beginPath();
            ctx.arc(pts[13].x, pts[13].y, 4, 0, 2 * Math.PI);
            ctx.fillStyle = "#f87171";
            ctx.fill();
          }

          if (pts[1]) {
            const a = Math.abs(render.tilt);
            ctx.fillStyle = a < 10 ? "#10b981" : a < D.TILT_DEG ? "#f59e0b" : "#ef4444";
            ctx.font = "11px monospace";
            ctx.fillText(`tilt ${render.tilt.toFixed(1)}°`, pts[1].x - 22, pts[1].y - 14);
          }
        }
      }
      raf = requestAnimationFrame(renderLoop);
    };

    const init = async () => {
      // Dynamic imports keep TensorFlow out of the server bundle.
      const tf = await import("@tensorflow/tfjs");
      const fld = await import("@tensorflow-models/face-landmarks-detection");
      await import("@tensorflow/tfjs-backend-webgl");
      await tf.setBackend("webgl");
      await tf.ready();
      const d = await fld.createDetector(fld.SupportedModels.MediaPipeFaceMesh, {
        runtime: "tfjs",
        refineLandmarks: true,
      });
      if (!running) return d.dispose();
      detector = d;
      onUpdateRef.current?.({ modelReady: true, faceDetected: false, facesCount: 0, tilt: 0, mouthOpen: false, gazeScore: 0.5 });
      schedule();
      raf = requestAnimationFrame(renderLoop);
    };
    init().catch((err) => {
      console.error("Could not start face detection:", err);
      onUpdateRef.current?.({ modelReady: false, error: "Could not load the face model. Check your connection and reload." });
    });

    return () => {
      running = false;
      clearTimeout(detectTimer);
      cancelAnimationFrame(raf);
      detector?.dispose();
    };
  }, [videoRef, canvasRef]);

  return { latestFrameRef };
}
