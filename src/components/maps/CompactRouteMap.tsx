"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin, Navigation } from "lucide-react";
import {
  distanceMeters,
  googleRouteUrl,
  redactGoogleKey,
  routeForTrip,
  type TripGpsRoute,
} from "@/lib/maps/route-utils";
import {
  createPinMarker,
  getEffectiveMapsConfig,
  loadGoogleMaps,
  subscribeAuthFailure,
  subscribeMapsConfig,
} from "@/lib/maps/google-maps-client";
import { createLeafletMap, createLeafletPin } from "@/lib/maps/leaflet-client";

interface CompactRouteMapProps {
  tripNo?: string;
  originLabel?: string;
  destinationLabel?: string;
  gpsRoute?: TripGpsRoute | null;
  height?: number | string;
  showDirectionsButton?: boolean;
  showStatusCaption?: boolean;
  showDistanceBadge?: boolean;
  className?: string;
}

export function CompactRouteMap({
  tripNo,
  originLabel = "โรงงาน / คลัง PCC",
  destinationLabel = "หน้างานโครงการ",
  gpsRoute,
  height = 172,
  showDirectionsButton = false,
  showStatusCaption = true,
  showDistanceBadge = false,
  className = "",
}: CompactRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [mapState, setMapState] = useState<"loading" | "ready" | "fallback">(
    "loading"
  );
  const [statusMessage, setStatusMessage] = useState("กำลังโหลดแผนที่…");

  const path = useMemo(() => routeForTrip(gpsRoute), [gpsRoute]);
  const externalRouteHref = useMemo(() => googleRouteUrl(path), [path]);
  const totalDistanceKm = useMemo(() => {
    if (path.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      total += distanceMeters(path[i - 1], path[i]);
    }
    return Math.round((total / 1000) * 10) / 10;
  }, [path]);
  const isFullHeight = height === "100%";

  useEffect(() => {
    const unsubConfig = subscribeMapsConfig(() =>
      setConfigVersion((v) => v + 1)
    );
    const unsubAuth = subscribeAuthFailure((msg) => {
      setMapState("fallback");
      setStatusMessage(msg);
    });
    return () => {
      unsubConfig();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    let disposed = false;
    let googleMapInstance: any = null;
    let googlePolyline: any = null;
    let leafletMap: any = null;
    let resizeObserver: ResizeObserver | null = null;
    const markers: Array<{ dispose: () => void }> = [];

    async function mount() {
      const box = containerRef.current;
      if (!box) return;

      setMapState("loading");
      setStatusMessage("กำลังเชื่อมต่อแผนที่…");

      const cfg = await getEffectiveMapsConfig();
      if (disposed) return;

      if (cfg.provider === "osm") {
        try {
          const { L, map } = await createLeafletMap(box, path[0], 12);
          if (disposed || !containerRef.current) {
            map.remove();
            return;
          }
          leafletMap = map;

          const originPin = createLeafletPin(L, map, {
            position: path[0],
            title: `ต้นทาง: ${originLabel}`,
            color: "#16b77b",
            glyph: "A",
          });
          const destPin = createLeafletPin(L, map, {
            position: path[path.length - 1],
            title: `ปลายทาง: ${destinationLabel}`,
            color: "#f34b63",
            glyph: "B",
          });
          markers.push(originPin, destPin);

          const latLngs = path.map((p) => [p.lat, p.lng] as [number, number]);
          L.polyline(latLngs, {
            color: "#1675ff",
            weight: 4,
            opacity: 0.88,
          }).addTo(map);

          const bounds = L.latLngBounds(latLngs);
          map.fitBounds(bounds, { padding: [28, 28] });
          requestAnimationFrame(() => {
            if (!disposed) map.invalidateSize();
          });
          if (typeof ResizeObserver !== "undefined" && containerRef.current) {
            resizeObserver = new ResizeObserver(() => {
              if (!disposed && leafletMap) {
                leafletMap.invalidateSize();
              }
            });
            resizeObserver.observe(containerRef.current);
          }

          setMapState("ready");
          setStatusMessage(
            `OpenStreetMap · เส้นทาง${tripNo ? ` ${tripNo}` : ""} A → B · ไม่มี GPS รถจริง`
          );
        } catch (err: unknown) {
          if (disposed) return;
          setMapState("fallback");
          setStatusMessage(
            err instanceof Error ? err.message : "โหลดแผนที่ OpenStreetMap ไม่สำเร็จ"
          );
        }
        return;
      }

      if (cfg.isDisabled) {
        setMapState("fallback");
        setStatusMessage("ปิด Google Maps สำหรับแท็บนี้ · กดลิงก์เพื่อเปิดแผนที่ภายนอก");
        return;
      }

      if (!cfg.key) {
        setMapState("fallback");
        setStatusMessage(
          gpsRoute?.mode === "custom"
            ? "พิกัดเส้นทางที่บันทึก · เปิดลิงก์เพื่อดูบน Google Maps"
            : "พิกัดเส้นทางตัวอย่าง · เปิดลิงก์เพื่อดูบน Google Maps"
        );
        return;
      }

      try {
        const maps = await loadGoogleMaps(cfg.key);
        if (disposed || !containerRef.current) return;

        box.innerHTML = "";
        googleMapInstance = new maps.Map(box, {
          center: path[0],
          zoom: 12,
          mapId: cfg.mapId || "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "cooperative",
        });

        const originMarker = await createPinMarker(maps, googleMapInstance, {
          position: path[0],
          title: `ต้นทาง: ${originLabel}`,
          color: "#16b77b",
          glyph: "A",
        });
        if (disposed) {
          originMarker.dispose();
          return;
        }
        markers.push(originMarker);

        const destMarker = await createPinMarker(maps, googleMapInstance, {
          position: path[path.length - 1],
          title: `ปลายทาง: ${destinationLabel}`,
          color: "#f34b63",
          glyph: "B",
        });
        if (disposed) {
          destMarker.dispose();
          return;
        }
        markers.push(destMarker);

        googlePolyline = new maps.Polyline({
          map: googleMapInstance,
          path,
          strokeColor: "#1675ff",
          strokeWeight: 4,
          strokeOpacity: 0.88,
        });

        const bounds = new maps.LatLngBounds();
        path.forEach((p) => bounds.extend(p));
        googleMapInstance.fitBounds(bounds, 28);

        setMapState("ready");
        setStatusMessage(
          `Google Maps · เส้นทาง${tripNo ? ` ${tripNo}` : ""} A → B · ไม่มี GPS รถจริง`
        );
      } catch (err: unknown) {
        if (disposed) return;
        const rawMsg =
          err instanceof Error ? err.message : "โหลดแผนที่ Google Maps ไม่สำเร็จ";
        setMapState("fallback");
        setStatusMessage(redactGoogleKey(rawMsg));
      }
    }

    mount();

    return () => {
      disposed = true;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      markers.forEach((m) => m.dispose());
      if (leafletMap) {
        leafletMap.remove();
        leafletMap = null;
      }
      if (googlePolyline) googlePolyline.setMap(null);
      if (googleMapInstance && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(googleMapInstance);
      }
    };
  }, [path, originLabel, destinationLabel, tripNo, gpsRoute?.mode, configVersion]);

  return (
    <div className={`${isFullHeight ? "h-full flex flex-col min-h-0" : ""} ${className}`.trim()}>
      <div
        className={`relative rounded-[10px] overflow-hidden border border-[#DCE6F5] bg-gradient-to-br from-[#EAF1F6] to-[#E3F5E9] ${
          isFullHeight ? "flex-1 min-h-[130px]" : ""
        }`}
        style={isFullHeight ? undefined : { height }}
      >
        <div
          ref={containerRef}
          className={`absolute inset-0 transition-opacity duration-200 ${
            mapState === "ready" ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        />

        {showDistanceBadge && totalDistanceKm > 0 && (
          <div className="pointer-events-none absolute top-2 right-2 z-[450] rounded-full bg-white/95 backdrop-blur-sm border border-[#DCE6F5] px-2.5 py-0.5 text-[10px] font-semibold text-[#0F2B5C] shadow-sm">
            ระยะทาง ~{totalDistanceKm.toLocaleString("th-TH")} กม.
          </div>
        )}

        {mapState !== "ready" && (
          <div className="relative z-10 h-full flex flex-col justify-center items-center gap-2.5 px-4 text-center text-xs text-[#6584AC]">
            <MapPin className="w-5 h-5 text-[#6584AC]" />
            <span className="font-medium text-[#1E3A6D]">
              {originLabel} → {destinationLabel}
            </span>
            <a
              href={externalRouteHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#075DD8] font-semibold underline text-[11px]"
            >
              เปิด Google Maps <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>

      {showStatusCaption && (
        <small
          className="block mt-1.5 text-[10px] text-[#64748B]"
          role="status"
        >
          {statusMessage}
        </small>
      )}

      {showDirectionsButton && (
        <div className="mt-2.5">
          <a
            href={externalRouteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-[#EDF4FF] hover:bg-[#DCEBFF] text-[#075DD8] font-bold text-xs px-3 py-2.5 border border-[#C7DCFF] transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>เปิดนำทางใน Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}
