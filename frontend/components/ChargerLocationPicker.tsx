"use client";

import mapboxgl from "mapbox-gl";
import { MapPin } from "lucide-react";
import { useEffect, useRef } from "react";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

export default function ChargerLocationPicker({
  latitude,
  longitude,
  onChange
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const initialLocationRef = useRef<[number, number]>([latitude, longitude]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !MAPBOX_TOKEN || !mapboxgl.supported()) return;
    const [initialLatitude, initialLongitude] = initialLocationRef.current;

    const map = new mapboxgl.Map({
      accessToken: MAPBOX_TOKEN,
      container,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [initialLongitude, initialLatitude],
      zoom: 13,
      maxBounds: [[60, 23.5], [78, 37.5]],
      attributionControl: true
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    const marker = new mapboxgl.Marker({ color: "#22C55E", draggable: true })
      .setLngLat([initialLongitude, initialLatitude])
      .addTo(map);
    mapRef.current = map;
    markerRef.current = marker;

    const pickCoordinates = (nextLongitude: number, nextLatitude: number) => {
      marker.setLngLat([nextLongitude, nextLatitude]);
      onChangeRef.current(nextLatitude, nextLongitude);
    };
    map.on("click", (event) => pickCoordinates(event.lngLat.lng, event.lngLat.lat));
    marker.on("dragend", () => {
      const position = marker.getLngLat();
      onChangeRef.current(position.lat, position.lng);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    marker.setLngLat([longitude, latitude]);
    map.easeTo({ center: [longitude, latitude], duration: 250 });
  }, [latitude, longitude]);

  if (!MAPBOX_TOKEN || (typeof window !== "undefined" && !mapboxgl.supported())) {
    return (
      <div className="flex min-h-32 items-center justify-center rounded-xl border border-dashed border-line bg-[#0B100E] p-4 text-center text-xs text-[#8F9C94]">
        <span><MapPin size={17} className="mx-auto mb-2 text-lime" />Map unavailable. Enter the approximate coordinates below.</span>
      </div>
    );
  }

  return (
    <div>
      <div ref={containerRef} className="h-56 overflow-hidden rounded-xl border border-line" aria-label="Select approximate charger location on the map" />
      <p className="mt-2 text-[11px] text-[#829087]">Click the map or drag the pin to set an approximate charger location.</p>
    </div>
  );
}
