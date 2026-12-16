import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { EVENT_TYPES, SEVERITIES } from "./config";

export const ok = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

export const parseId = (id) => (typeof id === "string" && ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null);

export function handle(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      console.error(err);
      return fail(err.message?.includes("MONGODB_URI") ? err.message : "Server error", 500);
    }
  };
}

const MAX_DURATION_MS = 6 * 60 * 60 * 1000;

// Returns a clean event document or null if the input is invalid.
export function sanitizeEvent(e, sessionId) {
  if (!e || typeof e !== "object") return null;
  if (!EVENT_TYPES.includes(e.type)) return null;
  const startedAt = new Date(e.startedAt);
  if (Number.isNaN(startedAt.getTime())) return null;
  const durationMs = Number(e.durationMs);
  if (!Number.isFinite(durationMs) || durationMs < 0 || durationMs > MAX_DURATION_MS) return null;
  const severity = SEVERITIES.includes(e.severity) ? e.severity : "low";
  let meta = {};
  if (e.meta && typeof e.meta === "object" && JSON.stringify(e.meta).length <= 500) meta = e.meta;
  return { sessionId, type: e.type, startedAt, durationMs: Math.round(durationMs), severity, meta };
}
