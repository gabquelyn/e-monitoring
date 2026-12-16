// Data quality checks for the sessions and events collections.
// Usage: npm run check:data   (reads MONGODB_URI from .env.local)
require("dotenv").config({ path: ".env.local" });
const { MongoClient } = require("mongodb");

const TYPES = ["no_face", "multiple_faces", "looking_away", "mouth_open", "head_tilt", "identity_mismatch"];
const STALE_MS = 6 * 60 * 60 * 1000;

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
  const client = await new MongoClient(process.env.MONGODB_URI).connect();
  const db = client.db(process.env.MONGODB_DB || "e_monitoring");
  const sessions = await db.collection("sessions").find({}).toArray();
  const events = await db.collection("events").find({}).toArray();
  const byId = new Map(sessions.map((s) => [s._id.toString(), s]));
  const issues = [];
  const add = (name, rows) => rows.length && issues.push({ check: name, count: rows.length, sample: rows.slice(0, 3).map((r) => r._id.toString()) });

  add("events with no matching session", events.filter((e) => !byId.has(e.sessionId?.toString())));
  add("events with unknown type", events.filter((e) => !TYPES.includes(e.type)));
  add("events with invalid duration", events.filter((e) => !Number.isFinite(e.durationMs) || e.durationMs < 0));
  add("events with invalid start time", events.filter((e) => !(e.startedAt instanceof Date) || Number.isNaN(e.startedAt.getTime())));
  add("events starting before their session", events.filter((e) => {
    const s = byId.get(e.sessionId?.toString());
    return s && e.startedAt < new Date(s.startedAt.getTime() - 5000);
  }));
  add("sessions still active after 6 hours", sessions.filter((s) => s.status === "active" && Date.now() - s.startedAt.getTime() > STALE_MS));
  add("ended sessions missing a risk score", sessions.filter((s) => s.status === "ended" && typeof s.riskScore !== "number"));

  const seen = new Map();
  const dupes = events.filter((e) => {
    const k = `${e.sessionId}|${e.type}|${e.startedAt?.getTime()}`;
    if (seen.has(k)) return true;
    seen.set(k, 1);
    return false;
  });
  add("duplicate events", dupes);

  console.log(`Checked ${sessions.length} sessions and ${events.length} events.`);
  if (issues.length === 0) console.log("No issues found.");
  else {
    console.table(issues.map((i) => ({ check: i.check, count: i.count, sample_ids: i.sample.join(", ") })));
    process.exitCode = 1;
  }
  await client.close();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
