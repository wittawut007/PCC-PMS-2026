import assert from "node:assert/strict";
import {
  DEFAULT_DEMO_ROUTE,
  validPoint,
  parseTripGpsRoute,
  parseSiteCoords,
  routeForTrip,
  distanceMeters,
  positionAlong,
  googlePointUrl,
  googleRouteUrl,
  googlePlaceSearchUrl,
  defaultFractionForStatus,
  redactGoogleKey,
} from "../src/lib/maps/route-utils";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test("validPoint validates finite lat/lng bounds", () => {
  assert.equal(validPoint({ lat: 14.239, lng: 100.605 }), true);
  assert.equal(validPoint({ lat: -90, lng: 180 }), true);
  assert.equal(validPoint({ lat: 91, lng: 100 }), false);
  assert.equal(validPoint({ lat: 14, lng: -181 }), false);
  assert.equal(validPoint({ lat: Number.NaN, lng: 100 }), false);
  assert.equal(validPoint(null), false);
});

test("parseTripGpsRoute and routeForTrip handle valid and invalid routes", () => {
  const saved = {
    mode: "custom",
    path: [
      { lat: 14.0, lng: 100.0 },
      { lat: 14.2, lng: 100.3 },
    ],
  };
  const parsed = parseTripGpsRoute(saved);
  assert.ok(parsed);
  assert.equal(parsed.mode, "custom");
  assert.deepEqual(routeForTrip(saved), saved.path);

  assert.equal(parseTripGpsRoute({ path: [{ lat: 999, lng: 100 }] }), null);
  assert.deepEqual(routeForTrip(null), DEFAULT_DEMO_ROUTE);
});

test("parseSiteCoords parses nested siteCoords or flat siteLat/siteLng", () => {
  assert.deepEqual(
    parseSiteCoords({ siteCoords: { lat: 13.7563, lng: 100.5018 } }),
    { lat: 13.7563, lng: 100.5018 }
  );
  assert.deepEqual(
    parseSiteCoords({ siteLat: "14.204", siteLng: "100.615" }),
    { lat: 14.204, lng: 100.615 }
  );
  assert.equal(parseSiteCoords({ siteLat: "abc", siteLng: "100" }), null);
  assert.equal(parseSiteCoords(null), null);
});

test("distanceMeters and positionAlong compute endpoints and midpoints cleanly", () => {
  const dist = distanceMeters(DEFAULT_DEMO_ROUTE[0], DEFAULT_DEMO_ROUTE[2]);
  assert.ok(dist > 3000 && dist < 6000);

  const start = positionAlong(DEFAULT_DEMO_ROUTE, 0);
  const mid = positionAlong(DEFAULT_DEMO_ROUTE, 0.5);
  const end = positionAlong(DEFAULT_DEMO_ROUTE, 1);

  assert.deepEqual(start, DEFAULT_DEMO_ROUTE[0]);
  assert.deepEqual(end, DEFAULT_DEMO_ROUTE[2]);
  assert.ok(mid.lat < start.lat && mid.lat > end.lat);
});

test("Google Maps external URLs and status fractions", () => {
  const ptUrl = new URL(googlePointUrl({ lat: 14.123456, lng: 100.654321 }));
  assert.equal(ptUrl.hostname, "www.google.com");
  assert.equal(ptUrl.searchParams.get("query"), "14.123456, 100.654321");

  const rtUrl = new URL(googleRouteUrl(DEFAULT_DEMO_ROUTE));
  assert.equal(rtUrl.searchParams.get("travelmode"), "driving");
  assert.ok(rtUrl.searchParams.has("origin"));
  assert.ok(rtUrl.searchParams.has("destination"));

  const searchUrl = new URL(googlePlaceSearchUrl("นิคมอุตสาหกรรมบางปะอิน"));
  assert.ok(searchUrl.searchParams.get("query")?.includes("บางปะอิน"));

  assert.equal(defaultFractionForStatus("SCHEDULED"), 0);
  assert.equal(defaultFractionForStatus("IN_TRANSIT"), 0.5);
  assert.equal(defaultFractionForStatus("ARRIVED"), 1);
  assert.equal(defaultFractionForStatus("COMPLETED"), 1);
});

test("redactGoogleKey strips AIza keys and query key params", () => {
  const sample =
    "Failed loading https://maps.googleapis.com/maps/api/js?key=AIzaSyTestSecretKey12345&v=quarterly";
  const redacted = redactGoogleKey(sample);
  assert.equal(redacted.includes("AIzaSy"), false);
  assert.equal(redacted.includes("[redacted]"), true);
});

console.log(`\nAll ${passed} Google Maps helper tests passed!`);
