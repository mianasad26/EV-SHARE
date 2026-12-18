"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import mapboxgl from "mapbox-gl";
import { AlertTriangle, MapPin, Navigation } from "lucide-react";
import type { Feature, FeatureCollection, LineString, Polygon } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import { cityCoordinates, zoneCoordinates } from "@/lib/locations";
import { Charger } from "@/lib/api";
import { Coordinates, drivingDistanceKm } from "@/lib/geo";
import { useTheme } from "@/lib/theme";

export type MapRouteStop = {
  charger: Charger;
};

export type MapPlannedRoute = {
  start: Coordinates;
  destination: Coordinates;
  startLabel: string;
  destinationLabel: string;
  stops: MapRouteStop[];
  corridor?: Coordinates[];
  roadGeometry?: [number, number][];
};

const PAKISTAN_CENTER: [number, number] = [69.3451, 30.3753];
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const missingTokenMessage = "Add NEXT_PUBLIC_MAPBOX_TOKEN to the root .env or frontend/.env.local to enable the interactive map.";
const unsupportedBrowserMessage = "This browser does not support the WebGL features required by Mapbox.";

function isValidPakistanCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 23 && lat <= 37.5 && lng >= 60 && lng <= 78;
}

function refreshAfterMapIdle(map: mapboxgl.Map, refresh: () => void) {
  const onIdle = () => {
    if (!map.isStyleLoaded()) return;
    map.off("idle", onIdle);
    refresh();
  };
  map.on("idle", onIdle);
  return () => {
    map.off("idle", onIdle);
  };
}

function privacyCircle(charger: Charger, center: [number, number]): Feature<Polygon> {
  const coordinates: [number, number][] = [];
  const radius = 450;
  const earthRadius = 6_371_000;
  const latitude = (center[1] * Math.PI) / 180;
  const longitude = (center[0] * Math.PI) / 180;
  const angularDistance = radius / earthRadius;

  for (let bearing = 0; bearing <= 360; bearing += 8) {
    const direction = (bearing * Math.PI) / 180;
    const nextLatitude = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance) +
        Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(direction)
    );
    const nextLongitude =
      longitude +
      Math.atan2(
        Math.sin(direction) * Math.sin(angularDistance) * Math.cos(latitude),
        Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude)
      );
    coordinates.push([(nextLongitude * 180) / Math.PI, (nextLatitude * 180) / Math.PI]);
  }
  return {
    type: "Feature",
    properties: { chargerId: charger.id },
    geometry: { type: "Polygon", coordinates: [coordinates] }
  };
}

function rangeCircle(center: Coordinates, radiusKm: number): Feature<Polygon> {
  const coordinates: [number, number][] = [];
  const earthRadius = 6371;
  const latitude = (center[0] * Math.PI) / 180;
  const longitude = (center[1] * Math.PI) / 180;
  const angularDistance = radiusKm / earthRadius;

  for (let bearing = 0; bearing <= 360; bearing += 5) {
    const direction = (bearing * Math.PI) / 180;
    const nextLatitude = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance) +
        Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(direction)
    );
    const nextLongitude =
      longitude +
      Math.atan2(
        Math.sin(direction) * Math.sin(angularDistance) * Math.cos(latitude),
        Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude)
      );
    coordinates.push([(nextLongitude * 180) / Math.PI, (nextLatitude * 180) / Math.PI]);
  }
  return {
    type: "Feature",
    properties: {},
    geometry: { type: "Polygon", coordinates: [coordinates] }
  };
}

function spreadNearbyChargers(chargers: Charger[]): Map<number, [number, number]> {
  const groups: Charger[][] = [];
  chargers.forEach((charger) => {
    if (!isValidPakistanCoordinate(charger.latitude, charger.longitude)) return;
    const group = groups.find(
      ([first]) =>
        Math.abs(first.latitude - charger.latitude) <= 0.0005 &&
        Math.abs(first.longitude - charger.longitude) <= 0.0005
    );
    if (group) group.push(charger);
    else groups.push([charger]);
  });

  const coordinates = new Map<number, [number, number]>();
  groups.forEach((group) => {
    const centerLatitude = group.reduce((sum, charger) => sum + charger.latitude, 0) / group.length;
    const centerLongitude = group.reduce((sum, charger) => sum + charger.longitude, 0) / group.length;
    group.forEach((charger, index) => {
      if (charger.listingType === "public") {
        coordinates.set(charger.id, [charger.longitude, charger.latitude]);
        return;
      }

      const angle = (Math.abs(charger.id) + index) * Math.PI * (3 - Math.sqrt(5));
      const radiusMeters = group.length === 1 ? 250 : Math.min(360, 180 + index * 24);
      const eastMeters = Math.cos(angle) * radiusMeters;
      const northMeters = Math.sin(angle) * radiusMeters;
      const longitudeScale = 111_320 * Math.cos((centerLatitude * Math.PI) / 180);
      coordinates.set(charger.id, [
        centerLongitude + eastMeters / longitudeScale,
        centerLatitude + northMeters / 111_320
      ]);
    });
  });
  return coordinates;
}

function MapFallback({
  chargers,
  onBook,
  onNavigate,
  userLocation,
  reason,
  fullBleed,
  plannedRoute,
  displayCoordinates
}: {
  chargers: Charger[];
  onBook: (charger: Charger) => void;
  onNavigate: (charger: Charger) => void;
  userLocation: Coordinates | null;
  reason: string;
  fullBleed: boolean;
  plannedRoute: MapPlannedRoute | null;
  displayCoordinates: Map<number, [number, number]>;
}) {
  const fallbackWaypoints = plannedRoute
    ? plannedRoute.roadGeometry?.length
      ? plannedRoute.roadGeometry
      : plannedRoute.corridor && plannedRoute.corridor.length > 2
      ? plannedRoute.corridor.map(([latitude, longitude]): [number, number] => [longitude, latitude])
      : [
          [plannedRoute.start[1], plannedRoute.start[0]] as [number, number],
          ...plannedRoute.stops.map(
            ({ charger }): [number, number] => displayCoordinates.get(charger.id) ?? [charger.longitude, charger.latitude]
          ),
          [plannedRoute.destination[1], plannedRoute.destination[0]] as [number, number]
        ]
    : [];
  const longitudes = fallbackWaypoints.map(([longitude]) => longitude);
  const latitudes = fallbackWaypoints.map(([, latitude]) => latitude);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const longitudeSpan = Math.max(maxLongitude - minLongitude, 0.05);
  const latitudeSpan = Math.max(maxLatitude - minLatitude, 0.05);
  const previewPoints = fallbackWaypoints.map(([longitude, latitude]) => {
    const x = 70 + ((longitude - minLongitude) / longitudeSpan) * 860;
    const y = 70 + ((maxLatitude - latitude) / latitudeSpan) * 460;
    return [x, y] as [number, number];
  });
  const previewMarkers = plannedRoute
    ? [
        [plannedRoute.start[1], plannedRoute.start[0]] as [number, number],
        ...plannedRoute.stops.map(({ charger }): [number, number] => [charger.longitude, charger.latitude]),
        [plannedRoute.destination[1], plannedRoute.destination[0]] as [number, number]
      ].map(([longitude, latitude]) => [
        70 + ((longitude - minLongitude) / longitudeSpan) * 860,
        70 + ((maxLatitude - latitude) / latitudeSpan) * 460
      ] as [number, number])
    : [];
  const previewLine = previewPoints.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <div className={`flex h-full min-h-[360px] flex-col justify-center ${fullBleed ? "bg-ink p-4" : "panel min-h-[380px] p-6 sm:min-h-[440px]"}`}>
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-300">
          <AlertTriangle size={22} />
        </div>
        <h3 className="mt-4 text-lg font-bold">Map temporarily unavailable</h3>
        <p className="mt-2 text-sm leading-6 text-[#96A39A]">{reason} Your charger results are still available below.</p>
      </div>
      {fullBleed && plannedRoute && previewPoints.length > 1 && (
        <div className="relative mx-auto mt-5 min-h-[180px] w-full max-w-4xl flex-1 overflow-hidden rounded-2xl border border-line bg-ink">
          <div className="absolute left-4 top-4 z-10 rounded-lg border border-lime/20 bg-panel/90 px-3 py-2 text-[10px] font-semibold text-lime">
            Approximate multi-waypoint route preview
          </div>
          <svg viewBox="0 0 1000 600" preserveAspectRatio="none" role="img" aria-label="Approximate route polyline from start through charging stops to destination" className="absolute inset-0 h-full w-full">
            <polyline points={previewLine} fill="none" stroke="#D4F936" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            {previewMarkers.map(([x, y], index) => (
              <circle
                key={`${x}-${y}-${index}`}
                cx={x}
                cy={y}
                r={index > 0 && index < previewMarkers.length - 1 ? 12 : 15}
                fill={index === 0 ? "#D4F936" : index === previewMarkers.length - 1 ? "#38BDF8" : "#FBBF24"}
                stroke="#F4F7F5"
                strokeWidth="4"
              />
            ))}
          </svg>
          <div className="absolute bottom-4 left-4 right-4 flex flex-wrap justify-between gap-2 text-[10px] text-[#B9C4BC]">
            <span>{plannedRoute.startLabel}</span>
            <span>
              {plannedRoute.stops.map((stop) => stop.charger.title).join(" → ") || "No charging stops"}
              {plannedRoute.stops.length ? " → " : ""}
              {plannedRoute.destinationLabel}
            </span>
          </div>
        </div>
      )}
      {!fullBleed && !!chargers.length && (
        <div className="mx-auto mt-6 grid w-full max-w-3xl gap-2 sm:grid-cols-2">
          {chargers.slice(0, 4).map((charger) => (
            <div key={charger.id} className="rounded-xl border border-line bg-panel p-3">
              <button onClick={() => (charger.listingType === "public" ? onNavigate(charger) : onBook(charger))} className="w-full text-left hover:text-lime">
                <span className={`mb-1 inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${charger.listingType === "public" ? "bg-sky-400/10 text-sky-200" : "bg-lime/10 text-lime"}`}>
                  {charger.listingType === "public" ? "Public Station • Direct Charge" : "Home Charger • Host Verified"}
                </span>
                <span className="block truncate text-sm font-semibold">{charger.title}</span>
                <span className="mt-1 block text-xs text-[#8F9C94]">
                  {charger.zone}, {charger.city} · PKR {charger.price_per_kwh}/kWh
                  {userLocation && ` · ${drivingDistanceKm(userLocation, [charger.latitude, charger.longitude]).toFixed(1)} km away`}
                </span>
              </button>
              {charger.listingType === "public" && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${charger.latitude},${charger.longitude}&travelmode=driving`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-button mt-2 w-full justify-center py-2 text-xs"
                >
                  <Navigation size={13} />
                  Google Maps
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChargerMap({
  chargers,
  city,
  zone,
  onBook,
  userLocation = null,
  rangeKm = null,
  navigationTarget = null,
  plannedRoute = null,
  followUserLocation = false,
  focusRequest = null,
  fullBleed = false,
  onNavigate,
  onUserLocationChange
}: {
  chargers: Charger[];
  city: string;
  zone: string;
  onBook: (charger: Charger) => void;
  userLocation?: Coordinates | null;
  rangeKm?: number | null;
  navigationTarget?: Charger | null;
  plannedRoute?: MapPlannedRoute | null;
  followUserLocation?: boolean;
  focusRequest?: { chargerId: number; sequence: number } | null;
  fullBleed?: boolean;
  onNavigate: (charger: Charger) => void;
  onUserLocationChange?: (location: Coordinates) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const markerByChargerIdRef = useRef(new Map<number, mapboxgl.Marker>());
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const routeWaypointMarkersRef = useRef<mapboxgl.Marker[]>([]);
  const routeRequestRef = useRef(0);
  const readyRef = useRef(false);
  const hasFittedInitialViewRef = useRef(false);
  const hasFittedChargersRef = useRef(false);
  const lastFitUserLocationRef = useRef<Coordinates | null>(null);
  const lastFitAreaRef = useRef({ city: "", zone: "" });
  const latestFocusRequestRef = useRef(focusRequest);
  const handledFocusSequenceRef = useRef(0);
  useEffect(() => {
    latestFocusRequestRef.current = focusRequest;
  }, [focusRequest]);
  const [mapReady, setMapReady] = useState(false);
  const [styleRevision, setStyleRevision] = useState(0);
  const [followingLiveLocation, setFollowingLiveLocation] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [routeNotice, setRouteNotice] = useState("");
  const [mapError, setMapError] = useState(
    !MAPBOX_TOKEN
      ? missingTokenMessage
      : typeof window !== "undefined" && !mapboxgl.supported()
        ? unsupportedBrowserMessage
        : ""
  );
  const { theme } = useTheme();
  const initialThemeRef = useRef(theme);
  const appliedMapThemeRef = useRef(theme);
  const displayCoordinates = useMemo(() => spreadNearbyChargers(chargers), [chargers]);
  const navigationOrigin = navigationTarget && !plannedRoute ? userLocation : null;

  useEffect(() => {
    const markerByChargerId = markerByChargerIdRef.current;
    const container = containerRef.current;
    if (!container) return;
    if (!MAPBOX_TOKEN || !mapboxgl.supported()) return;

    readyRef.current = false;
    let map: mapboxgl.Map;
    try {
      const initialStyle =
        initialThemeRef.current === "light"
          ? "mapbox://styles/mapbox/light-v11"
          : "mapbox://styles/mapbox/dark-v11";
      appliedMapThemeRef.current = initialThemeRef.current;
      map = new mapboxgl.Map({
        accessToken: MAPBOX_TOKEN,
        container,
        style: initialStyle,
        projection: "mercator",
        center: [PAKISTAN_CENTER[0], PAKISTAN_CENTER[1]],
        zoom: 5,
        scrollZoom: true,
        dragPan: true,
        touchZoomRotate: true,
        attributionControl: true
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = map;
    } catch {
      window.setTimeout(() => setMapError("Mapbox could not initialize. Charger search and booking remain available."), 0);
      return;
    }

    const loadTimeout = window.setTimeout(() => {
      if (!readyRef.current) setMapError("Mapbox did not respond. Charger search and booking remain available.");
    }, 12_000);
    map.once("load", () => {
      if (mapRef.current !== map) return;
      readyRef.current = true;
      window.clearTimeout(loadTimeout);
      map.resize();
      setMapReady(true);
    });
    map.on("error", () => {
      if (mapRef.current !== map) return;
      if (!readyRef.current) {
        window.clearTimeout(loadTimeout);
        setMapError("Mapbox could not load its map tiles. Charger search and booking remain available.");
      }
    });

    return () => {
      window.clearTimeout(loadTimeout);
      setMapReady(false);
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      routeWaypointMarkersRef.current.forEach((marker) => marker.remove());
      routeWaypointMarkersRef.current = [];
      markerByChargerId.clear();
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || appliedMapThemeRef.current === theme) return;
    appliedMapThemeRef.current = theme;
    const nextStyle =
      theme === "light"
        ? "mapbox://styles/mapbox/light-v11"
        : "mapbox://styles/mapbox/dark-v11";
    const onStyleLoad = () => setStyleRevision((revision) => revision + 1);
    map.once("style.load", onStyleLoad);
    map.setStyle(nextStyle);
    return () => {
      map.off("style.load", onStyleLoad);
    };
  }, [mapReady, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const previousLocation = lastFitUserLocationRef.current;
    const locationChanged = userLocation
      ? !previousLocation || userLocation[0] !== previousLocation[0] || userLocation[1] !== previousLocation[1]
      : previousLocation !== null;
    const areaChanged = city !== lastFitAreaRef.current.city || zone !== lastFitAreaRef.current.zone;
    const pendingFocus = latestFocusRequestRef.current;
    if (pendingFocus && pendingFocus.sequence > handledFocusSequenceRef.current) {
      hasFittedInitialViewRef.current = true;
      if (chargers.length > 0) hasFittedChargersRef.current = true;
      lastFitUserLocationRef.current = userLocation;
      lastFitAreaRef.current = { city, zone };
      return;
    }
    if (
      rangeKm !== null &&
      hasFittedInitialViewRef.current &&
      !locationChanged &&
      !areaChanged &&
      (hasFittedChargersRef.current || chargers.length === 0)
    )
      return;

    const positions = chargers
      .map((charger) => displayCoordinates.get(charger.id))
      .filter((position): position is [number, number] => Boolean(position));
    if (userLocation && isValidPakistanCoordinate(userLocation[0], userLocation[1])) {
      positions.push([userLocation[1], userLocation[0]]);
    }
    if (positions.length > 0) {
      const bounds = positions.reduce(
        (value, position) => value.extend(position),
        new mapboxgl.LngLatBounds(positions[0], positions[0])
      );
      map.fitBounds(bounds, { padding: 64, maxZoom: 13, duration: 900 });
      hasFittedInitialViewRef.current = true;
      if (chargers.length > 0) hasFittedChargersRef.current = true;
      lastFitUserLocationRef.current = userLocation;
      lastFitAreaRef.current = { city, zone };
      return;
    }
    const center = zoneCoordinates(city, zone) ?? cityCoordinates(city);
    if (center) {
      map.flyTo({ center: [center[1], center[0]], zoom: zone ? 12 : 9, duration: 1000 });
    } else {
      map.flyTo({ center: [PAKISTAN_CENTER[0], PAKISTAN_CENTER[1]], zoom: 5, duration: 1000 });
    }
    lastFitAreaRef.current = { city, zone };
  }, [chargers, city, zone, mapReady, userLocation, rangeKm, displayCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!map.isStyleLoaded()) return refreshAfterMapIdle(map, () => setStyleRevision((revision) => revision + 1));

    const collection: FeatureCollection<Polygon> = {
      type: "FeatureCollection",
      features: chargers
        .filter((charger) => charger.listingType !== "public")
        .flatMap((charger) => {
          const center = displayCoordinates.get(charger.id);
          return center ? [privacyCircle(charger, center)] : [];
        })
    };
    if (!map.getSource("charger-privacy-radii")) {
      map.addSource("charger-privacy-radii", { type: "geojson", data: collection });
      map.addLayer({
        id: "charger-privacy-fill",
        type: "fill",
        source: "charger-privacy-radii",
        paint: { "fill-color": "#D4F936", "fill-opacity": 0.08 }
      });
      map.addLayer({
        id: "charger-privacy-outline",
        type: "line",
        source: "charger-privacy-radii",
        paint: { "line-color": "#D4F936", "line-opacity": 0.5, "line-width": 1 }
      });
    } else {
      (map.getSource("charger-privacy-radii") as mapboxgl.GeoJSONSource).setData(collection);
    }

    markersRef.current.forEach((marker) => marker.remove());
    markerByChargerIdRef.current.clear();
    markersRef.current = chargers.flatMap((charger) => {
      const coords = displayCoordinates.get(charger.id);
      if (!coords) return [];

      const element = document.createElement("button");
      element.type = "button";
      const isPublic = charger.listingType === "public";
      const isRouteStop = plannedRoute?.stops.some((stop) => stop.charger.id === charger.id) ?? false;
      element.style.width = "28px";
      element.style.height = "28px";
      element.style.borderRadius = "9999px";
      element.style.display = "flex";
      element.style.alignItems = "center";
      element.style.justifyContent = "center";
      element.style.cursor = "pointer";
      element.style.fontSize = "12px";
      element.style.fontWeight = "700";
      element.style.border = isRouteStop ? "2.5px solid #FBBF24" : isPublic ? "2px solid #D4F936" : "2px solid #0A0B0A";
      element.style.backgroundColor = isPublic ? "#141614" : "#D4F936";
      element.style.color = isPublic ? "#D4F936" : "#0A0B0A";
      element.style.boxShadow = isPublic
        ? "0 0 0 4px rgba(212, 249, 54, 0.16), 0 4px 12px rgba(0, 0, 0, 0.5)"
        : "0 0 0 4px rgba(212, 249, 54, 0.22), 0 4px 12px rgba(0, 0, 0, 0.5)";
      element.textContent = "⚡";
      element.setAttribute(
        "aria-label",
        `${isRouteStop ? "Recommended route stop: " : ""}${isPublic ? "Public Station" : "Home Charger"} ${charger.title} in ${charger.zone}, ${charger.city}`
      );

      const popupContent = document.createElement("div");
      popupContent.className = "evshare-map-popup";
      const title = document.createElement("h3");
      title.textContent = charger.title;
      const area = document.createElement("p");
      area.textContent = `${charger.zone}, ${charger.city}`;
      const details = document.createElement("p");
      details.textContent = `${charger.connector_type} · ${charger.power_kw} kW · PKR ${charger.price_per_kwh}/kWh`;
      const listingBadge = document.createElement("p");
      listingBadge.className = isPublic ? "evshare-map-popup-public-badge" : "evshare-map-popup-home-badge";
      listingBadge.textContent = isPublic ? "Public Station • Direct Charge" : "Home Charger • Host Verified";
      if (userLocation) {
        const distance = document.createElement("p");
        distance.className = "evshare-map-popup-distance";
        distance.textContent = `${drivingDistanceKm(userLocation, [charger.latitude, charger.longitude]).toFixed(1)} km away`;
        popupContent.append(distance);
      }
      if (isPublic) {
        const mapsButton = document.createElement("button");
        mapsButton.type = "button";
        mapsButton.className = "evshare-map-popup-action";
        mapsButton.textContent = "Open Google Maps";
        mapsButton.addEventListener("click", () => {
          const directions = new URLSearchParams({
            api: "1",
            destination: `${charger.latitude},${charger.longitude}`,
            travelmode: "driving"
          });
          window.open(`https://www.google.com/maps/dir/?${directions.toString()}`, "_blank", "noopener,noreferrer");
        });
        const routeButton = document.createElement("button");
        routeButton.type = "button";
        routeButton.className = "evshare-map-popup-nav";
        routeButton.textContent = "Show Route on Map";
        routeButton.addEventListener("click", () => onNavigate(charger));
        popupContent.append(title, area, listingBadge, details, mapsButton, routeButton);
      } else {
        const bookingButton = document.createElement("button");
        bookingButton.type = "button";
        bookingButton.className = "evshare-map-popup-action";
        bookingButton.textContent = "Request Booking";
        bookingButton.addEventListener("click", () => onBook(charger));
        popupContent.append(title, area, listingBadge, details, bookingButton);
      }

      const popup = new mapboxgl.Popup({
        offset: 16,
        closeButton: true,
        maxWidth: "280px",
        className: "evshare-map-popup-shell"
      }).setDOMContent(popupContent);

      const marker = new mapboxgl.Marker({ element, anchor: "center" })
        .setLngLat(coords)
        .setPopup(popup)
        .addTo(map);
      markerByChargerIdRef.current.set(charger.id, marker);
      return [marker];
    });
  }, [chargers, displayCoordinates, mapReady, onBook, onNavigate, userLocation, plannedRoute, styleRevision]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusRequest) return;
    if (handledFocusSequenceRef.current === focusRequest.sequence) return;
    const marker = markerByChargerIdRef.current.get(focusRequest.chargerId);
    if (!marker) return;
    handledFocusSequenceRef.current = focusRequest.sequence;
    const position = marker.getLngLat();
    if (!fullBleed) containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    map.flyTo({ center: [position.lng, position.lat], zoom: Math.max(map.getZoom(), 14), duration: 900 });
    const popup = marker.getPopup();
    if (popup && !popup.isOpen()) marker.togglePopup();
  }, [focusRequest, fullBleed, mapReady, styleRevision]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const element = document.createElement("div");
    element.className = "evshare-user-pin";
    element.setAttribute("aria-label", "You are here");
    const popup = new mapboxgl.Popup({ offset: 18, closeButton: false, className: "evshare-map-popup-shell" }).setText(
      "You are here"
    );
    userMarkerRef.current?.remove();
    userMarkerRef.current = userLocation
      ? new mapboxgl.Marker({ element, anchor: "center" })
          .setLngLat([userLocation[1], userLocation[0]])
          .setPopup(popup)
          .addTo(map)
      : null;
    return () => {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
    };
  }, [mapReady, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !followUserLocation || !userLocation) return;
    map.easeTo({ center: [userLocation[1], userLocation[0]], duration: 450 });
  }, [followUserLocation, mapReady, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!map.isStyleLoaded()) return refreshAfterMapIdle(map, () => setStyleRevision((revision) => revision + 1));
    const feature: FeatureCollection<Polygon> = {
      type: "FeatureCollection",
      features: userLocation && rangeKm !== null ? [rangeCircle(userLocation, rangeKm * 0.72)] : []
    };
    if (!map.getSource("ev-range")) {
      map.addSource("ev-range", { type: "geojson", data: feature });
      map.addLayer({
        id: "ev-range-fill",
        type: "fill",
        source: "ev-range",
        paint: { "fill-color": "#D4F936", "fill-opacity": 0.1 }
      });
      map.addLayer({
        id: "ev-range-outline",
        type: "line",
        source: "ev-range",
        paint: { "line-color": "#B8E600", "line-opacity": 0.85, "line-width": 2, "line-dasharray": [2, 1] }
      });
    } else {
      (map.getSource("ev-range") as mapboxgl.GeoJSONSource).setData(feature);
    }
  }, [mapReady, rangeKm, userLocation, styleRevision]);

  useEffect(() => {
    if (!followingLiveLocation || followUserLocation) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        onUserLocationChange?.([coords.latitude, coords.longitude]);
        if (fullBleed) mapRef.current?.easeTo({ center: [coords.longitude, coords.latitude], duration: 450 });
        setLocationError("");
      },
      (reason) =>
        setLocationError(
          reason.code === reason.PERMISSION_DENIED
            ? "Location permission was denied. Allow access in browser settings."
            : "Unable to update live location. Check device location settings."
        ),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [followingLiveLocation, followUserLocation, fullBleed, onUserLocationChange]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!map.isStyleLoaded()) return refreshAfterMapIdle(map, () => setStyleRevision((revision) => revision + 1));
    const emptyRoute: FeatureCollection<LineString> = { type: "FeatureCollection", features: [] };
    if (!map.getSource("navigation-route")) {
      map.addSource("navigation-route", { type: "geojson", data: emptyRoute });
      map.addLayer({
        id: "navigation-route-glow",
        type: "line",
        source: "navigation-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#D4F936", "line-width": 15, "line-blur": 7, "line-opacity": fullBleed ? 0.35 : 0.12 }
      });
      map.addLayer({
        id: "navigation-route-casing",
        type: "line",
        source: "navigation-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#262A26", "line-width": 8, "line-opacity": 0.95 }
      });
      map.addLayer({
        id: "navigation-route-line",
        type: "line",
        source: "navigation-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": fullBleed ? "#D4F936" : "#38BDF8", "line-width": 5, "line-opacity": 1 }
      });
    }
    const requestId = ++routeRequestRef.current;
    const waypoints: [number, number][] = plannedRoute
      ? [
          [plannedRoute.start[1], plannedRoute.start[0]],
          ...plannedRoute.stops.map(
            ({ charger }): [number, number] => displayCoordinates.get(charger.id) ?? [charger.longitude, charger.latitude]
          ),
          [plannedRoute.destination[1], plannedRoute.destination[0]]
        ]
      : navigationTarget && navigationOrigin
        ? [
            [navigationOrigin[1], navigationOrigin[0]],
            [navigationTarget.longitude, navigationTarget.latitude]
          ]
        : [];
    if (!waypoints.length) {
      (map.getSource("navigation-route") as mapboxgl.GeoJSONSource).setData(emptyRoute);
      routeWaypointMarkersRef.current.forEach((marker) => marker.remove());
      routeWaypointMarkersRef.current = [];
      return;
    }

    const updateRoute = (routeCoordinates: [number, number][]) => {
      if (requestId !== routeRequestRef.current) return;
      const source = map.getSource("navigation-route") as mapboxgl.GeoJSONSource | undefined;
      if (!source || !map.isStyleLoaded()) return;
      const route: FeatureCollection<LineString> = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "LineString", coordinates: routeCoordinates }
          }
        ]
      };
      source.setData(route);
      const bounds = routeCoordinates.reduce(
        (value, coordinate) => value.extend(coordinate),
        new mapboxgl.LngLatBounds(routeCoordinates[0], routeCoordinates[0])
      );
      map.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 900 });
    };

    routeWaypointMarkersRef.current.forEach((marker) => marker.remove());
    const routeStopMarkers = plannedRoute
      ? plannedRoute.stops.map(({ charger }, index) => {
          const element = document.createElement("div");
          element.className = "evshare-route-stop-pin";
          element.setAttribute("aria-label", `Recommended charging stop ${index + 1}: ${charger.title}`);
          const popup = new mapboxgl.Popup({ offset: 15, closeButton: false, className: "evshare-map-popup-shell" }).setText(
            `Stop ${index + 1}: ${charger.title} · ${charger.power_kw} kW`
          );
          return new mapboxgl.Marker({ element, anchor: "center" })
            .setLngLat(displayCoordinates.get(charger.id) ?? [charger.longitude, charger.latitude])
            .setPopup(popup)
            .addTo(map);
        })
      : [];
    const routeEndpointMarkers = plannedRoute
      ? [
          {
            coordinates: [plannedRoute.start[1], plannedRoute.start[0]] as [number, number],
            label: `Start: ${plannedRoute.startLabel}`,
            className: "evshare-route-start-pin"
          },
          {
            coordinates: [plannedRoute.destination[1], plannedRoute.destination[0]] as [number, number],
            label: `Destination: ${plannedRoute.destinationLabel}`,
            className: "evshare-route-destination-pin"
          }
        ].map(({ coordinates, label, className }) => {
          const element = document.createElement("div");
          element.className = className;
          element.setAttribute("aria-label", label);
          const popup = new mapboxgl.Popup({ offset: 15, closeButton: false, className: "evshare-map-popup-shell" }).setText(
            label
          );
          return new mapboxgl.Marker({ element, anchor: "center" }).setLngLat(coordinates).setPopup(popup).addTo(map);
        })
      : [];
    routeWaypointMarkersRef.current = [...routeStopMarkers, ...routeEndpointMarkers];

    if (plannedRoute?.roadGeometry?.length) {
      updateRoute(plannedRoute.roadGeometry);
      return;
    }

    if (!MAPBOX_TOKEN) {
      updateRoute(
        plannedRoute && plannedRoute.corridor && plannedRoute.corridor.length > 2
          ? plannedRoute.corridor.map(([latitude, longitude]): [number, number] => [longitude, latitude])
          : waypoints
      );
      return;
    }
    const coordinates = waypoints.map(([longitude, latitude]) => `${longitude},${latitude}`).join(";");
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`;
    fetch(url)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Directions request failed (${response.status}).`);
        return response.json() as Promise<{ routes?: Array<{ geometry?: { coordinates?: [number, number][] } }> }>;
      })
      .then((data) => {
        const routeCoordinates = data.routes?.[0]?.geometry?.coordinates;
        if (!routeCoordinates?.length) throw new Error("No driving route was returned.");
        updateRoute(routeCoordinates);
        setRouteNotice("");
      })
      .catch((reason: unknown) => {
        if (requestId !== routeRequestRef.current) return;
        const fallbackRoute =
          plannedRoute && plannedRoute.corridor && plannedRoute.corridor.length > 2
            ? plannedRoute.corridor.map(([latitude, longitude]): [number, number] => [longitude, latitude])
            : waypoints;
        updateRoute(fallbackRoute);
        setRouteNotice(
          `${reason instanceof Error ? reason.message : "Mapbox directions are unavailable."} Showing an approximate waypoint route.`
        );
      });
  }, [mapReady, navigationTarget, navigationOrigin, plannedRoute, displayCoordinates, fullBleed, styleRevision]);

  if (mapError) {
    return (
      <MapFallback
        chargers={chargers}
        onBook={onBook}
        onNavigate={onNavigate}
        userLocation={userLocation}
        reason={mapError}
        fullBleed={fullBleed}
        plannedRoute={plannedRoute}
        displayCoordinates={displayCoordinates}
      />
    );
  }

  return (
    <div className={fullBleed ? "relative h-full min-h-[360px] w-full overflow-hidden" : "panel relative h-[380px] overflow-hidden p-1.5 sm:h-[520px]"}>
      {!mapReady && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-panel text-sm text-[#8C9991]">
          Loading Pakistan map…
        </div>
      )}
      <div ref={containerRef} className={`h-full w-full ${fullBleed ? "" : "rounded-xl"}`} aria-label="Map of charger locations and the planned EV route" />
      {mapReady && (
        <>
          <button
            type="button"
            aria-pressed={followingLiveLocation || followUserLocation}
            disabled={followUserLocation}
            className={`absolute left-3 top-3 z-20 pointer-events-auto rounded-lg border px-3 py-2 text-xs font-semibold shadow-lg ${
              followingLiveLocation || followUserLocation
                ? "border-lime/50 bg-panel/95 text-lime"
                : "border-line bg-ink/90 text-[#C2CCC5]"
            }`}
            onClick={() => {
              if (!followingLiveLocation && !navigator.geolocation) {
                setLocationError("Live location is not supported by this browser.");
                return;
              }
              setLocationError("");
              setFollowingLiveLocation((following) => !following);
            }}
          >
            {followUserLocation
              ? "GPS Follow Active"
              : followingLiveLocation
                ? fullBleed
                  ? "Stop GPS Follow"
                  : "Stop Following Location"
                : fullBleed
                  ? "Live GPS Follow"
                  : "Follow Live Location"}
          </button>
          <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-line bg-ink/90 px-3 py-2 text-[11px] text-[#C2CCC5]">
            <MapPin size={13} className={userLocation ? "text-sky-400" : "text-lime"} />
            {userLocation ? "Blue pin: you are here" : "Approximate charger locations"} · home pins use 450 m privacy radius
            {rangeKm !== null && ` · ~${rangeKm} km driving reach`}
          </div>
          {(locationError || (routeNotice && (plannedRoute || navigationTarget) && !plannedRoute?.roadGeometry?.length)) && (
            <div role="status" className="absolute bottom-16 right-4 z-10 max-w-sm rounded-lg border border-amber-300/30 bg-ink/95 px-3 py-2 text-[11px] leading-5 text-amber-100">
              {locationError || routeNotice}
            </div>
          )}
        </>
      )}
    </div>
  );
}