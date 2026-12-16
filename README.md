# E-Monitoring

A browser-based session monitoring app. Face analysis runs **on the user's device** (TensorFlow.js + MediaPipe FaceMesh); only structured events are sent to a Next.js API and stored in MongoDB, where they are scored and analysed.

## How it works

```
Webcam ──► FaceMesh (in the browser) ──► per-frame signals
                                            │  tilt, mouth ratio, gaze score, face count
                                            ▼
                                   Event detector (episodes with minimum durations)
                                            │  batched every 5 s
                                            ▼
                         Next.js API routes ──► MongoDB (sessions, events)
                                            │
                                            ▼
                      Risk score on session end ──► Analytics page
```

- **Detection** (`hooks/useDetector.js`): decoupled detection and render loops, adaptive frame rate (15 FPS with a face, 5 FPS idle), throttled UI updates, smoothed landmarks.
- **Events** (`lib/eventDetector.js`): a condition must persist past a threshold before it becomes an event (for example, gaze away for 3 s). Each event stores type, start time, duration and severity.
- **Identity check** (`lib/identity.js`): registration averages 10 frames into a face-proportion signature; during a session it is compared every 2 s, and 3 consecutive mismatches raise `identity_mismatch`.
- **Risk score** (`lib/risk.js`): points per event type, each capped, total capped at 100. Low < 25, Medium < 60, High otherwise.
- **Data quality** (`scripts/quality-check.js`): finds orphaned events, bad durations, duplicates, stale sessions and ended sessions without scores.

## Run it

```bash
npm install
cp .env.example .env.local     # add your MongoDB connection string
npm run dev                    # http://localhost:3000
npm run check:data             # optional data quality report
```

Needs a browser with WebGL and a camera. Camera access requires `localhost` or HTTPS.

## API

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/sessions` | Start a session, returns `{ id, startedAt }` |
| GET | `/api/sessions` | Latest 50 sessions with summaries |
| GET | `/api/sessions/:id` | One session and its events |
| PATCH | `/api/sessions/:id` | End the session and compute duration, risk score and counts |
| POST | `/api/sessions/:id/events` | Append up to 200 events (validated server-side) |

## Event types

`no_face`, `multiple_faces`, `looking_away`, `mouth_open`, `head_tilt`, `identity_mismatch`. Thresholds live in `lib/config.js`.

## Privacy

- Video never leaves the browser, and no images or landmarks are stored.
- Only event metadata is saved server-side. A consent screen appears before the camera starts.
- Face data is biometric. If you use this with real people, add authentication, a retention policy, and legal review for your jurisdiction.

## Limitations

- Thresholds are hand-picked starting values and have **not** been calibrated against labelled data. Do not treat the risk score as proof of misconduct.
- The identity check compares a few face proportions. It is a lightweight heuristic, not a reliable biometric.
- There is no authentication, and the audio monitor is not implemented.
- Lighting, glasses, camera angle and skin tone can affect landmark accuracy.

## Roadmap

- Evaluate on labelled recordings and report precision and recall per event type.
- Scheduled batch pipeline to a warehouse, with dbt models for session metrics.
- Authentication and per-organisation data separation.
- Audio activity monitoring.
