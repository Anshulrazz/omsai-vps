import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  try {
    await connectDB();
    const state = mongoose.connection.readyState;
    if (state !== 1) {
      return NextResponse.json({ status: "degraded", dbState: state, timestamp: new Date().toISOString() }, { status: 503 });
    }
    return NextResponse.json({ status: "ok", db: "connected", timestamp: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json(
      { status: "error", message: (err as Error).message, timestamp: new Date().toISOString() },
      { status: 503 },
    );
  }
}
