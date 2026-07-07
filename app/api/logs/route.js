import { NextResponse } from "next/server";
const db = require("@/lib/db");

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ logs: db.read().logs });
}

export async function DELETE() {
  db.update((s) => {
    s.logs = [];
  });
  return NextResponse.json({ ok: true });
}
