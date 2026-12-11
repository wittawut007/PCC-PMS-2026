"use client";

import type LType from "leaflet";
import { validPoint, type GeoPoint } from "./route-utils";

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function createLeafletMap(
  container: HTMLElement,
  center: GeoPoint,
  zoom = 13
): Promise<{ L: typeof LType; map: LType.Map }> {
  const mod = await import("leaflet");
  const L = (mod.default ?? mod) as typeof LType;

  // Create a dedicated child host that React will never reconcile, so Leaflet's
  // `.leaflet-container` classes are preserved across parent className updates.
  container.innerHTML = "";
  const host = document.createElement("div");
  host.style.width = "100%";
  host.style.height = "100%";
  host.style.position = "relative";
  container.appendChild(host);

  const map = L.map(host, {
    center: [center.lat, center.lng],
    zoom,
    scrollWheelZoom: false,
  });

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(map);

  return { L, map };
}

export function createLeafletPin(
  L: typeof LType,
  map: LType.Map,
  opts: {
    position: GeoPoint;
    title: string;
    color: string;
    glyph: string;
  }
): {
  setPosition: (p: GeoPoint) => void;
  dispose: () => void;
} {
  const icon = L.divIcon({
    className: "pcc-map-div-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:999px;display:grid;place-items:center;background:${escapeHtml(opts.color)};color:#ffffff;font-weight:700;font-size:12px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);user-select:none;" title="${escapeHtml(opts.title)}">${escapeHtml(opts.glyph)}</div>`,
  });

  const marker = L.marker([opts.position.lat, opts.position.lng], {
    icon,
    title: opts.title,
  }).addTo(map);

  marker.bindTooltip(opts.title, { direction: "top", offset: [0, -14] });

  return {
    setPosition(p: GeoPoint) {
      marker.setLatLng([p.lat, p.lng]);
    },
    dispose() {
      marker.remove();
    },
  };
}

export async function fetchOsrmRoadRoute(
  origin: GeoPoint,
  destination: GeoPoint
): Promise<GeoPoint[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`OSRM ตอบกลับสถานะ ${res.status}`);
    }
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        geometry?: { coordinates?: unknown };
      }>;
    };
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) {
      throw new Error("ไม่พบเส้นทางถนนระหว่างพิกัดที่ระบุ");
    }
    const points: GeoPoint[] = coords
      .map((pair) => {
        if (!Array.isArray(pair) || pair.length < 2) return null;
        const pt = { lat: Number(pair[1]), lng: Number(pair[0]) };
        return validPoint(pt) ? pt : null;
      })
      .filter((pt): pt is GeoPoint => pt !== null);

    if (points.length < 2) {
      throw new Error("ข้อมูลเส้นทางถนนไม่ถูกต้อง");
    }
    return points;
  } finally {
    window.clearTimeout(timer);
  }
}
