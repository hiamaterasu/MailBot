import { NextResponse } from "next/server";
const db = require("@/lib/db");

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  const s = db.read();
  const result = s.results.find((r) => r.id === params.id);
  if (!result) return NextResponse.json({ error: "not found" }, { status: 404 });
  // Include the full timeline for this recipient.
  const timeline = s.results
    .filter((r) => r.recipientId === result.recipientId)
    .sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
  return NextResponse.json({ result, timeline });
}
