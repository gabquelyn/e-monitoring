<div align="center">

# E-Monitoring

**Privacy-first session monitoring with on-device AI and event analytics.**

Face analysis runs in the browser. Only structured events reach the server.

![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-MediaPipe_FaceMesh-FF6F00?logo=tensorflow&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38BDF8?logo=tailwindcss&logoColor=white)

</div>

---

## Screenshots

### Live monitoring
![Live monitoring with face landmarks, gaze rings and session status](docs/screenshots/monitoring.png)

*Real-time landmark overlay, head tilt, gaze indicator, system status and recent events.*

### Analytics
![Analytics dashboard with average risk, events by type and session table](docs/screenshots/analytics.png)

*Average risk score, events by type, and a table of past sessions.*

### Session timeline and summary

| Event timeline | Session summary | Consent screen |
|---|---|---|
| ![Event timeline](docs/screenshots/timeline.png) | ![Session summary](docs/screenshots/summary.png) | ![Consent screen](docs/screenshots/consent.png) |

---

## Features

- **On-device face analysis.** MediaPipe FaceMesh runs through TensorFlow.js (WebGL) in the browser, so video never leaves the device.
- **Behaviour signals.** Head tilt, mouth opening, iris-based gaze score and face count, computed from facial landmarks.
- **Event detection.** A condition must persist past a threshold before it becomes an event, which avoids flagging brief glances.
- **Identity check.** Real face recognition (face-api.js, 128-number embeddings) compares the person on camera with the registered face to flag a different person.
- **Personal baseline.** Head turn, tilt and gaze are measured against each person's neutral pose captured at registration, so seating position doesn't cause false alarms.
- **Calibration panel.** Live values next to their thresholds, so you can see why an event did or didn't fire.
- **Risk scoring.** Capped, weighted points per event type produce a 0–100 score with a Low, Medium or High level.
- **Analytics.** Session list, average risk, events by type and per-session timelines.
- **Data quality checks.** A script that finds orphaned, invalid, duplicate and stale records.
- **Consent first.** The camera starts only after the user agrees.

## How it works

```mermaid
flowchart LR
    A[Webcam] --> B[FaceMesh in browser]
    B --> C[Per-frame signals<br/>tilt, mouth, gaze, face count]
    C --> D[Event detector<br/>episodes with minimum durations]
    D -->|batched every 5 s| E[Next.js API routes]
    E --> F[(MongoDB<br/>sessions, events)]
    F --> G[Risk score on session end]
    G --> H[Analytics page]
```

| Part | File | What it does |
|---|---|---|
| Detection | `hooks/useDetector.js` | Separate detection and render loops, adaptive frame rate (15 FPS with a face, 5 FPS idle), throttled UI updates, smoothed landmarks |
| Events | `lib/eventDetector.js` | Turns frames into events with a type, start time, duration and severity |
| Signals | `lib/signals.js` | Turns raw measurements into flags, relative to the registered baseline |
| Identity | `lib/identity.js` | Face embeddings: registration averages several; during a session the live face is compared every 2.5 s, and 2 consecutive mismatches raise an event |
| Risk | `lib/risk.js` | Points per event type, each capped. Low below 25, Medium below 60, High otherwise |
| Data checks | `scripts/quality-check.js` | Reports data problems in the database |

## Tech stack

Next.js 14 (App Router), React 18, TensorFlow.js, MediaPipe FaceMesh, face-api.js (face recognition models in `public/models`), MongoDB, Tailwind CSS.

## Getting started

**Requirements:** Node.js 18+, a MongoDB database (Atlas free tier works), and a browser with WebGL and a camera.

```bash
git clone https://github.com/gabquelyn/e-monitoring.git
cd e-monitoring
npm install
cp .env.example .env.local      # add your MongoDB connection string
npm run dev                     # http://localhost:3000
```

Camera access requires `localhost` or HTTPS.

Optional data quality report:

```bash
npm run check:data
```

## API

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/sessions` | Start a session, returns `{ id, startedAt }` |
| `GET` | `/api/sessions` | Latest 50 sessions with summaries |
| `GET` | `/api/sessions/:id` | One session and its events |
| `PATCH` | `/api/sessions/:id` | End the session; computes duration, risk score and event counts |
| `POST` | `/api/sessions/:id/events` | Append up to 200 validated events |

## Event types

| Event | Meaning | Severity |
|---|---|---|
| `no_face` | Face not visible for 1.5 s or more | Medium |
| `multiple_faces` | More than one face (up to 3 tracked) for 0.7 s or more | High |
| `looking_away` | Eyes off-centre, head turned, or head up/down past the baseline for 1 s or more | Low |
| `mouth_open` | Mouth open (lip gap over 15% of mouth width) for 1 s or more | Low |
| `head_tilt` | Head tilted sideways more than 15° from baseline for 1.5 s or more | Low |
| `identity_mismatch` | Face on camera no longer matches the registered face | High |

Brief dropouts of 0.4 s don't end an event, so blinks and flicker don't split it.

Thresholds live in `lib/config.js`. Open **Calibration values** on the Monitor page to see live readings next to each threshold.

## Privacy

- Video stays in the browser. No images, audio or facial landmarks are stored.
- The server stores only event types, timestamps, durations and severities.
- The registered face is a 128-number embedding held in tab memory and discarded on close.
- Face data is biometric. Before using this with real people, add authentication, a retention policy, and legal review for your jurisdiction.

## Limitations

- Thresholds are hand-picked starting values and have **not** been calibrated on labelled data. The risk score is a prompt for human review, not proof of misconduct.
- The identity check uses an open-source face-recognition model that can be fooled by photos or look-alikes, and accuracy varies with lighting and camera quality. It is not a secure biometric.
- Lighting, glasses, camera angle and skin tone can affect landmark accuracy.
- There is no authentication yet, and audio monitoring is not implemented.

## Roadmap

- [ ] Evaluate on labelled recordings and report precision and recall per event type
- [ ] Scheduled batch pipeline into a warehouse with dbt models for session metrics
- [ ] Authentication and per-organisation data separation
- [ ] Audio activity monitoring

## Project structure

```
app/            Pages and API routes (monitor, analytics, /api/sessions)
components/     Consent gate and monitoring UI
hooks/          useDetector: the face detection loop
lib/            Event detection, identity, risk scoring, database, validation
scripts/        Data quality checks
public/models/  Face recognition model weights
docs/           Screenshots
```
