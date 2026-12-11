import { NextResponse } from "next/server";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const provider =
    process.env.MAP_PROVIDER?.trim().toLowerCase() === "google"
      ? "google"
      : "osm";

  return NextResponse.json(
    {
      provider,
      browserKey: process.env.GOOGLE_MAPS_BROWSER_API_KEY?.trim() || "",
      mapId: process.env.GOOGLE_MAPS_MAP_ID?.trim() || "DEMO_MAP_ID",
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
