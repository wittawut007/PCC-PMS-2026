"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, MapPin } from "lucide-react";
import { CompactRouteMap } from "@/components/maps/CompactRouteMap";
import {
  DEFAULT_DEMO_ROUTE,
  googlePlaceSearchUrl,
  googlePointUrl,
  redactGoogleKey,
  validPoint,
  type GeoPoint,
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

export interface DashboardMapTrip {
  id: string;
  projectId: string;
  projectName: string;
  origin?: string;
  destination?: string;
  status: "planned" | "accepted" | "ready" | "departed" | "arrived" | "delivered";
  gpsRoute?: TripGpsRoute | null;
}

export interface DashboardMapProject {
  id: string;
  code: string;
  name: string;
  status: "active" | "draft" | "closed" | "waiting" | "late";
  siteAddress?: string;
  siteCoords?: GeoPoint | null;
}

interface DashboardOverviewMapProps {
  trips: DashboardMapTrip[];
  projects: DashboardMapProject[];
}

const STATUS_PIN_COLORS: Record<DashboardMapProject["status"], string> = {
  active: "#16B77B",
  late: "#F34B63",
  waiting: "#F7A63C",
  draft: "#94A3B8",
  closed: "#8F73EB",
};

function ProjectSitesMultiMap({ projects }: { projects: DashboardMapProject[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [mapState, setMapState] = useState<"loading" | "ready" | "fallback">("loading");
  const [fallbackNote, setFallbackNote] = useState("กำลังโหลดพิกัดโครงการ…");

  const sitePins = useMemo(() => {
    const base = DEFAULT_DEMO_ROUTE[DEFAULT_DEMO_ROUTE.length - 1];
    return projects.slice(0, 8).map((p, idx) => {
      const hasReal = p.siteCoords && validPoint(p.siteCoords);
      const point: GeoPoint = hasReal
        ? p.siteCoords!
        : {
            lat: base.lat + ((idx % 3) - 1) * 0.018,
            lng: base.lng + (Math.floor(idx / 3) - 0.5) * 0.022,
          };
      return {
        ...p,
        point,
        isApprox: !hasReal,
        color: STATUS_PIN_COLORS[p.status] || "#1675FF",
      };
    });
  }, [projects]);

  useEffect(() => {
    const unsubCfg = subscribeMapsConfig(() => setConfigVersion((v) => v + 1));
    const unsubAuth = subscribeAuthFailure((msg) => {
      setMapState("fallback");
      setFallbackNote(msg);
    });
    return () => {
      unsubCfg();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    let disposed = false;
    let googleMapInstance: any = null;
    let leafletMap: any = null;
    let resizeObserver: ResizeObserver | null = null;
    const markers: Array<{ dispose: () => void }> = [];

    async function mount() {
      const box = containerRef.current;
      if (!box) return;

      if (sitePins.length === 0) {
        setMapState("fallback");
        setFallbackNote("ยังไม่มีโครงการในขอบเขตที่เลือก");
        return;
      }

      setMapState("loading");
      const cfg = await getEffectiveMapsConfig();
      if (disposed) return;

      if (cfg.provider === "osm") {
        try {
          const { L, map } = await createLeafletMap(box, sitePins[0].point, 11);
          if (disposed || !containerRef.current) {
            map.remove();
            return;
          }
          leafletMap = map;

          for (const pin of sitePins) {
            const m = createLeafletPin(L, map, {
              position: pin.point,
              title: `${pin.code} · ${pin.name}${pin.isApprox ? " (พิกัดอ้างอิง)" : ""}`,
              color: pin.color,
              glyph: pin.code.slice(0, 2),
            });
            markers.push(m);
          }

          if (sitePins.length > 1) {
            const bounds = L.latLngBounds(
              sitePins.map((p) => [p.point.lat, p.point.lng] as [number, number])
            );
            map.fitBounds(bounds, { padding: [26, 26], maxZoom: 13 });
          }

          requestAnimationFrame(() => {
            if (!disposed) map.invalidateSize();
          });

          if (typeof ResizeObserver !== "undefined" && containerRef.current) {
            resizeObserver = new ResizeObserver(() => {
              if (!disposed && leafletMap) leafletMap.invalidateSize();
            });
            resizeObserver.observe(containerRef.current);
          }

          setMapState("ready");
        } catch (err: unknown) {
          if (disposed) return;
          setMapState("fallback");
          setFallbackNote(
            err instanceof Error ? err.message : "โหลดแผนที่ OpenStreetMap ไม่สำเร็จ"
          );
        }
        return;
      }

      if (cfg.isDisabled || !cfg.key) {
        setMapState("fallback");
        setFallbackNote(
          cfg.isDisabled
            ? "ปิด Google Maps สำหรับแท็บนี้"
            : "คลิกโครงการเพื่อเปิดตำแหน่งใน Google Maps"
        );
        return;
      }

      try {
        const maps = await loadGoogleMaps(cfg.key);
        if (disposed || !containerRef.current) return;

        box.innerHTML = "";
        googleMapInstance = new maps.Map(box, {
          center: sitePins[0].point,
          zoom: 11,
          mapId: cfg.mapId || "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "cooperative",
        });

        const bounds = new maps.LatLngBounds();
        for (const pin of sitePins) {
          const m = await createPinMarker(maps, googleMapInstance, {
            position: pin.point,
            title: `${pin.code} · ${pin.name}`,
            color: pin.color,
            glyph: pin.code.slice(0, 2),
          });
          if (disposed) {
            m.dispose();
            return;
          }
          markers.push(m);
          bounds.extend(pin.point);
        }

        if (sitePins.length > 1) {
          googleMapInstance.fitBounds(bounds, 26);
        }
        setMapState("ready");
      } catch (err: unknown) {
        if (disposed) return;
        setMapState("fallback");
        setFallbackNote(
          redactGoogleKey(
            err instanceof Error ? err.message : "โหลดแผนที่ Google Maps ไม่สำเร็จ"
          )
        );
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
      if (googleMapInstance && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(googleMapInstance);
      }
    };
  }, [sitePins, configVersion]);

  return (
    <div className="relative flex-1 min-h-[130px] rounded-[10px] overflow-hidden border border-[#DCE6F5] bg-gradient-to-br from-[#EAF1F6] to-[#E3F5E9]">
      <div
        ref={containerRef}
        className={`absolute inset-0 transition-opacity duration-200 ${
          mapState === "ready" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      {mapState !== "ready" && (
        <div className="relative z-10 h-full flex flex-col justify-center gap-1.5 p-3 overflow-y-auto">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1E3A6D]">
            <MapPin className="w-3.5 h-3.5 text-[#1675FF] shrink-0" />
            <span>{fallbackNote}</span>
          </div>
          <div className="flex flex-col gap-1">
            {sitePins.slice(0, 4).map((p) => {
              const href = p.siteCoords
                ? googlePointUrl(p.siteCoords)
                : googlePlaceSearchUrl(p.siteAddress || p.name);
              return (
                <a
                  key={p.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-md bg-white/90 px-2 py-1 text-[11px] text-[#0F2B5C] border border-[#DCE6F5] hover:border-[#1675FF]"
                >
                  <span className="truncate font-medium">
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.code} · {p.name}
                  </span>
                  <ExternalLink className="w-3 h-3 text-[#075DD8] shrink-0" />
                </a>
              );
            })}
          </div>
        </div>
      )}

      {sitePins.length > 0 && (
        <div className="pointer-events-none absolute top-2 right-2 z-[450] rounded-full bg-white/95 backdrop-blur-sm border border-[#DCE6F5] px-2.5 py-0.5 text-[10px] font-semibold text-[#0F2B5C] shadow-sm">
          {sitePins.length} ไซต์โครงการ
        </div>
      )}
    </div>
  );
}

export function DashboardOverviewMap({
  trips,
  projects,
}: DashboardOverviewMapProps) {
  const [mode, setMode] = useState<"route" | "sites">("route");

  const activeTrip = useMemo(
    () =>
      trips.find((t) => t.status === "departed") ||
      trips.find((t) => t.status === "arrived") ||
      trips[0] ||
      null,
    [trips]
  );

  const tripBadgeText = activeTrip
    ? `${activeTrip.id} · ${
        activeTrip.status === "departed"
          ? "กำลังขนส่ง"
          : activeTrip.status === "delivered"
            ? "ส่งมอบแล้ว"
            : activeTrip.projectName
      }`
    : "เส้นทางสาธิต PCC";

  return (
    <div className="flex flex-col flex-1 min-h-0 gap-1.5">
      {/* Mode Toggle + Quick Info */}
      <div className="flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div
          className="inline-flex shrink-0 whitespace-nowrap rounded-lg bg-[#EFF4FC] p-0.5 border border-[#DCE6F5]"
          role="tablist"
          aria-label="มุมมองแผนที่"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "route"}
            onClick={() => setMode("route")}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              mode === "route"
                ? "bg-white text-[#075DD8] shadow-xs"
                : "text-[#64748B] hover:text-[#0F2B5C]"
            }`}
          >
            เส้นทาง
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sites"}
            onClick={() => setMode("sites")}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              mode === "sites"
                ? "bg-white text-[#075DD8] shadow-xs"
                : "text-[#64748B] hover:text-[#0F2B5C]"
            }`}
          >
            ไซต์งาน ({projects.length})
          </button>
        </div>

        <Link
          href={activeTrip ? "/transport" : "/projects"}
          className="text-[10px] font-medium text-[#64748B] hover:text-[#075DD8] truncate min-w-0 flex-1 text-right"
          title={tripBadgeText}
        >
          {mode === "route" ? tripBadgeText : "คลิกหมุดดูรายละเอียด"}
        </Link>
      </div>

      {/* Map Canvas Filling Remaining Height */}
      <div className="relative flex-1 min-h-[130px] flex flex-col">
        {mode === "route" ? (
          <CompactRouteMap
            tripNo={activeTrip?.id}
            originLabel={activeTrip?.origin || "โรงงาน PCC"}
            destinationLabel={activeTrip?.destination || "หน้างานโครงการ"}
            gpsRoute={activeTrip?.gpsRoute}
            height="100%"
            showStatusCaption={false}
            showDistanceBadge
          />
        ) : (
          <ProjectSitesMultiMap projects={projects} />
        )}
      </div>
    </div>
  );
}
