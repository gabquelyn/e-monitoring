import { getDb } from "@/lib/mongodb";
import { ok, handle } from "@/lib/api";

export const dynamic = "force-dynamic";

// Start a session.
export const POST = handle(async (req) => {
  const body = await req.json().catch(() => ({}));
  const label = typeof body.label === "string" ? body.label.trim().slice(0, 80) : "";
  const db = await getDb();
  const startedAt = new Date();
  const { insertedId } = await db.collection("sessions").insertOne({
    label,
    status: "active",
    startedAt,
    endedAt: null,
  });
  return ok({ id: insertedId.toString(), startedAt: startedAt.toISOString() }, 201);
});

// List recent sessions with their summaries.
export const GET = handle(async () => {
  const db = await getDb();
  const sessions = await db.collection("sessions").find({}).sort({ startedAt: -1 }).limit(50).toArray();
  return ok(sessions.map((s) => ({ ...s, id: s._id.toString(), _id: undefined })));
});
