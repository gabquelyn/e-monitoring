import React, { useEffect, useRef, useState } from "react";
import Webcam from "react-webcam";
import * as faceapi from "face-api.js";

export default function RegisterAudioVisual() {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [faceDescriptor, setFaceDescriptor] = useState<Float32Array | null>(
    null
  );
  const [status, setStatus] = useState("Loading models...");

  const loadModels = async () => {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri("/models/tiny_face_detector"),
      faceapi.nets.faceLandmark68Net.loadFromUri("/models/face_landmark_68"),
      faceapi.nets.faceRecognitionNet.loadFromUri("/models/face_recognition"),
    ]);
    setStatus("Models loaded");
  };

  const detect = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) return;

    const detection = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) return;

    const displaySize = {
      width: video.videoWidth,
      height: video.videoHeight,
    };

    if (!canvasRef.current) return;

    faceapi.matchDimensions(canvasRef.current, displaySize);
    const resizedDetection = faceapi.resizeResults(detection, displaySize);

    const ctx = canvasRef.current.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      faceapi.draw.drawDetections(canvasRef.current, [resizedDetection]);
      faceapi.draw.drawFaceLandmarks(canvasRef.current, [resizedDetection]);
    }
  };

  const captureFaceDescriptor = async () => {
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) {
      setStatus("Webcam not ready");
      return;
    }

    const detection = await faceapi
      .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      setStatus("No face detected, please try again.");
      return;
    }

    setFaceDescriptor(detection.descriptor);
    setStatus("✅ Face registered!");
  };

  const comparePerson = async () => {
    const treshold = 0.6;
    const video = webcamRef.current?.video;
    if (!video || video.readyState !== 4) {
      return console.log("webcam not ready!");
    }
    try {
      console.log("Comparing...");
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) return false;

      const matcher = new faceapi.FaceMatcher(faceDescriptor, treshold);
      const result = matcher.findBestMatch(detection.descriptor);
      if (result.distance < treshold) {
        console.log("✅ Same person (match)");
      } else {
        console.log("❌ Different person (no match)");
      }
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadModels().then(() => {
      setStatus("Models loaded, starting detection...");
      const interval = setInterval(detect, 200);
      return () => clearInterval(interval);
    });
  }, []);

  return (
    <div style={{ position: "relative", width: 640, height: 520 }} className="flex justify-center items-center h-screen">
      <Webcam
        ref={webcamRef}
        videoConstraints={{ width: 640, height: 480 }}
        style={{ position: "absolute", top: 0, left: 0 }}
      />
      <canvas
        ref={canvasRef}
        width={640}
        height={480}
        style={{ position: "absolute", top: 0, left: 0 }}
      />
      <div style={{ position: "absolute", top: 485 }}>
        <button onClick={captureFaceDescriptor}>Register Face</button>
        <button onClick={comparePerson}>Compare Face</button>
        <p>{status}</p>
        {faceDescriptor && (
          <div
            style={{
              maxHeight: 150,
              overflowY: "auto",
              background: "#eee",
              padding: 10,
            }}
          >
            <h4>Face Descriptor (128 floats):</h4>
            <pre>{JSON.stringify(Array.from(faceDescriptor), null, 2)}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
