import { NextResponse } from "next/server";
import { cloudFromEnv } from "@/lib/cloud";

export const dynamic = "force-dynamic";
export function GET() {
  return NextResponse.json({ sync: Boolean(cloudFromEnv()) });
}
