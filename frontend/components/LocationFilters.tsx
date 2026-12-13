"use client";

import { PAKISTANI_CITIES, zonesForCity } from "@/lib/locations";

export default function LocationFilters({
  city,
  zone,
  onCityChange,
  onZoneChange
}: {
  city: string;
  zone: string;
  onCityChange: (city: string) => void;
  onZoneChange: (zone: string) => void;
}) {
  return (
    <>
      <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">City
        <select className="field mt-2 py-2.5" value={city} onChange={(event) => onCityChange(event.target.value)}>
          <option value="">All Pakistan</option>
          {PAKISTANI_CITIES.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">Area / Zone
        <select className="field mt-2 py-2.5" value={zone} onChange={(event) => onZoneChange(event.target.value)} disabled={!city}>
          <option value="">All zones</option>
          {zonesForCity(city).map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
    </>
  );
}
