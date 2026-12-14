import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getMapsIntegrationSettings } from "@/lib/settings-phase34-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dbMaps = await getMapsIntegrationSettings();

  const envProvider =
    process.env.MAP_PROVIDER?.trim().toLowerCase() === "google"
      ? "google"
      : "osm";

  const provider = dbMaps.provider || envProvider;
  const browserKey =
    dbMaps.googleMapsApiKey?.trim() ||
    process.env.GOOGLE_MAPS_BROWSER_API_KEY?.trim() ||
    "";
  const mapId =
    dbMaps.googleMapId?.trim() ||
    process.env.GOOGLE_MAPS_MAP_ID?.trim() ||
    "DEMO_MAP_ID";

  return NextResponse.json(
    {
      provider,
      browserKey,
      mapId,
      defaultOrigin: {
        label: dbMaps.defaultOriginLabel,
        lat: dbMaps.defaultOriginLat,
        lng: dbMaps.defaultOriginLng,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
