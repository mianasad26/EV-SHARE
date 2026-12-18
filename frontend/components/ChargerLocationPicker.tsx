"use client";

import mapboxgl from "mapbox-gl";
import { LocateFixed, MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

export default function ChargerLocationPicker({
  latitude,
  longitude,
  onChange,
  autoLocate = false
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number, source: "gps" | "manual") => void;
  autoLocate?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const initialLocationRef = useRef<[number, number]>([latitude, longitude]);
  const geolocationRequestRef = useRef(0);
  const autoLocateRequestedRef = useRef(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const { theme } = useTheme();
  const initialThemeRef = useRef(theme);
  const appliedThemeRef = useRef(theme);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const pickCoordinates = useCallback((nextLatitude: number, nextLongitude: number, source: "gps" | "manual", flyTo = false) => {
    if (source === "manual") {
      geolocationRequestRef.current += 1;
      setLocating(false);
    }
    markerRef.current?.setLngLat([nextLongitude, nextLatitude]);
    if (flyTo) mapRef.current?.flyTo({ center: [nextLongitude, nextLatitude], zoom: 15, duration: 700 });
    onChangeRef.current(nextLatitude, nextLongitude, source);
  }, []);

  const requestCurrentLocation = useCallback(() => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Location is not supported by this browser. You can still pin the map manually.");
      return;
    }

    setLocating(true);
    const requestId = ++geolocationRequestRef.current;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId !== geolocationRequestRef.current) return;
        setLocating(false);
        if (coords.latitude < 23.5 || coords.latitude > 37.5 || coords.longitude < 60 || coords.longitude > 78) {
          setLocationError("Your current location is outside Pakistan. Choose the charger location on the map.");
          return;
        }
        pickCoordinates(coords.latitude, coords.longitude, "gps", true);
      },
      (error) => {
        if (requestId !== geolocationRequestRef.current) return;
        setLocating(false);
        setLocationError(error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. Allow access in your browser settings or pin the map manually."
          : "We couldn't determine your location. Check device location settings and try again.");
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }
    );
  }, [pickCoordinates]);

  useEffect(() => {
    if (autoLocate && !autoLocateRequestedRef.current) {
      autoLocateRequestedRef.current = true;
      requestCurrentLocation();
    }
  }, [autoLocate, requestCurrentLocation]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !MAPBOX_TOKEN || !mapboxgl.supported()) return;
    const [initialLatitude, initialLongitude] = initialLocationRef.current;

    const initialStyle =
      initialThemeRef.current === "light"
        ? "mapbox://styles/mapbox/light-v11"
        : "mapbox://styles/mapbox/dark-v11";
    appliedThemeRef.current = initialThemeRef.current;

    const map = new mapboxgl.Map({
      accessToken: MAPBOX_TOKEN,
      container,
      style: initialStyle,
      center: [initialLongitude, initialLatitude],
      zoom: 13,
      maxBounds: [[60, 23.5], [78, 37.5]],
      attributionControl: true
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    const marker = new mapboxgl.Marker({ color: "#D4F936", draggable: true })
      .setLngLat([initialLongitude, initialLatitude])
      .addTo(map);
    mapRef.current = map;
    markerRef.current = marker;

    map.on("click", (event) => pickCoordinates(event.lngLat.lat, event.lngLat.lng, "manual"));
    const syncDraggedCoordinates = () => {
      const position = marker.getLngLat();
      onChangeRef.current(position.lat, position.lng, "manual");
    };
    marker.on("drag", syncDraggedCoordinates);
    marker.on("dragend", syncDraggedCoordinates);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [pickCoordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || appliedThemeRef.current === theme) return;
    appliedThemeRef.current = theme;
    map.setStyle(
      theme === "light"
        ? "mapbox://styles/mapbox/light-v11"
        : "mapbox://styles/mapbox/dark-v11"
    );
  }, [theme]);

  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    const position = marker.getLngLat();
    if (Math.abs(position.lat - latitude) > 1e-8 || Math.abs(position.lng - longitude) > 1e-8) {
      marker.setLngLat([longitude, latitude]);
      map.easeTo({ center: [longitude, latitude], duration: 250 });
    }
  }, [latitude, longitude]);

  const useLocationButton = (
    <button type="button" className="secondary-button shrink-0 py-2 text-xs" onClick={requestCurrentLocation} disabled={locating}>
      <LocateFixed size={14} />{locating ? "Locating..." : "Use My Current Location"}
    </button>
  );

  if (!MAPBOX_TOKEN || (typeof window !== "undefined" && !mapboxgl.supported())) {
    return (
      <div className="space-y-2">
        <div className="flex min-h-32 items-center justify-center rounded-xl border border-dashed border-line bg-[var(--ev-field-bg)] p-4 text-center text-xs text-[#8F9C94]">
          <span><MapPin size={17} className="mx-auto mb-2 text-lime" />Map unavailable. Enter coordinates below or use GPS.</span>
        </div>
        {useLocationButton}
        {locationError && <p role="alert" className="text-xs text-amber-300">{locationError}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-[#829087]">Search a city or area above, then click the charger’s exact spot or drag the pin.</p>
        {useLocationButton}
      </div>
      <div ref={containerRef} className="h-56 overflow-hidden rounded-xl border border-line" aria-label="Select approximate charger location on the map" />
      {locationError && <p role="alert" className="text-xs text-amber-300">{locationError}</p>}
    </div>
  );
}
