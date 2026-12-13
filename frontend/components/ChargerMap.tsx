"use client";

import mapboxgl from "mapbox-gl";
import { AlertTriangle, MapPin } from "lucide-react";
import type { Feature, FeatureCollection, Polygon } from "geojson";
import { useEffect, useRef, useState } from "react";
import { cityCoordinates, zoneCoordinates } from "@/lib/locations";
import { Charger } from "@/lib/api";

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

function MapFallback({ chargers, onBook, reason }: { chargers: Charger[]; onBook: (charger: Charger) => void; reason: string }) {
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
            <button key={charger.id} onClick={() => onBook(charger)} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-[#0D120F] p-3 text-left hover:border-lime/40">
              <span className="min-w-0"><span className="block truncate text-sm font-semibold">{charger.title}</span><span className="mt-1 block text-xs text-[#8F9C94]">{charger.zone}, {charger.city} · PKR {charger.price_per_kwh}/kWh</span></span>
              <span className="shrink-0 text-xs font-semibold text-lime">Details & Book</span>
            </button>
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
  onBook
}: {
  chargers: Charger[];
  city: string;
  zone: string;
  onBook: (charger: Charger) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const readyRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(
    !MAPBOX_TOKEN ? missingTokenMessage
      : typeof window !== "undefined" && !mapboxgl.supported() ? unsupportedBrowserMessage
        : ""
  );

  useEffect(() => {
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
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const center = zoneCoordinates(city, zone) ?? cityCoordinates(city);
    if (center) {
      map.flyTo({ center: [center[1], center[0]], zoom: zone ? 12 : 9, duration: 1200 });
    } else {
      map.flyTo({ center: [PAKISTAN_CENTER[0], PAKISTAN_CENTER[1]], zoom: 5, duration: 1200 });
    }
  }, [city, zone, mapReady]);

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
      const bookingButton = document.createElement("button");
      bookingButton.type = "button";
      bookingButton.className = "evshare-map-popup-action";
      bookingButton.textContent = "View Details & Book";
      bookingButton.addEventListener("click", () => onBook(charger));
      popupContent.append(title, area, details, bookingButton);

      const popup = new mapboxgl.Popup({ offset: 18, closeButton: true, maxWidth: "280px", className: "evshare-map-popup-shell" })
        .setDOMContent(popupContent);
      return new mapboxgl.Marker({ element, anchor: "bottom" })
        .setLngLat([charger.longitude, charger.latitude])
        .setPopup(popup)
        .addTo(map);
    });
  }, [chargers, mapReady, onBook]);

  if (mapError) return <MapFallback chargers={chargers} onBook={onBook} reason={mapError} />;

  return (
    <div className="panel relative h-[380px] overflow-hidden p-1.5 sm:h-[520px]">
      {!mapReady && <div className="absolute inset-0 z-10 flex items-center justify-center bg-panel text-sm text-[#8C9991]">Loading Pakistan map…</div>}
      <div ref={containerRef} className="h-full w-full rounded-xl" aria-label="Map of approximate EV charger locations across Pakistan" />
      {mapReady && <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-line bg-[#0B0F0E]/90 px-3 py-2 text-[11px] text-[#C2CCC5]"><MapPin size={13} className="text-lime" />Approximate location · 450 m privacy radius</div>}
    </div>
  );
}
