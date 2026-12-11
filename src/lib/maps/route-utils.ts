export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface TripGpsRoute {
  mode?: "demo" | "custom";
  path: GeoPoint[];
  updatedAt?: string;
  updatedBy?: string;
}

// Public example coordinates only (factory -> Bang Pa-in site demo path).
export const DEFAULT_DEMO_ROUTE: GeoPoint[] = [
  { lat: 14.239, lng: 100.605 },
  { lat: 14.221, lng: 100.609 },
  { lat: 14.204, lng: 100.615 },
];

export function validPoint(p: unknown): p is GeoPoint {
  if (!p || typeof p !== "object") return false;
  const candidate = p as { lat?: unknown; lng?: unknown };
  return (
    typeof candidate.lat === "number" &&
    typeof candidate.lng === "number" &&
    Number.isFinite(candidate.lat) &&
    Number.isFinite(candidate.lng) &&
    Math.abs(candidate.lat) <= 90 &&
    Math.abs(candidate.lng) <= 180
  );
}

export function parseTripGpsRoute(raw: unknown): TripGpsRoute | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.path) || obj.path.length < 2) return null;

  const validPoints: GeoPoint[] = [];
  for (const pt of obj.path) {
    if (!validPoint(pt)) return null;
    validPoints.push({ lat: Number(pt.lat), lng: Number(pt.lng) });
  }

  return {
    mode: obj.mode === "custom" ? "custom" : "demo",
    path: validPoints,
    ...(typeof obj.updatedAt === "string" ? { updatedAt: obj.updatedAt } : {}),
    ...(typeof obj.updatedBy === "string" ? { updatedBy: obj.updatedBy } : {}),
  };
}

export function parseSiteCoords(formDetails: unknown): GeoPoint | null {
  if (!formDetails || typeof formDetails !== "object" || Array.isArray(formDetails)) {
    return null;
  }
  const obj = formDetails as Record<string, unknown>;

  if (obj.siteCoords && validPoint(obj.siteCoords)) {
    return {
      lat: Number(obj.siteCoords.lat),
      lng: Number(obj.siteCoords.lng),
    };
  }

  const latNum =
    typeof obj.siteLat === "number"
      ? obj.siteLat
      : typeof obj.siteLat === "string" && obj.siteLat.trim()
        ? Number(obj.siteLat)
        : NaN;
  const lngNum =
    typeof obj.siteLng === "number"
      ? obj.siteLng
      : typeof obj.siteLng === "string" && obj.siteLng.trim()
        ? Number(obj.siteLng)
        : NaN;

  const pair = { lat: latNum, lng: lngNum };
  return validPoint(pair) ? pair : null;
}

export function routeForTrip(gpsRoute?: unknown): GeoPoint[] {
  const parsed = parseTripGpsRoute(gpsRoute);
  if (parsed) {
    return parsed.path.map((p) => ({ lat: p.lat, lng: p.lng }));
  }
  return DEFAULT_DEMO_ROUTE.map((p) => ({ lat: p.lat, lng: p.lng }));
}

export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const q =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(q), Math.sqrt(Math.max(0, 1 - q)));
}

export function positionAlong(path: GeoPoint[], fraction: number): GeoPoint {
  if (!Array.isArray(path) || path.length === 0) {
    return { ...DEFAULT_DEMO_ROUTE[0] };
  }
  if (path.length === 1) {
    return { lat: path[0].lat, lng: path[0].lng };
  }

  const p = Math.max(0, Math.min(1, Number(fraction) || 0));
  if (p === 0) return { lat: path[0].lat, lng: path[0].lng };
  if (p === 1) {
    const last = path[path.length - 1];
    return { lat: last.lat, lng: last.lng };
  }

  const lengths = path.slice(1).map((point, i) => distanceMeters(path[i], point));
  const total = lengths.reduce((sum, len) => sum + len, 0);
  if (!total) return { lat: path[0].lat, lng: path[0].lng };

  let remaining = p * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const ratio = lengths[i]
        ? Math.max(0, Math.min(1, remaining / lengths[i]))
        : 0;
      const a = path[i];
      const b = path[i + 1];
      const rad = Math.PI / 180;
      const angle = lengths[i] / 6371000;
      const sin = Math.sin(angle);

      if (Math.abs(sin) < 1e-10) {
        const delta = ((b.lng - a.lng + 540) % 360) - 180;
        return {
          lat: a.lat + (b.lat - a.lat) * ratio,
          lng: ((a.lng + delta * ratio + 540) % 360) - 180,
        };
      }

      const A = Math.sin((1 - ratio) * angle) / sin;
      const B = Math.sin(ratio * angle) / sin;
      const x =
        A * Math.cos(a.lat * rad) * Math.cos(a.lng * rad) +
        B * Math.cos(b.lat * rad) * Math.cos(b.lng * rad);
      const y =
        A * Math.cos(a.lat * rad) * Math.sin(a.lng * rad) +
        B * Math.cos(b.lat * rad) * Math.sin(b.lng * rad);
      const z = A * Math.sin(a.lat * rad) + B * Math.sin(b.lat * rad);

      return {
        lat: Math.atan2(z, Math.hypot(x, y)) / rad,
        lng: Math.atan2(y, x) / rad,
      };
    }
    remaining -= lengths[i];
  }

  const last = path[path.length - 1];
  return { lat: last.lat, lng: last.lng };
}

export function formatPoint(p: GeoPoint): string {
  return `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
}

export function googlePointUrl(p: GeoPoint): string {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(formatPoint(p))
  );
}

export function googleRouteUrl(path: GeoPoint[]): string {
  const safePath = path.length >= 2 ? path : DEFAULT_DEMO_ROUTE;
  const origin = safePath[0];
  const destination = safePath[safePath.length - 1];
  return (
    "https://www.google.com/maps/dir/?api=1&origin=" +
    encodeURIComponent(formatPoint(origin)) +
    "&destination=" +
    encodeURIComponent(formatPoint(destination)) +
    "&travelmode=driving"
  );
}

export function googlePlaceSearchUrl(query: string): string {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(query.trim() || "ประเทศไทย")
  );
}

export function defaultFractionForStatus(status: string): number {
  const s = (status || "").toUpperCase();
  if (s === "ARRIVED" || s === "COMPLETED" || s === "DELIVERED") return 1;
  if (s === "IN_TRANSIT" || s === "DEPARTED") return 0.5;
  return 0;
}

export function redactGoogleKey(message: string): string {
  return String(message || "")
    .replace(/AIza[\w-]+/g, "[redacted]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]");
}
