import { getDb } from "@/lib/mongodb";
import { ok, fail, handle, parseId, sanitizeEvent } from "@/lib/api";

export const dynamic = "force-dynamic";
const MAX_BATCH = 200;

// Append a batch of events to an active session.
export const POST = handle(async (req, { params }) => {
  const _id = parseId(params.id);
  if (!_id) return fail("Invalid session id");
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.events)) return fail("Body must be { events: [...] }");
  if (body.events.length > MAX_BATCH) return fail(`At most ${MAX_BATCH} events per request`);

  const db = await getDb();
  const session = await db.collection("sessions").findOne({ _id }, { projection: { status: 1 } });
  if (!session) return fail("Session not found", 404);
  if (session.status !== "active") return fail("Session has ended", 409);

  const docs = body.events.map((e) => sanitizeEvent(e, _id)).filter(Boolean);
  if (docs.length > 0) await db.collection("events").insertMany(docs);
  return ok({ inserted: docs.length, rejected: body.events.length - docs.length }, 201);
});
