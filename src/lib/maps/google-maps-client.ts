"use client";

import type { GeoPoint } from "./route-utils";

export type MapProvider = "osm" | "google";

export const MAPS_STORAGE_KEYS = {
  provider: "pcc-map-provider",
  key: "pcc-google-maps-key",
  mapId: "pcc-google-map-id",
  disabled: "pcc-google-maps-disabled",
} as const;

const CONFIG_EVENT = "pcc-maps-config-changed";

export interface SystemMapsConfig {
  provider: MapProvider;
  browserKey: string;
  mapId: string;
}

export interface EffectiveMapsConfig {
  provider: MapProvider;
  systemProvider: MapProvider;
  key: string;
  mapId: string;
  hasSystemKey: boolean;
  isDisabled: boolean;
  source: "session" | "system" | "disabled" | "none";
}

let systemConfigPromise: Promise<SystemMapsConfig> | null = null;
let googleMapsLoader: Promise<any> | null = null;
let loadedKey = "";
let lastAuthFailure: string | null = null;

const authFailureListeners = new Set<(message: string) => void>();

declare global {
  interface Window {
    google?: any;
    pccGoogleMapsReady?: () => void;
    gm_authFailure?: () => void;
  }
}

export async function fetchSystemMapsConfig(): Promise<SystemMapsConfig> {
  if (!systemConfigPromise) {
    systemConfigPromise = fetch("/api/maps-config", {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          return { provider: "osm" as MapProvider, browserKey: "", mapId: "DEMO_MAP_ID" };
        }
        const data = (await res.json()) as {
          provider?: unknown;
          browserKey?: unknown;
          mapId?: unknown;
        };
        return {
          provider: (data.provider === "google" ? "google" : "osm") as MapProvider,
          browserKey:
            typeof data.browserKey === "string" ? data.browserKey.trim() : "",
          mapId:
            typeof data.mapId === "string" && data.mapId.trim()
              ? data.mapId.trim()
              : "DEMO_MAP_ID",
        };
      })
      .catch(() => ({
        provider: "osm" as MapProvider,
        browserKey: "",
        mapId: "DEMO_MAP_ID",
      }));
  }
  return systemConfigPromise;
}

export function getSessionMapsOverrides(): {
  provider: MapProvider | null;
  key: string;
  mapId: string;
  disabled: boolean;
} {
  if (typeof window === "undefined") {
    return { provider: null, key: "", mapId: "", disabled: false };
  }
  try {
    const rawProvider = sessionStorage.getItem(MAPS_STORAGE_KEYS.provider);
    const provider: MapProvider | null =
      rawProvider === "google" || rawProvider === "osm" ? rawProvider : null;
    return {
      provider,
      key: (sessionStorage.getItem(MAPS_STORAGE_KEYS.key) || "").trim(),
      mapId: (sessionStorage.getItem(MAPS_STORAGE_KEYS.mapId) || "").trim(),
      disabled: sessionStorage.getItem(MAPS_STORAGE_KEYS.disabled) === "yes",
    };
  } catch {
    return { provider: null, key: "", mapId: "", disabled: false };
  }
}

export async function getEffectiveMapsConfig(): Promise<EffectiveMapsConfig> {
  const sys = await fetchSystemMapsConfig();
  const overrides = getSessionMapsOverrides();
  const hasSystemKey = Boolean(sys.browserKey);
  const provider: MapProvider = overrides.provider ?? sys.provider;

  if (provider === "osm") {
    return {
      provider: "osm",
      systemProvider: sys.provider,
      key: overrides.key || sys.browserKey,
      mapId: overrides.mapId || sys.mapId || "DEMO_MAP_ID",
      hasSystemKey,
      isDisabled: false,
      source: overrides.provider ? "session" : "system",
    };
  }

  if (overrides.disabled) {
    return {
      provider: "google",
      systemProvider: sys.provider,
      key: "",
      mapId: overrides.mapId || sys.mapId || "DEMO_MAP_ID",
      hasSystemKey,
      isDisabled: true,
      source: "disabled",
    };
  }

  if (overrides.key) {
    return {
      provider: "google",
      systemProvider: sys.provider,
      key: overrides.key,
      mapId: overrides.mapId || sys.mapId || "DEMO_MAP_ID",
      hasSystemKey,
      isDisabled: false,
      source: "session",
    };
  }

  if (sys.browserKey) {
    return {
      provider: "google",
      systemProvider: sys.provider,
      key: sys.browserKey,
      mapId: overrides.mapId || sys.mapId || "DEMO_MAP_ID",
      hasSystemKey,
      isDisabled: false,
      source: "system",
    };
  }

  return {
    provider: "google",
    systemProvider: sys.provider,
    key: "",
    mapId: overrides.mapId || sys.mapId || "DEMO_MAP_ID",
    hasSystemKey: false,
    isDisabled: false,
    source: "none",
  };
}

function notifyConfigChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONFIG_EVENT));
}

export function setSessionMapProvider(provider: MapProvider) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(MAPS_STORAGE_KEYS.provider, provider);
  if (provider === "google") {
    sessionStorage.removeItem(MAPS_STORAGE_KEYS.disabled);
  }
  notifyConfigChanged();
}

export function saveSessionMapsConfig(key: string, mapId: string) {
  if (typeof window === "undefined") return;
  const trimmedKey = key.trim();
  const trimmedMapId = mapId.trim() || "DEMO_MAP_ID";
  sessionStorage.setItem(MAPS_STORAGE_KEYS.provider, "google");
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.disabled);
  sessionStorage.setItem(MAPS_STORAGE_KEYS.key, trimmedKey);
  sessionStorage.setItem(MAPS_STORAGE_KEYS.mapId, trimmedMapId);

  if (loadedKey && loadedKey !== trimmedKey) {
    window.location.reload();
    return;
  }
  lastAuthFailure = null;
  notifyConfigChanged();
}

export function resetMapsToSystem() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.provider);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.disabled);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.key);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.mapId);
  lastAuthFailure = null;
  notifyConfigChanged();
}

export function useSystemMapsConfig() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.disabled);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.key);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.mapId);

  if (loadedKey) {
    fetchSystemMapsConfig().then((sys) => {
      if (loadedKey && loadedKey !== sys.browserKey) {
        window.location.reload();
      } else {
        lastAuthFailure = null;
        notifyConfigChanged();
      }
    });
    return;
  }
  lastAuthFailure = null;
  notifyConfigChanged();
}

export function disableMapsForSession() {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(MAPS_STORAGE_KEYS.provider, "google");
  sessionStorage.setItem(MAPS_STORAGE_KEYS.disabled, "yes");
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.key);
  sessionStorage.removeItem(MAPS_STORAGE_KEYS.mapId);
  notifyConfigChanged();
}

export function subscribeMapsConfig(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CONFIG_EVENT, callback);
  return () => window.removeEventListener(CONFIG_EVENT, callback);
}

export function getLastMapsAuthFailure(): string | null {
  return lastAuthFailure;
}

export function subscribeAuthFailure(
  callback: (message: string) => void
): () => void {
  authFailureListeners.add(callback);
  return () => {
    authFailureListeners.delete(callback);
  };
}

export async function loadGoogleMaps(key: string): Promise<any> {
  if (typeof window === "undefined") {
    throw new Error("Google Maps โหลดได้เฉพาะในเบราว์เซอร์");
  }
  const cleanKey = key.trim();
  if (!cleanKey) {
    throw new Error("ยังไม่ได้ตั้งค่า Google Maps API Key");
  }
  if (lastAuthFailure && loadedKey === cleanKey) {
    throw new Error(lastAuthFailure);
  }
  if (window.google?.maps && loadedKey === cleanKey) {
    return window.google.maps;
  }
  if (googleMapsLoader && loadedKey === cleanKey) {
    return googleMapsLoader;
  }

  loadedKey = cleanKey;
  lastAuthFailure = null;

  googleMapsLoader = new Promise((resolve, reject) => {
    const authMessage =
      "Google Maps ไม่อนุญาตคีย์นี้ กรุณาตรวจ Maps JavaScript API / Billing / HTTP referrer (เช่น http://localhost:3002/*)";

    const timer = window.setTimeout(() => {
      googleMapsLoader = null;
      reject(new Error("โหลด Google Maps ไม่สำเร็จ กรุณาตรวจเครือข่ายและคีย์"));
    }, 15000);

    window.pccGoogleMapsReady = () => {
      window.clearTimeout(timer);
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        googleMapsLoader = null;
        reject(new Error("โหลด Google Maps SDK ไม่สมบูรณ์"));
      }
    };

    window.gm_authFailure = () => {
      window.clearTimeout(timer);
      lastAuthFailure = authMessage;
      for (const listener of authFailureListeners) {
        try {
          listener(authMessage);
        } catch {
          // Ignore listener failure
        }
      }
      reject(new Error(authMessage));
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-pcc-google-maps="1"]'
    );
    if (existing) {
      if (window.google?.maps) {
        window.clearTimeout(timer);
        resolve(window.google.maps);
        return;
      }
    }

    const script = document.createElement("script");
    script.dataset.pccGoogleMaps = "1";
    script.src =
      "https://maps.googleapis.com/maps/api/js?" +
      new URLSearchParams({
        key: cleanKey,
        loading: "async",
        callback: "pccGoogleMapsReady",
        v: "quarterly",
        libraries: "maps,marker",
        language: "th",
        region: "TH",
        auth_referrer_policy: "origin",
      }).toString();
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.onerror = () => {
      window.clearTimeout(timer);
      googleMapsLoader = null;
      reject(new Error("โหลด Google Maps ไม่สำเร็จ กรุณาตรวจเครือข่าย"));
    };
    document.head.appendChild(script);
  });

  return googleMapsLoader;
}

export async function createPinMarker(
  maps: any,
  map: any,
  opts: {
    position: GeoPoint;
    title: string;
    color: string;
    glyph: string;
  }
): Promise<{
  setPosition: (p: GeoPoint) => void;
  dispose: () => void;
}> {
  try {
    const markerLib = await maps.importLibrary("marker");
    const AdvancedMarkerElement = markerLib?.AdvancedMarkerElement;
    if (AdvancedMarkerElement) {
      const content = document.createElement("div");
      content.style.width = "28px";
      content.style.height = "28px";
      content.style.borderRadius = "999px";
      content.style.display = "grid";
      content.style.placeItems = "center";
      content.style.background = opts.color;
      content.style.color = "#ffffff";
      content.style.fontWeight = "700";
      content.style.fontSize = "12px";
      content.style.border = "2px solid #ffffff";
      content.style.boxShadow = "0 3px 10px rgba(15, 23, 42, 0.28)";
      content.style.userSelect = "none";
      content.textContent = opts.glyph;

      const advMarker = new AdvancedMarkerElement({
        map,
        position: opts.position,
        title: opts.title,
        content,
      });

      return {
        setPosition(p: GeoPoint) {
          advMarker.position = p;
        },
        dispose() {
          advMarker.map = null;
        },
      };
    }
  } catch {
    // Fall back to classic Marker when AdvancedMarker is unavailable
  }

  const classicMarker = new maps.Marker({
    map,
    position: opts.position,
    title: opts.title,
    label: {
      text: opts.glyph,
      color: "#ffffff",
      fontWeight: "700",
      fontSize: "12px",
    },
  });

  return {
    setPosition(p: GeoPoint) {
      classicMarker.setPosition(p);
    },
    dispose() {
      classicMarker.setMap(null);
    },
  };
}
