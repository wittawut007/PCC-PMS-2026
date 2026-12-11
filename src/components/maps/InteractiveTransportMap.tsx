"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route as RouteIcon,
  Settings,
  X,
} from "lucide-react";
import {
  defaultFractionForStatus,
  formatPoint,
  googlePointUrl,
  googleRouteUrl,
  positionAlong,
  redactGoogleKey,
  routeForTrip,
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
  type MapProvider,
} from "@/lib/maps/google-maps-client";
import {
  createLeafletMap,
  createLeafletPin,
  fetchOsrmRoadRoute,
} from "@/lib/maps/leaflet-client";
import { updateTripGpsRouteAction } from "@/app/actions/transport";
import { GoogleMapsSetupModal } from "./GoogleMapsSetupModal";

interface InteractiveTransportMapProps {
  tripId: string;
  tripNo: string;
  status: string;
  statusLabel: string;
  statusTone: string;
  origin: string;
  destination: string;
  gpsRoute?: TripGpsRoute | null;
  onRouteSaved?: (route: TripGpsRoute) => void;
}

export function InteractiveTransportMap({
  tripId,
  tripNo,
  status,
  statusLabel,
  statusTone,
  origin,
  destination,
  gpsRoute,
  onRouteSaved,
}: InteractiveTransportMapProps) {
  const router = useRouter();
  const mapCanvasRef = useRef<HTMLDivElement | null>(null);
  const svgRouteRef = useRef<SVGPathElement | null>(null);

  const googleMapObjRef = useRef<any>(null);
  const googleMapsApiRef = useRef<any>(null);
  const googlePolylineRef = useRef<any>(null);
  const leafletRef = useRef<{ L: any; map: any; polyline: any } | null>(null);
  const truckMarkerRef = useRef<{
    setPosition: (p: GeoPoint) => void;
    dispose: () => void;
  } | null>(null);
  const mountedMarkersRef = useRef<Array<{ dispose: () => void }>>([]);

  const basePath = useMemo(() => routeForTrip(gpsRoute), [gpsRoute]);
  const [activePath, setActivePath] = useState<GeoPoint[]>(basePath);
  const [fraction, setFraction] = useState<number>(() =>
    defaultFractionForStatus(status)
  );
  const [running, setRunning] = useState(false);
  const [svgZoom, setSvgZoom] = useState(1);

  const [configVersion, setConfigVersion] = useState(0);
  const [activeProvider, setActiveProvider] = useState<MapProvider | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    "กำลังตรวจสอบการตั้งค่าแผนที่…"
  );
  const [computingRoad, setComputingRoad] = useState(false);

  const [setupOpen, setSetupOpen] = useState(false);
  const [coordModalOpen, setCoordModalOpen] = useState(false);
  const [originLatInput, setOriginLatInput] = useState("");
  const [originLngInput, setOriginLngInput] = useState("");
  const [destLatInput, setDestLatInput] = useState("");
  const [destLngInput, setDestLngInput] = useState("");
  const [coordError, setCoordError] = useState("");
  const [savingCoords, setSavingCoords] = useState(false);

  useEffect(() => {
    setRunning(false);
    setActivePath(basePath);
    setFraction(defaultFractionForStatus(status));
    setSvgZoom(1);
  }, [tripId, basePath, status]);

  useEffect(() => {
    const unsubConfig = subscribeMapsConfig(() =>
      setConfigVersion((v) => v + 1)
    );
    const unsubAuth = subscribeAuthFailure((msg) => {
      setMapReady(false);
      setActiveProvider(null);
      setStatusMessage(msg);
    });
    return () => {
      unsubConfig();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    let disposed = false;

    async function mount() {
      const canvas = mapCanvasRef.current;
      if (!canvas) return;

      setMapReady(false);
      setActiveProvider(null);

      const cfg = await getEffectiveMapsConfig();
      if (disposed) return;

      if (cfg.provider === "osm") {
        setStatusMessage("กำลังเชื่อมต่อ OpenStreetMap…");
        try {
          const { L, map } = await createLeafletMap(canvas, basePath[0], 12);
          if (disposed || !mapCanvasRef.current) {
            map.remove();
            return;
          }

          const startPin = createLeafletPin(L, map, {
            position: basePath[0],
            title: `ต้นทาง: ${origin}`,
            color: "#09a65f",
            glyph: "A",
          });
          const endPin = createLeafletPin(L, map, {
            position: basePath[basePath.length - 1],
            title: `ปลายทาง: ${destination}`,
            color: "#ed4053",
            glyph: "B",
          });
          const truckPin = createLeafletPin(L, map, {
            position: positionAlong(basePath, defaultFractionForStatus(status)),
            title: `รถ GPS จำลอง (${tripNo})`,
            color: "#1675ff",
            glyph: "🚚",
          });

          mountedMarkersRef.current = [startPin, endPin, truckPin];
          truckMarkerRef.current = truckPin;

          const latLngs = basePath.map((p) => [p.lat, p.lng] as [number, number]);
          const polyline = L.polyline(latLngs, {
            color: "#1675ff",
            weight: 5,
            opacity: 0.9,
          }).addTo(map);
          leafletRef.current = { L, map, polyline };

          const bounds = L.latLngBounds(latLngs);
          map.fitBounds(bounds, { padding: [45, 45] });
          requestAnimationFrame(() => {
            if (!disposed) map.invalidateSize();
          });

          setActiveProvider("osm");
          setMapReady(true);
          setStatusMessage(
            gpsRoute?.mode === "custom"
              ? "OpenStreetMap เชื่อมต่อแล้ว · แสดงพิกัดที่บันทึกไว้ (กดคำนวณเส้นทางถนนได้)"
              : "OpenStreetMap เชื่อมต่อแล้ว · GPS จำลองตามพิกัดตัวอย่าง (กดคำนวณเส้นทางถนนได้)"
          );
        } catch (err: unknown) {
          if (disposed) return;
          setMapReady(false);
          setActiveProvider(null);
          setStatusMessage(
            err instanceof Error ? err.message : "โหลด OpenStreetMap ไม่สำเร็จ"
          );
        }
        return;
      }

      if (cfg.isDisabled) {
        setStatusMessage("ปิด Google Maps สำหรับแท็บนี้ · แสดงแผนภาพเส้นทางสำรอง");
        return;
      }
      if (!cfg.key) {
        setStatusMessage(
          "ยังไม่ได้เชื่อม Google Maps · เพิ่ม API Key เพื่อแสดงแผนที่จริงในหน้านี้"
        );
        return;
      }

      setStatusMessage("กำลังเชื่อมต่อ Google Maps…");

      try {
        const maps = await loadGoogleMaps(cfg.key);
        if (disposed || !mapCanvasRef.current) return;

        canvas.innerHTML = "";
        googleMapsApiRef.current = maps;

        const map = new maps.Map(canvas, {
          center: basePath[0],
          zoom: 12,
          mapId: cfg.mapId || "DEMO_MAP_ID",
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: "cooperative",
        });
        googleMapObjRef.current = map;

        const startMarker = await createPinMarker(maps, map, {
          position: basePath[0],
          title: `ต้นทาง: ${origin}`,
          color: "#09a65f",
          glyph: "A",
        });
        const endMarker = await createPinMarker(maps, map, {
          position: basePath[basePath.length - 1],
          title: `ปลายทาง: ${destination}`,
          color: "#ed4053",
          glyph: "B",
        });
        const truckMarker = await createPinMarker(maps, map, {
          position: positionAlong(basePath, defaultFractionForStatus(status)),
          title: `รถ GPS จำลอง (${tripNo})`,
          color: "#1675ff",
          glyph: "🚚",
        });

        if (disposed) {
          startMarker.dispose();
          endMarker.dispose();
          truckMarker.dispose();
          return;
        }

        mountedMarkersRef.current = [startMarker, endMarker, truckMarker];
        truckMarkerRef.current = truckMarker;

        const line = new maps.Polyline({
          map,
          path: basePath,
          strokeColor: "#1675ff",
          strokeWeight: 5,
          strokeOpacity: 0.9,
        });
        googlePolylineRef.current = line;

        const bounds = new maps.LatLngBounds();
        basePath.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, 45);

        setActiveProvider("google");
        setMapReady(true);
        setStatusMessage(
          gpsRoute?.mode === "custom"
            ? "Google Maps เชื่อมต่อแล้ว · แสดงพิกัดที่บันทึกไว้ (กดคำนวณเส้นทางถนนได้)"
            : "Google Maps เชื่อมต่อแล้ว · GPS จำลองตามพิกัดตัวอย่าง (กดคำนวณเส้นทางถนนได้)"
        );
      } catch (err: unknown) {
        if (disposed) return;
        const msg =
          err instanceof Error ? err.message : "โหลด Google Maps ไม่สำเร็จ";
        setMapReady(false);
        setActiveProvider(null);
        setStatusMessage(redactGoogleKey(msg));
      }
    }

    mount();

    return () => {
      disposed = true;
      mountedMarkersRef.current.forEach((m) => m.dispose());
      mountedMarkersRef.current = [];
      truckMarkerRef.current = null;
      if (leafletRef.current) {
        leafletRef.current.map.remove();
        leafletRef.current = null;
      }
      if (googlePolylineRef.current) {
        googlePolylineRef.current.setMap(null);
        googlePolylineRef.current = null;
      }
      if (googleMapObjRef.current && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(googleMapObjRef.current);
      }
      googleMapObjRef.current = null;
    };
  }, [tripId, tripNo, origin, destination, basePath, gpsRoute?.mode, status, configVersion]);

  const currentPosition = useMemo(
    () => positionAlong(activePath, fraction),
    [activePath, fraction]
  );

  useEffect(() => {
    if (truckMarkerRef.current) {
      truckMarkerRef.current.setPosition(currentPosition);
    }
  }, [currentPosition]);

  useEffect(() => {
    if (leafletRef.current) {
      const { L, map, polyline } = leafletRef.current;
      const latLngs = activePath.map((p) => [p.lat, p.lng] as [number, number]);
      polyline.setLatLngs(latLngs);
      map.fitBounds(L.latLngBounds(latLngs), { padding: [45, 45] });
      return;
    }

    if (
      googlePolylineRef.current &&
      googleMapObjRef.current &&
      googleMapsApiRef.current
    ) {
      googlePolylineRef.current.setPath(activePath);
      const bounds = new googleMapsApiRef.current.LatLngBounds();
      activePath.forEach((p) => bounds.extend(p));
      googleMapObjRef.current.fitBounds(bounds, 45);
    }
  }, [activePath]);

  useEffect(() => {
    if (!running) return;
    let lastTick = performance.now();
    const timer = window.setInterval(() => {
      if (document.hidden) {
        lastTick = performance.now();
        return;
      }
      const now = performance.now();
      const delta = (now - lastTick) / 60000;
      lastTick = now;
      setFraction((prev) => {
        const next = Math.min(1, prev + delta);
        if (next >= 1) {
          setRunning(false);
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);

  const svgTruckPos = useMemo(() => {
    const pathEl = svgRouteRef.current;
    if (pathEl && typeof pathEl.getTotalLength === "function") {
      try {
        const pt = pathEl.getPointAtLength(pathEl.getTotalLength() * fraction);
        return { x: pt.x, y: pt.y };
      } catch {
        // Fallback linear coordinate below
      }
    }
    return {
      x: 140 + (790 - 140) * fraction,
      y: 157 + (110 - 157) * fraction,
    };
  }, [fraction]);

  const handleComputeRoadRoute = async () => {
    if (!mapReady) return;
    setComputingRoad(true);
    setRunning(false);
    setStatusMessage("กำลังคำนวณเส้นทางถนน…");

    try {
      if (activeProvider === "osm") {
        const roadPoints = await fetchOsrmRoadRoute(
          basePath[0],
          basePath[basePath.length - 1]
        );
        setActivePath(roadPoints);
        setFraction(0);
        setStatusMessage(
          "OpenStreetMap เชื่อมต่อแล้ว · จำลองตามเส้นทางถนนจริง (OSRM)"
        );
        return;
      }

      const maps = googleMapsApiRef.current;
      if (!maps) {
        throw new Error("แผนที่ยังไม่พร้อมคำนวณเส้นทาง");
      }
      const routesLib = await maps.importLibrary("routes");
      const RouteClass = routesLib?.Route;
      if (!RouteClass?.computeRoutes) {
        throw new Error("Routes API ไม่พร้อมใช้งานในคีย์นี้");
      }
      const { routes } = await RouteClass.computeRoutes({
        origin: basePath[0],
        destination: basePath[basePath.length - 1],
        travelMode: "DRIVING",
        fields: ["path"],
      });
      const roadPath = routes?.[0]?.path;
      if (
        !Array.isArray(roadPath) ||
        roadPath.length < 2 ||
        !roadPath.every((pt: any) =>
          validPoint({ lat: Number(pt.lat), lng: Number(pt.lng) })
        )
      ) {
        throw new Error("ไม่พบเส้นทางถนนระหว่างพิกัดที่ระบุ");
      }
      setActivePath(
        roadPath.map((pt: any) => ({ lat: Number(pt.lat), lng: Number(pt.lng) }))
      );
      setFraction(0);
      setStatusMessage("Google Maps เชื่อมต่อแล้ว · จำลองตามเส้นทางถนนจาก Google");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn("Compute Road Route:", redactGoogleKey(msg));
      setStatusMessage(
        activeProvider === "osm"
          ? "คำนวณเส้นทางถนน (OSRM) ไม่สำเร็จ · ยังใช้เส้นพิกัดเดิม"
          : "คำนวณเส้นทางถนนไม่ได้ กรุณาตรวจว่าเปิด Routes API แล้ว · ยังใช้เส้นพิกัดเดิม"
      );
    } finally {
      setComputingRoad(false);
    }
  };

  const openCoordModal = () => {
    setOriginLatInput(String(basePath[0].lat));
    setOriginLngInput(String(basePath[0].lng));
    setDestLatInput(String(basePath[basePath.length - 1].lat));
    setDestLngInput(String(basePath[basePath.length - 1].lng));
    setCoordError("");
    setCoordModalOpen(true);
  };

  const handleSaveCoords = async (e: React.FormEvent) => {
    e.preventDefault();
    const oLat = Number(originLatInput);
    const oLng = Number(originLngInput);
    const dLat = Number(destLatInput);
    const dLng = Number(destLngInput);

    if (
      !validPoint({ lat: oLat, lng: oLng }) ||
      !validPoint({ lat: dLat, lng: dLng })
    ) {
      setCoordError(
        "กรุณาระบุค่าละติจูด (-90..90) และลองจิจูด (-180..180) ให้ถูกต้อง"
      );
      return;
    }

    setSavingCoords(true);
    setCoordError("");
    const res = await updateTripGpsRouteAction({
      tripId,
      originLat: oLat,
      originLng: oLng,
      destinationLat: dLat,
      destinationLng: dLng,
    });
    setSavingCoords(false);

    if (!res.success || !res.gpsRoute) {
      setCoordError(res.error || "ไม่สามารถบันทึกพิกัดได้");
      return;
    }

    setActivePath(res.gpsRoute.path);
    setFraction(defaultFractionForStatus(status));
    setCoordModalOpen(false);
    onRouteSaved?.(res.gpsRoute);
    router.refresh();
  };

  return (
    <div className="space-y-3">
      {/* Map Viewport (OpenStreetMap/Google Maps Canvas + SVG Fallback) */}
      <div className="td-map">
        <div
          ref={mapCanvasRef}
          className={`td-google-map transition-opacity duration-200 ${
            mapReady ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        />

        {!mapReady && (
          <>
            <div
              className="td-map-scene"
              style={{ transform: `scale(${svgZoom})` }}
            >
              <svg
                className="td-map-art"
                viewBox="0 0 900 320"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
              >
                <rect x="-400" y="-350" width="1700" height="1400" fill="#edf2f2" />
                <path
                  d="M400 -30C530 55 325 110 430 180S540 250 490 350"
                  fill="none"
                  stroke="#bddff3"
                  strokeWidth="23"
                />
                <path
                  d="M-30 85 155 105 285 60 490 70 650 10 880 25"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="13"
                />
                <path
                  d="M-30 260 155 215 310 254 500 270 675 235 900 255"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="13"
                />
                <path
                  d="M-20 170 200 160 380 187 565 186 790 110 940 130"
                  fill="none"
                  stroke="#ffdc91"
                  strokeWidth="6"
                />
                <path
                  ref={svgRouteRef}
                  d="M140 157C225 145 268 175 340 186S455 191 550 186 665 135 710 143 755 163 790 110"
                  fill="none"
                  stroke="#1675ff"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <g transform="translate(140 157)">
                  <circle cy="-16" r="14" fill="#09a65f" />
                  <circle cy="-16" r="5" fill="white" />
                </g>
                <g transform="translate(790 110)">
                  <circle cy="-16" r="14" fill="#ed4053" />
                  <circle cy="-16" r="5" fill="white" />
                </g>
                <g transform={`translate(${svgTruckPos.x} ${svgTruckPos.y})`}>
                  <circle r="18" fill="white" stroke="#1675ff" strokeWidth="2" />
                  <circle r="5" fill="#1675ff" />
                </g>
              </svg>
            </div>

            <span className="td-map-origin">{origin || "คลังสินค้า PCC"}</span>
            <span className="td-map-destination">{destination || "หน้างานโครงการ"}</span>
            <div className="td-map-caption">
              <b>{tripNo}</b>
              <span className={`td-status ${statusTone}`}>{statusLabel}</span>
              <small>ตำแหน่ง GPS จำลอง</small>
            </div>

            <div className="td-map-controls">
              <button
                type="button"
                aria-label="ขยายแผนภาพ"
                onClick={() => setSvgZoom((z) => Math.min(2, z + 0.25))}
              >
                +
              </button>
              <button
                type="button"
                aria-label="ย่อแผนภาพ"
                onClick={() => setSvgZoom((z) => Math.max(1, z - 0.25))}
              >
                −
              </button>
              <button
                type="button"
                aria-label="รีเซ็ตมุมมอง"
                onClick={() => setSvgZoom(1)}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}

        {!(mapReady && activeProvider === "osm") && (
          <span className="td-map-note">
            {mapReady
              ? "Google Maps · GPS รถจำลอง"
              : "แผนภาพเส้นทางระบบ · พิกัด GPS จำลอง"}
          </span>
        )}
      </div>

      {/* GPS Simulation & Route Control Box */}
      <div className="td-gps-tools">
        <div className="td-gps-heading">
          <b className="inline-flex items-center gap-1.5 text-xs text-[#0D255B]">
            <Navigation className="w-3.5 h-3.5 text-[#1675FF]" />
            GPS จำลองเส้นทาง
          </b>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openCoordModal}
              className="text-[11px] font-semibold text-[#075DD8] hover:underline inline-flex items-center gap-1"
            >
              <MapPin className="w-3 h-3" /> กำหนดพิกัด
            </button>
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="text-[11px] font-semibold text-[#596780] hover:text-[#0D255B] hover:underline inline-flex items-center gap-1"
            >
              <Settings className="w-3 h-3" /> ตั้งค่าแผนที่
            </button>
          </div>
        </div>

        <div className="td-gps-status" role="status">
          {statusMessage}
        </div>

        <div className="td-gps-points">
          <span>
            ต้นทาง{" "}
            <a
              href={googlePointUrl(activePath[0])}
              target="_blank"
              rel="noopener noreferrer"
            >
              {formatPoint(activePath[0])}
            </a>
          </span>
          <span>
            ปลายทาง{" "}
            <a
              href={googlePointUrl(activePath[activePath.length - 1])}
              target="_blank"
              rel="noopener noreferrer"
            >
              {formatPoint(activePath[activePath.length - 1])}
            </a>
          </span>
        </div>

        <div className="td-gps-location">
          <div>
            <small>ตำแหน่งรถจำลอง</small>
            <b>{formatPoint(currentPosition)}</b>
          </div>
          <span>{Math.round(fraction * 100)}%</span>
        </div>

        <label className="td-gps-slider">
          <span className="text-[11px] text-[#596780]">ระยะทางจำลอง</span>
          <input
            aria-label="ตำแหน่งรถบนเส้นทางจำลอง"
            type="range"
            min={0}
            max={1000}
            value={Math.round(fraction * 1000)}
            onChange={(e) => {
              setRunning(false);
              setFraction(Number(e.target.value) / 1000);
            }}
          />
        </label>

        <div className="td-gps-actions">
          <button
            type="button"
            onClick={() => {
              if (running) {
                setRunning(false);
                return;
              }
              if (fraction >= 1) setFraction(0);
              setRunning(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] transition"
          >
            {running ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {running ? "หยุดจำลอง" : "เริ่มจำลอง"}
          </button>

          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setFraction(0);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4DFEE] bg-white text-[#0D255B] text-xs font-semibold hover:bg-[#F5F8FD] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            เริ่มใหม่
          </button>

          {mapReady && (
            <button
              type="button"
              disabled={computingRoad}
              onClick={handleComputeRoadRoute}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4DFEE] bg-white text-[#0D255B] text-xs font-semibold hover:bg-[#F5F8FD] disabled:opacity-50 transition"
            >
              <RouteIcon className="w-3.5 h-3.5 text-[#075DD8]" />
              {computingRoad ? "กำลังคำนวณ…" : "คำนวณเส้นทางถนน"}
            </button>
          )}

          <a
            href={googlePointUrl(currentPosition)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4DFEE] bg-white text-[#0D255B] text-xs font-semibold hover:bg-[#F5F8FD] transition"
          >
            ดูตำแหน่งบน Google Maps <ExternalLink className="w-3 h-3" />
          </a>

          <a
            href={googleRouteUrl(activePath)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#075DD8] hover:underline px-1.5"
          >
            ดูเส้นทางถนน ↗
          </a>
        </div>

        <small className="block text-[10px] text-[#64748B]">
          {gpsRoute?.mode === "custom"
            ? "พิกัดที่บันทึกในระบบ"
            : "พิกัดตัวอย่างบริเวณบางปะอิน"}{" "}
          · การเล่น GPS จำลองไม่เปลี่ยนสถานะรถหรือผลตรวจรับ
        </small>
      </div>

      {/* Modal: Setup Map Provider / API Key */}
      <GoogleMapsSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        onConfigUpdated={() => setConfigVersion((v) => v + 1)}
      />

      {/* Modal: Edit Origin/Destination Coordinates */}
      {coordModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trip-coord-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#E4EAF4] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  id="trip-coord-modal-title"
                  className="text-base font-bold text-[#0D255B]"
                >
                  กำหนดพิกัดเส้นทาง {tripNo}
                </h3>
                <p className="text-xs text-[#64799B]">
                  ระบุพิกัดละติจูด/ลองจิจูดต้นทางและปลายทางเพื่อแสดงบนแผนที่
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoordModalOpen(false)}
                className="p-1 rounded-lg text-[#64799B] hover:bg-[#F3F6FB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCoords} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0D255B] mb-1">
                    ละติจูดต้นทาง *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={originLatInput}
                    onChange={(e) => setOriginLatInput(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0D255B] mb-1">
                    ลองจิจูดต้นทาง *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={originLngInput}
                    onChange={(e) => setOriginLngInput(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0D255B] mb-1">
                    ละติจูดปลายทาง *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={destLatInput}
                    onChange={(e) => setDestLatInput(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0D255B] mb-1">
                    ลองจิจูดปลายทาง *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={destLngInput}
                    onChange={(e) => setDestLngInput(e.target.value)}
                    className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#596780] bg-[#F8FAFD] border border-[#E4EAF4] rounded-lg p-2.5">
                พิกัดที่บันทึกจะจัดเก็บในฐานข้อมูลโครงการ และไม่กระทบสถานะเที่ยวขนส่งหรือผลตรวจรับ
              </p>

              {coordError && (
                <div
                  role="alert"
                  className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700"
                >
                  {coordError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCoordModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#D4DFEE] text-xs font-semibold text-[#596780] hover:bg-[#F5F8FD]"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingCoords}
                  className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] disabled:opacity-50"
                >
                  {savingCoords ? "กำลังบันทึก…" : "บันทึกพิกัดเส้นทาง"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
