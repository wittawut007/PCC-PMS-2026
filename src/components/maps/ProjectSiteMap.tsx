"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import {
  DEFAULT_DEMO_ROUTE,
  formatPoint,
  googlePlaceSearchUrl,
  googlePointUrl,
  redactGoogleKey,
  validPoint,
  type GeoPoint,
} from "@/lib/maps/route-utils";
import {
  createPinMarker,
  getEffectiveMapsConfig,
  loadGoogleMaps,
  subscribeAuthFailure,
  subscribeMapsConfig,
} from "@/lib/maps/google-maps-client";
import { createLeafletMap, createLeafletPin } from "@/lib/maps/leaflet-client";

interface ProjectSiteMapProps {
  projectName: string;
  siteAddress: string;
  siteCoords?: GeoPoint | null;
  fallbackCoords?: GeoPoint | null;
  height?: number;
}

export function ProjectSiteMap({
  projectName,
  siteAddress,
  siteCoords,
  fallbackCoords,
  height = 200,
}: ProjectSiteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [mapState, setMapState] = useState<"loading" | "ready" | "fallback">(
    "loading"
  );
  const [resolvedPoint, setResolvedPoint] = useState<GeoPoint | null>(
    siteCoords ?? fallbackCoords ?? null
  );
  const [statusMessage, setStatusMessage] = useState("กำลังโหลดแผนที่ไซต์งาน…");

  const defaultCenter = useMemo<GeoPoint>(
    () =>
      siteCoords ??
      fallbackCoords ??
      DEFAULT_DEMO_ROUTE[DEFAULT_DEMO_ROUTE.length - 1],
    [siteCoords, fallbackCoords]
  );

  const externalMapHref = useMemo(() => {
    if (resolvedPoint && validPoint(resolvedPoint)) {
      return googlePointUrl(resolvedPoint);
    }
    return googlePlaceSearchUrl(siteAddress || projectName);
  }, [resolvedPoint, siteAddress, projectName]);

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
    let leafletMap: any = null;
    let pinMarker: { dispose: () => void } | null = null;

    async function mount() {
      const box = containerRef.current;
      if (!box) return;

      setMapState("loading");
      const cfg = await getEffectiveMapsConfig();
      if (disposed) return;

      if (cfg.provider === "osm") {
        try {
          const { L, map } = await createLeafletMap(box, defaultCenter, 14);
          if (disposed || !containerRef.current) {
            map.remove();
            return;
          }
          leafletMap = map;
          setResolvedPoint(defaultCenter);

          pinMarker = createLeafletPin(L, map, {
            position: defaultCenter,
            title: projectName,
            color: "#075dd8",
            glyph: "📍",
          });

          requestAnimationFrame(() => {
            if (!disposed) map.invalidateSize();
          });

          setMapState("ready");
          setStatusMessage(
            siteCoords
              ? `OpenStreetMap · พิกัดไซต์งานที่บันทึกไว้ (${formatPoint(defaultCenter)})`
              : "OpenStreetMap · แสดงตำแหน่งอ้างอิงเบื้องต้น (ระบุพิกัดในหน้าแก้ไขโครงการเพื่อปักหมุดแม่นยำ)"
          );
        } catch (err: unknown) {
          if (disposed) return;
          setMapState("fallback");
          setStatusMessage(
            err instanceof Error ? err.message : "โหลด OpenStreetMap ไม่สำเร็จ"
          );
        }
        return;
      }

      if (cfg.isDisabled || !cfg.key) {
        setMapState("fallback");
        setStatusMessage(
          cfg.isDisabled
            ? "ปิด Google Maps สำหรับแท็บนี้ · กดลิงก์เพื่อดูสถานที่บน Google Maps"
            : "เปิดลิงก์เพื่อดูตำแหน่งไซต์งานบน Google Maps"
        );
        return;
      }

      try {
        const maps = await loadGoogleMaps(cfg.key);
        if (disposed || !containerRef.current) return;

        let targetPoint: GeoPoint = defaultCenter;
        let usedSource: "coords" | "geocoded" | "fallback" = siteCoords
          ? "coords"
          : "fallback";

        if (!siteCoords && siteAddress && siteAddress.trim() !== "—") {
          try {
            const geocodingLib = await maps.importLibrary("geocoding");
            if (geocodingLib?.Geocoder) {
              const geocoder = new geocodingLib.Geocoder();
              const geoRes = await geocoder.geocode({
                address: `${siteAddress} Thailand`,
                region: "TH",
              });
              const loc = geoRes?.results?.[0]?.geometry?.location;
              if (loc) {
                const candidate = { lat: Number(loc.lat()), lng: Number(loc.lng()) };
                if (validPoint(candidate)) {
                  targetPoint = candidate;
                  usedSource = "geocoded";
                }
              }
            }
          } catch {
            // Geocoding API might not be enabled; keep default/fallback coordinates silently
          }
        }

        if (disposed) return;
        setResolvedPoint(targetPoint);

        box.innerHTML = "";
        googleMapInstance = new maps.Map(box, {
          center: targetPoint,
          zoom: 14,
          mapId: cfg.mapId || "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: "cooperative",
        });

        pinMarker = await createPinMarker(maps, googleMapInstance, {
          position: targetPoint,
          title: projectName,
          color: "#075dd8",
          glyph: "📍",
        });
        if (disposed) {
          pinMarker.dispose();
          return;
        }

        setMapState("ready");
        if (usedSource === "coords") {
          setStatusMessage(
            `Google Maps · พิกัดไซต์งานที่บันทึกไว้ (${formatPoint(targetPoint)})`
          );
        } else if (usedSource === "geocoded") {
          setStatusMessage(`Google Maps · ค้นหาจากที่อยู่ "${siteAddress}"`);
        } else {
          setStatusMessage(
            "Google Maps · แสดงตำแหน่งอ้างอิงเบื้องต้น (ระบุพิกัดในหน้าแก้ไขโครงการเพื่อปักหมุดแม่นยำ)"
          );
        }
      } catch (err: unknown) {
        if (disposed) return;
        const msg =
          err instanceof Error ? err.message : "โหลด Google Maps ไม่สำเร็จ";
        setMapState("fallback");
        setStatusMessage(redactGoogleKey(msg));
      }
    }

    mount();

    return () => {
      disposed = true;
      pinMarker?.dispose();
      if (leafletMap) {
        leafletMap.remove();
        leafletMap = null;
      }
      if (googleMapInstance && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(googleMapInstance);
      }
    };
  }, [projectName, siteAddress, siteCoords, defaultCenter, configVersion]);

  return (
    <div className="mt-4 pt-4 border-t border-[#E4EAF4] space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0D255B] inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#075DD8]" />
          แผนที่สถานที่ก่อสร้าง
        </span>
        <a
          href={externalMapHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#075DD8] hover:underline"
        >
          เปิดใน Google Maps <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div
        className="relative rounded-xl overflow-hidden border border-[#DCE6F5] bg-gradient-to-br from-[#EAF1F6] to-[#E3F5E9]"
        style={{ height }}
      >
        <div
          ref={containerRef}
          className={`absolute inset-0 transition-opacity duration-200 ${
            mapState === "ready" ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        />

        {mapState !== "ready" && (
          <div className="relative z-10 h-full flex flex-col justify-center items-center gap-2 px-4 text-center text-xs text-[#6584AC]">
            <MapPin className="w-5 h-5 text-[#075DD8]" />
            <span className="font-semibold text-[#0D255B]">
              {siteAddress && siteAddress !== "—" ? siteAddress : projectName}
            </span>
            <a
              href={externalMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#075DD8] font-semibold underline text-[11px]"
            >
              เปิดตำแหน่งบน Google Maps <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>

      <small className="block text-[11px] text-[#64748B]" role="status">
        {statusMessage}
      </small>
    </div>
  );
}
