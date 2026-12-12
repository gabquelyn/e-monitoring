# E-Monitoring: Face-Based Online Exam Proctoring

A web application that helps invigilators supervise remote exams by using the candidate's webcam and facial landmark ("face map") detection to flag suspicious behaviour in real time.

## Motivation

Remote education and online assessment are growing quickly, but many institutions, especially in regions with limited infrastructure and few invigilators, cannot supervise exams reliably. E-Monitoring explores a lightweight, browser-based approach to this problem. It needs no special hardware beyond a laptop or phone with a camera, and it keeps a human in the loop for every final decision.

## What it does

- Accesses the candidate's webcam during an exam session
- Detects the face and maps facial landmarks (eyes, nose, mouth, jawline) in real time
- Estimates cues such as head pose and gaze direction
- Flags events that may need review, for example:
  - no face detected / candidate leaves the frame
  - more than one face in the frame
  - sustained looking away from the screen
- Logs flagged events with timestamps so an invigilator can review them afterwards

**Flags are indicators, not verdicts.** The system never decides on its own that a candidate cheated. It only surfaces moments for human review.

## Tech stack

- React (bootstrapped with Create React App)
- Tailwind CSS
- MediaPipe Face Mesh, TensorFlow.js

## How it works

1. The candidate grants camera access in the browser.
2. Video frames are passed to the face-landmark model.
3. Landmark positions are turned into simple, interpretable features (face count, head orientation, eye/gaze estimate).
4. Rule-based checks compare these features against thresholds and raise flags.
5. Flags and timestamps are recorded for review.

## Getting started

```bash
git clone https://github.com/gabquelyn/e-monitoring.git
cd e-monitoring
npm install
npm start
```

The app runs at [http://localhost:3000](http://localhost:3000). Camera access requires `localhost` or HTTPS.

Other scripts: `npm test`, `npm run build`.

## Privacy, ethics and limitations

Proctoring involves sensitive biometric-adjacent data, so these considerations are part of the design:

- **Data minimisation:** video is processed in the browser and not stored
- **Consent and transparency:** candidates should be told what is monitored and why before an exam starts.
- **Human oversight:** all flags are reviewed by a person; no automated penalties.
- **Known limitations:** face-detection accuracy can vary with lighting, camera quality, skin tone, head coverings, glasses and disability, which can cause false positives. Evaluating and reducing this bias is open work.

## Roadmap

- [ ] Evaluate detection accuracy and false-positive rates on a diverse test set
- [ ] Compare rule-based flagging with learned models (e.g. gaze or behaviour classifiers)
- [ ] Add a reviewer dashboard with an event timeline
- [ ] Support low-bandwidth and low-end devices
- [ ] Privacy-preserving processing (on-device inference, minimal retention)
- [ ] Document a fairness and bias evaluation

## Contributing

Issues and suggestions are welcome.

## Author

Gabriel Arebamen: [GitHub](https://github.com/gabquelyn)

## License

MIT