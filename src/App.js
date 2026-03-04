import { useRef, useState } from "react";
import Webcam from "react-webcam";
import SyntaxHighlighter from "react-syntax-highlighter/dist/esm/default-highlight";
import { dracula } from "react-syntax-highlighter/dist/esm/styles/prism";

import useDetector from "./hooks/useDetector";
import createFaceSignature from "./utils/createFaceSignature";

const inputResolution = {
  width: 480,
  height: 360,
};
const videoConstraints = {
  width: inputResolution.width,
  height: inputResolution.height,
  facingMode: "user",
};
function App() {
  const canvasRef = useRef(null);
  const webcamRef = useRef(null);

  const [faceData, setFaceData] = useState({
    tilt: null,
    mouthOpen: false,
    loaded: false,
    currentFace: null,
  });
  const [registeredFace, setRegisteredFace] = useState(null);
  useDetector(webcamRef, canvasRef, (latest) => setFaceData(latest));

  const handleRegisterFace = () => {
    const signature = createFaceSignature(faceData.currentFace.keypoints)
    setRegisteredFace(signature);
  };

  // const compareFace = () => {
  //   if (!registeredFace) return false;
  //   const face = getLatestFace();
  //   const current = createFaceSignature(face.keypoints);
  //   const saved = createFaceSignature(registeredFace);
  //   const diff =
  //     Math.abs(current.eyeDistance - saved.eyeDistance) +
  //     Math.abs(current.noseToChin - saved.noseToChin) +
  //     Math.abs(current.mouthWidth - saved.mouthWidth);

  //   console.log(diff < 0.08); // threshold
  // };

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100 flex flex-col">
      <header className="h-16 border-b border-slate-600 flex items-center justify-end px-6 bg-[#1E293B]">
        <div className="flex items-center gap-4">
          <span
            className={`px-3 py-1 rounded-full bg-emerald-500/20 text-sm ${faceData.loaded ? "text-emerald-400" : "text-rose-600"}`}
          >
            {faceData.loaded ? "● Monitoring Active" : "● Monitoring In-active"}
          </span>
        </div>
      </header>

      <main className="grid grid-cols-[80%_20%]">
        {/* camera section */}
        <section className="bg-[#020617] h-[calc(100vh-64px)] flex items-center justify-center">
          <div className="absolute top-9 left-5 overflow-hidden shadow-2xl border border-slate-700 rounded-xl h-[360px] w-[480px]">
            <Webcam
              width={inputResolution.width}
              height={inputResolution.height}
              videoConstraints={videoConstraints}
              ref={webcamRef}
              className="absolute"
            />
            <canvas
              ref={canvasRef}
              width={inputResolution.width}
              height={inputResolution.height}
              className="absolute"
            />
          </div>

          <div className="bg-[#1E293B] rounded-xl px-16 p-10 border border-slate-700 shadow-lg space-y-4">
            {/* Title */}
            <h3 className="text-cyan-400 font-semibold text-lg">
              Facial Registration
            </h3>

            {/* Description */}
            <p className="text-sm text-slate-300">
              Register the face first confirm comparison and begin test.
            </p>

            {/* Step Indicator */}
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-bold">
                  1
                </span>
                <span className="text-emerald-400">Register</span>
              </div>

              <div className="h-[2px] w-8 bg-slate-600"></div>

              <div className="flex items-center gap-2 opacity-60">
                <span className="w-6 h-6 rounded-full bg-slate-600 text-white flex items-center justify-center text-xs font-bold">
                  2
                </span>
                <span className="text-slate-400">Compare</span>
              </div>
            </div>

            {/* Buttons */}
            <div className="grid gap-3 pt-2">
              {/* Primary Action */}
              <button
                className="w-full rounded-lg py-3 font-medium bg-emerald-500 hover:bg-emerald-600 transition"
                onClick={handleRegisterFace}
              >
                Register Face
              </button>

              {/* Secondary Action */}
              {/* <button
                className="w-full rounded-lg py-3 font-medium bg-amber-400/70 text-slate-900 hover:bg-amber-400 transition disabled:opacity-40 disabled:cursor-not-allowed"
                // onClick={compareFace}
              >
                Compare Face
              </button> */}
            </div>
          </div>
        </section>

        {/* status section */}
        <div className="bg-[#1E293B] border-l border-slate-700 p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold mb-3 text-cyan-400">
              System Status
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span>Face detection</span>
                <span
                  className={
                    faceData.loaded ? "text-emerald-400" : "text-rose-600"
                  }
                >
                  {faceData.loaded ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Eye Tracking</span>
                <span
                  className={
                    faceData.loaded ? "text-emerald-400" : "text-rose-600"
                  }
                >
                  {faceData.loaded ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Audio Monitor</span>
                <span className="text-amber-400">Idle</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-700 pt-4">
            <h2 className="text-lg font-semibold mb-3 text-cyan-400">
              Session Info
            </h2>

            <div className="max-h-[50vh] overflow-y-auto text-sm">
              <SyntaxHighlighter
                language="json"
                style={dracula}
                showLineNumbers
              >
                {JSON.stringify(registeredFace, null, 2)}
              </SyntaxHighlighter>
            </div>
            <p className="text-sm text-slate-300">Duration: 00:12:45</p>
            <p className="text-sm text-slate-300">Risk Score: Low</p>
          </div>

          <button className="w-full mt-6 bg-rose-600 hover:bg-rose-700 transition rounded-xl py-2 font-medium">
            End Monitoring
          </button>
        </div>
      </main>
    </div>
  );
}

export default App;
