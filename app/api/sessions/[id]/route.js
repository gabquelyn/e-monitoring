import { getDb } from "@/lib/mongodb";
import { ok, fail, handle, parseId } from "@/lib/api";
import { computeRisk } from "@/lib/risk";

export const dynamic = "force-dynamic";

// Session with all of its events.
export const GET = handle(async (_req, { params }) => {
  const _id = parseId(params.id);
  if (!_id) return fail("Invalid session id");
  const db = await getDb();
  const session = await db.collection("sessions").findOne({ _id });
  if (!session) return fail("Session not found", 404);
  const events = await db.collection("events").find({ sessionId: _id }).sort({ startedAt: 1 }).toArray();
  return ok({
    session: { ...session, id: _id.toString(), _id: undefined },
    events: events.map((e) => ({ ...e, id: e._id.toString(), _id: undefined, sessionId: undefined })),
  });
});

// End a session: compute duration, risk score and event counts from the stored events.
export const PATCH = handle(async (_req, { params }) => {
  const _id = parseId(params.id);
  if (!_id) return fail("Invalid session id");
  const db = await getDb();
  const session = await db.collection("sessions").findOne({ _id });
  if (!session) return fail("Session not found", 404);
  if (session.status === "ended") return ok({ ...session, id: _id.toString(), _id: undefined });

  const events = await db.collection("events").find({ sessionId: _id }).toArray();
  const { score, level, counts, totalsMs } = computeRisk(events);
  const endedAt = new Date();
  const update = {
    status: "ended",
    endedAt,
    durationMs: endedAt.getTime() - new Date(session.startedAt).getTime(),
    riskScore: score,
    riskLevel: level,
    eventCounts: counts,
    eventTotalsMs: totalsMs,
  };
  await db.collection("sessions").updateOne({ _id }, { $set: update });
  return ok({ ...session, ...update, id: _id.toString(), _id: undefined });
});
