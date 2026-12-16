"use client";
import { useEffect, useRef } from "react";
import { DETECTION as D } from "@/lib/config";
import {
  IMPORTANT_POINTS,
  createSmoother,
  getGazeScore,
  getHeadTilt,
  getMouthOpenRatio,
  getPitch,
  getYaw,
  lerp,
} from "@/lib/geometry";
import { DEFAULT_BASELINE, evaluateSignals } from "@/lib/signals";

const ACTIVE_FPS = 15;
const IDLE_FPS = 5;
const UI_SYNC_MS = 100;
const SMOOTH = 0.4;

/**
 * Runs MediaPipe FaceMesh (TensorFlow.js, WebGL) on the webcam stream.
 *  - onFrame(frame):  after every detection (event logging)
 *  - onUpdate(state): throttled to ~10/s (UI)
 *  - baselineRef:     the person's neutral head/gaze values, set at registration
 * Returns latestFrameRef, which always holds the most recent frame.
 */
export default function useDetector(videoRef, canvasRef, { onUpdate, onFrame, baselineRef }) {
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
    let ctx = null;
    const smooth = { tilt: createSmoother(), yaw: createSmoother(3), pitch: createSmoother(3), gaze: createSmoother(3) };
    const target = { faces: [], flags: { lookingAway: false, headTilted: false, mouthOpen: false }, tilt: 0 };
    const render = { tilt: 0, points: [] };

    const schedule = () => {
      if (!running) return;
      const fps = latestFrameRef.current?.faceDetected ? ACTIVE_FPS : IDLE_FPS;
      detectTimer = setTimeout(runDetection, 1000 / fps);
    };

    const runDetection = async () => {
      if (!running) return;
      const video = videoRef.current?.video;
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

      const kp = faces[0]?.keypoints;
      let raw = null;
      let flags = { lookingAway: false, headTilted: false, mouthOpen: false };
      if (kp) {
        raw = {
          tilt: smooth.tilt(getHeadTilt(kp)),
          yaw: smooth.yaw(getYaw(kp)),
          pitch: smooth.pitch(getPitch(kp)),
          gaze: smooth.gaze(getGazeScore(kp)),
          mouthRatio: getMouthOpenRatio(kp),
        };
        flags = evaluateSignals(raw, baselineRef?.current || DEFAULT_BASELINE);
        target.faces = faces;
        target.tilt = raw.tilt;
      } else {
        target.faces = [];
        target.tilt = 0;
        render.points = [];
      }
      target.flags = flags;

      const frame = { ts: Date.now(), faceDetected: !!kp, facesCount: faces.length, raw, flags, keypoints: kp || null };
      latestFrameRef.current = frame;
      onFrameRef.current?.(frame);

      const now = performance.now();
      if (now - lastSync > UI_SYNC_MS) {
        lastSync = now;
        onUpdateRef.current?.({ modelReady: true, faceDetected: frame.faceDetected, facesCount: frame.facesCount, raw, flags });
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
          // Outline every face so a second person is visible on screen.
          ctx.strokeStyle = "rgba(244,63,94,0.9)";
          ctx.lineWidth = 2;
          if (target.faces.length > 1) {
            target.faces.slice(1).forEach((f) => {
              const b = f.box;
              if (b) ctx.strokeRect(b.xMin, b.yMin, b.width, b.height);
            });
          }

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
            ctx.strokeStyle = target.flags.lookingAway ? "#f59e0b" : "#10b981";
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

          if (target.flags.mouthOpen && pts[13]) {
            ctx.beginPath();
            ctx.arc(pts[13].x, pts[13].y, 4, 0, 2 * Math.PI);
            ctx.fillStyle = "#f87171";
            ctx.fill();
          }

          if (pts[1]) {
            ctx.fillStyle = target.flags.headTilted ? "#ef4444" : "#10b981";
            ctx.font = "11px monospace";
            ctx.fillText(`tilt ${render.tilt.toFixed(1)}°`, pts[1].x - 22, pts[1].y - 14);
          }
        }
      }
      raf = requestAnimationFrame(renderLoop);
    };

    const init = async () => {
      const tf = await import("@tensorflow/tfjs");
      const fld = await import("@tensorflow-models/face-landmarks-detection");
      await import("@tensorflow/tfjs-backend-webgl");
      await tf.setBackend("webgl");
      await tf.ready();
      const d = await fld.createDetector(fld.SupportedModels.MediaPipeFaceMesh, {
        runtime: "tfjs",
        refineLandmarks: true,
        maxFaces: D.MAX_FACES, // default is 1, which would make a second person invisible
      });
      if (!running) return d.dispose();
      detector = d;
      onUpdateRef.current?.({ modelReady: true, faceDetected: false, facesCount: 0, raw: null, flags: target.flags });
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
  }, [videoRef, canvasRef, baselineRef]);

  return { latestFrameRef };
}
