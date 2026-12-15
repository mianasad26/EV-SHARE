"use client";

import mapboxgl from "mapbox-gl";
import { AlertTriangle, MapPin, Navigation } from "lucide-react";
import type { Feature, FeatureCollection, LineString, Polygon } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import { cityCoordinates, zoneCoordinates } from "@/lib/locations";
import { Charger } from "@/lib/api";
import { Coordinates, drivingDistanceKm } from "@/lib/geo";

const PAKISTAN_CENTER: [number, number] = [69.3451, 30.3753];
const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const missingTokenMessage = "Add NEXT_PUBLIC_MAPBOX_TOKEN to the root .env or frontend/.env.local to enable the interactive map.";
const unsupportedBrowserMessage = "This browser does not support the WebGL features required by Mapbox.";

function privacyCircle(charger: Charger): Feature<Polygon> {
  const coordinates: [number, number][] = [];
  const radius = 450;
  const earthRadius = 6_371_000;
  const latitude = charger.latitude * Math.PI / 180;
  const longitude = charger.longitude * Math.PI / 180;
  const angularDistance = radius / earthRadius;

  for (let bearing = 0; bearing <= 360; bearing += 8) {
    const direction = bearing * Math.PI / 180;
    const nextLatitude = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance)
      + Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(direction)
    );
    const nextLongitude = longitude + Math.atan2(
      Math.sin(direction) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude)
    );
    coordinates.push([nextLongitude * 180 / Math.PI, nextLatitude * 180 / Math.PI]);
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
  const latitude = center[0] * Math.PI / 180;
  const longitude = center[1] * Math.PI / 180;
  const angularDistance = radiusKm / earthRadius;

  for (let bearing = 0; bearing <= 360; bearing += 5) {
    const direction = bearing * Math.PI / 180;
    const nextLatitude = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance)
      + Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(direction)
    );
    const nextLongitude = longitude + Math.atan2(
      Math.sin(direction) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(nextLatitude)
    );
    coordinates.push([nextLongitude * 180 / Math.PI, nextLatitude * 180 / Math.PI]);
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
    const group = groups.find(([first]) =>
      Math.abs(first.latitude - charger.latitude) <= 0.0005
      && Math.abs(first.longitude - charger.longitude) <= 0.0005
    );
    if (group) group.push(charger);
    else groups.push([charger]);
  });

  const coordinates = new Map<number, [number, number]>();
  groups.forEach((group) => {
    const centerLatitude = group.reduce((sum, charger) => sum + charger.latitude, 0) / group.length;
    const centerLongitude = group.reduce((sum, charger) => sum + charger.longitude, 0) / group.length;
    group.forEach((charger, index) => {
      if (group.length === 1) {
        coordinates.set(charger.id, [charger.longitude, charger.latitude]);
        return;
      }

      const angle = index * Math.PI * (3 - Math.sqrt(5));
      const radiusMeters = Math.min(120, 60 + index * 12);
      const eastMeters = Math.cos(angle) * radiusMeters;
      const northMeters = Math.sin(angle) * radiusMeters;
      const longitudeScale = 111_320 * Math.cos(centerLatitude * Math.PI / 180);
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
  reason
}: {
  chargers: Charger[];
  onBook: (charger: Charger) => void;
  onNavigate: (charger: Charger) => void;
  userLocation: Coordinates | null;
  reason: string;
}) {
  return (
    <div className="panel flex min-h-[380px] flex-col justify-center p-6 sm:min-h-[440px]">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-300"><AlertTriangle size={22} /></div>
        <h3 className="mt-4 text-lg font-bold">Map temporarily unavailable</h3>
        <p className="mt-2 text-sm leading-6 text-[#96A39A]">{reason} Your charger results are still available below.</p>
      </div>
      {!!chargers.length && (
        <div className="mx-auto mt-6 grid w-full max-w-3xl gap-2 sm:grid-cols-2">
          {chargers.slice(0, 4).map((charger) => (
            <div key={charger.id} className="rounded-xl border border-line bg-[#0D120F] p-3">
              <button onClick={() => onBook(charger)} className="w-full text-left hover:text-lime">
                <span className="block truncate text-sm font-semibold">{charger.title}</span>
                <span className="mt-1 block text-xs text-[#8F9C94]">{charger.zone}, {charger.city} · PKR {charger.price_per_kwh}/kWh{userLocation && ` · ${drivingDistanceKm(userLocation, [charger.latitude, charger.longitude]).toFixed(1)} km away`}</span>
              </button>
              <button onClick={() => onNavigate(charger)} className="secondary-button mt-2 w-full justify-center py-2 text-xs"><Navigation size={13} />Navigate</button>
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
  focusRequest = null,
  onNavigate
}: {
  chargers: Charger[];
  city: string;
  zone: string;
  onBook: (charger: Charger) => void;
  userLocation?: Coordinates | null;
  rangeKm?: number | null;
  navigationTarget?: Charger | null;
  focusRequest?: { chargerId: number; sequence: number } | null;
  onNavigate: (charger: Charger) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const markerByChargerIdRef = useRef<Map<number, mapboxgl.Marker>>(new Map());
  const userMarkerRef = useRef<mapboxgl.Marker | null>(null);
  const routeRequestRef = useRef(0);
  const readyRef = useRef(false);
  const hasFittedInitialViewRef = useRef(false);
  const hasFittedChargersRef = useRef(false);
  const lastFitUserLocationRef = useRef<Coordinates | null>(null);
  const lastFitAreaRef = useRef({ city: "", zone: "" });
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(
    !MAPBOX_TOKEN ? missingTokenMessage
      : typeof window !== "undefined" && !mapboxgl.supported() ? unsupportedBrowserMessage
        : ""
  );
  const displayCoordinates = useMemo(() => spreadNearbyChargers(chargers), [chargers]);

  useEffect(() => {
    const markerByChargerId = markerByChargerIdRef.current;
    const container = containerRef.current;
    if (!container) return;
    if (!MAPBOX_TOKEN || !mapboxgl.supported()) return;

    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        accessToken: MAPBOX_TOKEN,
        container,
        style: "mapbox://styles/mapbox/dark-v11",
        center: [PAKISTAN_CENTER[0], PAKISTAN_CENTER[1]],
        zoom: 5,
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
      readyRef.current = true;
      window.clearTimeout(loadTimeout);
      setMapReady(true);
    });
    map.on("error", () => {
      if (!readyRef.current) {
        window.clearTimeout(loadTimeout);
        setMapError("Mapbox could not load its map tiles. Charger search and booking remain available.");
      }
    });

    return () => {
      window.clearTimeout(loadTimeout);
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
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
    if (!map || !mapReady) return;
    const previousLocation = lastFitUserLocationRef.current;
    const locationChanged = userLocation
      ? !previousLocation || userLocation[0] !== previousLocation[0] || userLocation[1] !== previousLocation[1]
      : previousLocation !== null;
    const areaChanged = city !== lastFitAreaRef.current.city || zone !== lastFitAreaRef.current.zone;
    if (
      rangeKm !== null
      && hasFittedInitialViewRef.current
      && !locationChanged
      && !areaChanged
      && (hasFittedChargersRef.current || chargers.length === 0)
    ) return;

    const positions = chargers
      .map((charger) => displayCoordinates.get(charger.id))
      .filter((position): position is [number, number] => Boolean(position));
    if (userLocation) positions.push([userLocation[1], userLocation[0]]);
    if (positions.length > 0) {
      const bounds = positions.reduce(
        (value, position) => value.extend(position),
        new mapboxgl.LngLatBounds(positions[0], positions[0])
      );
      map.fitBounds(bounds, { padding: 64, maxZoom: 13, duration: 1000 });
      hasFittedInitialViewRef.current = true;
      if (chargers.length > 0) hasFittedChargersRef.current = true;
      lastFitUserLocationRef.current = userLocation;
      lastFitAreaRef.current = { city, zone };
      return;
    }
    const center = zoneCoordinates(city, zone) ?? cityCoordinates(city);
    if (center) {
      map.flyTo({ center: [center[1], center[0]], zoom: zone ? 12 : 9, duration: 1200 });
    } else {
      map.flyTo({ center: [PAKISTAN_CENTER[0], PAKISTAN_CENTER[1]], zoom: 5, duration: 1200 });
    }
    lastFitAreaRef.current = { city, zone };
  }, [chargers, city, zone, mapReady, userLocation, rangeKm, displayCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const collection: FeatureCollection<Polygon> = {
      type: "FeatureCollection",
      features: chargers.map(privacyCircle)
    };
    if (!map.getSource("charger-privacy-radii")) {
      map.addSource("charger-privacy-radii", { type: "geojson", data: collection });
      map.addLayer({
        id: "charger-privacy-fill",
        type: "fill",
        source: "charger-privacy-radii",
        paint: { "fill-color": "#22C55E", "fill-opacity": 0.08 }
      });
      map.addLayer({
        id: "charger-privacy-outline",
        type: "line",
        source: "charger-privacy-radii",
        paint: { "line-color": "#22C55E", "line-opacity": 0.48, "line-width": 1 }
      });
    } else {
      (map.getSource("charger-privacy-radii") as mapboxgl.GeoJSONSource).setData(collection);
    }

    markersRef.current.forEach((marker) => marker.remove());
    markerByChargerIdRef.current.clear();
    markersRef.current = chargers.map((charger) => {
      const element = document.createElement("button");
      element.type = "button";
      element.className = "evshare-map-pin";
      element.setAttribute("aria-label", `View ${charger.title} in ${charger.zone}, ${charger.city}`);
      element.innerHTML = '<span class="evshare-map-pin-core"></span>';

      const popupContent = document.createElement("div");
      popupContent.className = "evshare-map-popup";
      const title = document.createElement("h3");
      title.textContent = charger.title;
      const area = document.createElement("p");
      area.textContent = `${charger.zone}, ${charger.city}`;
      const details = document.createElement("p");
      details.textContent = `${charger.connector_type} · ${charger.power_kw} kW · PKR ${charger.price_per_kwh}/kWh`;
      if (userLocation) {
        const distance = document.createElement("p");
        distance.className = "evshare-map-popup-distance";
        distance.textContent = `${drivingDistanceKm(userLocation, [charger.latitude, charger.longitude]).toFixed(1)} km away`;
        popupContent.append(distance);
      }
      const bookingButton = document.createElement("button");
      bookingButton.type = "button";
      bookingButton.className = "evshare-map-popup-action";
      bookingButton.textContent = "View Details & Book";
      bookingButton.addEventListener("click", () => onBook(charger));
      const navigationButton = document.createElement("button");
      navigationButton.type = "button";
      navigationButton.className = "evshare-map-popup-nav";
      navigationButton.textContent = "Navigate";
      navigationButton.addEventListener("click", () => onNavigate(charger));
      popupContent.append(title, area, details, bookingButton, navigationButton);

      const popup = new mapboxgl.Popup({ offset: 18, closeButton: true, maxWidth: "280px", className: "evshare-map-popup-shell" })
        .setDOMContent(popupContent);
      const marker = new mapboxgl.Marker({ element, anchor: "bottom" })
        .setLngLat(displayCoordinates.get(charger.id) ?? [charger.longitude, charger.latitude])
        .setPopup(popup)
        .addTo(map);
      markerByChargerIdRef.current.set(charger.id, marker);
      return marker;
    });
  }, [chargers, displayCoordinates, mapReady, onBook, onNavigate, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusRequest) return;
    const marker = markerByChargerIdRef.current.get(focusRequest.chargerId);
    if (!marker) return;
    const position = marker.getLngLat();
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    map.flyTo({ center: [position.lng, position.lat], zoom: Math.max(map.getZoom(), 14), duration: 900 });
    if (marker.getPopup() && !marker.getPopup()?.isOpen()) marker.togglePopup();
  }, [focusRequest, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const element = document.createElement("div");
    element.className = "evshare-user-pin";
    element.setAttribute("aria-label", "You are here");
    const popup = new mapboxgl.Popup({ offset: 18, closeButton: false, className: "evshare-map-popup-shell" })
      .setText("You are here");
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
    if (!map || !mapReady) return;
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
        paint: { "fill-color": "#10B981", "fill-opacity": 0.12 }
      });
      map.addLayer({
        id: "ev-range-outline",
        type: "line",
        source: "ev-range",
        paint: { "line-color": "#34D399", "line-opacity": 0.85, "line-width": 2, "line-dasharray": [2, 1] }
      });
    } else {
      (map.getSource("ev-range") as mapboxgl.GeoJSONSource).setData(feature);
    }
  }, [mapReady, rangeKm, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const emptyRoute: FeatureCollection<LineString> = { type: "FeatureCollection", features: [] };
    if (!map.getSource("navigation-route")) {
      map.addSource("navigation-route", { type: "geojson", data: emptyRoute });
      map.addLayer({
        id: "navigation-route-line",
        type: "line",
        source: "navigation-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#38BDF8", "line-width": 5, "line-opacity": 0.9 }
      });
    }
    const requestId = ++routeRequestRef.current;
    if (!navigationTarget || !userLocation || !MAPBOX_TOKEN) {
      (map.getSource("navigation-route") as mapboxgl.GeoJSONSource).setData(emptyRoute);
      return;
    }

    const coordinates = `${userLocation[1]},${userLocation[0]};${navigationTarget.longitude},${navigationTarget.latitude}`;
    const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`;
    fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Directions request failed (${response.status}).`);
      return response.json() as Promise<{ routes?: Array<{ geometry?: { coordinates?: [number, number][] } }> }>;
    }).then((data) => {
      if (requestId !== routeRequestRef.current) return;
      const routeCoordinates = data.routes?.[0]?.geometry?.coordinates;
      if (!routeCoordinates?.length) throw new Error("No driving route was returned.");
      const route: FeatureCollection<LineString> = {
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: routeCoordinates }
        }]
      };
      (map.getSource("navigation-route") as mapboxgl.GeoJSONSource).setData(route);
      const bounds = routeCoordinates.reduce(
        (value, coordinate) => value.extend(coordinate),
        new mapboxgl.LngLatBounds(routeCoordinates[0], routeCoordinates[0])
      );
      map.fitBounds(bounds, { padding: 72, maxZoom: 14, duration: 900 });
    }).catch(() => {
      if (requestId === routeRequestRef.current) {
        (map.getSource("navigation-route") as mapboxgl.GeoJSONSource).setData(emptyRoute);
      }
    });
  }, [mapReady, navigationTarget, userLocation]);

  if (mapError) return <MapFallback chargers={chargers} onBook={onBook} onNavigate={onNavigate} userLocation={userLocation} reason={mapError} />;

  return (
    <div className="panel relative h-[380px] overflow-hidden p-1.5 sm:h-[520px]">
      {!mapReady && <div className="absolute inset-0 z-10 flex items-center justify-center bg-panel text-sm text-[#8C9991]">Loading Pakistan map…</div>}
      <div ref={containerRef} className="h-full w-full rounded-xl" aria-label="Map of approximate EV charger locations across Pakistan" />
      {mapReady && <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-line bg-[#0B0F0E]/90 px-3 py-2 text-[11px] text-[#C2CCC5]"><MapPin size={13} className={userLocation ? "text-sky-400" : "text-lime"} />{userLocation ? "Blue pin: you are here" : "Approximate charger locations"} · 450 m privacy radius{rangeKm !== null && ` · ~${rangeKm} km driving reach`}</div>}
    </div>
  );
}
