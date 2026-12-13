"use client";

import { FormEvent, useState } from "react";
import { Charger } from "@/lib/api";
import { PAKISTANI_CITIES, cityCoordinates, zonesForCity, zoneCoordinates } from "@/lib/locations";

const CONNECTORS = ["Type 2", "CCS2", "GB/T", "Type 1"];

export default function ChargerEditor({
  charger,
  compact = false,
  onSave
}: {
  charger?: Charger | null;
  compact?: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const initialCity = charger?.city || "Lahore";
  const initialZone = charger?.zone || zonesForCity(initialCity)[0];
  const initialCoordinates = zoneCoordinates(initialCity, initialZone) ?? cityCoordinates(initialCity) ?? [31.5204, 74.3587];
  const [city, setCity] = useState(initialCity);
  const [zone, setZone] = useState(initialZone);
  const [latitude, setLatitude] = useState(charger?.latitude ?? initialCoordinates[0]);
  const [longitude, setLongitude] = useState(charger?.longitude ?? initialCoordinates[1]);
  const listId = `zones-${charger?.id ?? (compact ? "quick" : "new")}`;

  function chooseCity(nextCity: string) {
    const nextZone = zonesForCity(nextCity)[0] || "";
    const center = zoneCoordinates(nextCity, nextZone) ?? cityCoordinates(nextCity) ?? initialCoordinates;
    setCity(nextCity);
    setZone(nextZone);
    setLatitude(center[0]);
    setLongitude(center[1]);
  }

  function chooseZone(nextZone: string) {
    setZone(nextZone);
    const coordinates = zoneCoordinates(city, nextZone);
    if (coordinates) {
      setLatitude(coordinates[0]);
      setLongitude(coordinates[1]);
    }
  }

  const inputColumns = compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3";
  return (
    <form className="panel p-5 sm:p-6" onSubmit={(event) => onSave(event)}>
      <div className="mb-5">
        <p className="text-[10px] font-bold tracking-[.19em] text-lime">{charger ? "EDIT LISTING" : "HOST A HOME CHARGER"}</p>
        <h2 className="mt-1 text-lg font-bold">{charger ? charger.title : "Add a charger anywhere in Pakistan"}</h2>
        <p className="mt-1 text-sm text-[#89968E]">Public map pins are approximate. Private address and arrival details are shared after acceptance.</p>
      </div>
      <div className={`grid gap-4 ${inputColumns}`}>
        <Field label="Listing name" name="title" defaultValue={charger?.title} placeholder="e.g. F-7 Neighbour Chargepoint" required />
        <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">City
          <select className="field" name="city" value={city} onChange={(event) => chooseCity(event.target.value)}>{PAKISTANI_CITIES.map((name) => <option key={name}>{name}</option>)}</select>
        </label>
        <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">Area / Zone
          <input className="field" name="zone" list={listId} value={zone} onChange={(event) => chooseZone(event.target.value)} required placeholder="Select or enter a zone" />
          <datalist id={listId}>{zonesForCity(city).map((name) => <option key={name} value={name} />)}</datalist>
          <input type="hidden" name="area" value={zone} />
        </label>
        <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">Connector type
          <select className="field" name="connector_type" defaultValue={charger?.connector_type || "Type 2"}>{CONNECTORS.map((connector) => <option key={connector}>{connector}</option>)}</select>
        </label>
        <Field label="Power (kW)" name="power_kw" type="number" defaultValue={charger?.power_kw ?? 11} required />
        <Field label="Rate (PKR / kWh)" name="price_per_kwh" type="number" defaultValue={charger?.price_per_kwh ?? 65} required />
        <Field label="Availability hours" name="availability" defaultValue={charger?.availability || "Daily · 8 AM – 10 PM"} required />
        <Field label="Map latitude (approximate)" name="latitude" type="number" value={latitude} step="any" onChange={(value) => setLatitude(Number(value))} required />
        <Field label="Map longitude (approximate)" name="longitude" type="number" value={longitude} step="any" onChange={(value) => setLongitude(Number(value))} required />
        <Field label="Private street address" name="exact_address" defaultValue={charger?.exact_address} placeholder="Shared only after acceptance" required />
        <label className="block space-y-2 text-xs font-medium text-[#A8B4AC] md:col-span-2">Private arrival instructions
          <textarea className="field min-h-20 resize-y" name="arrival_instructions" defaultValue={charger?.arrival_instructions} placeholder="Gate, parking, or arrival details shared after acceptance" required />
        </label>
      </div>
      <button className="primary-button mt-5 w-full sm:w-auto">{charger ? "Save charger updates" : "Add New Charger"}</button>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  value,
  placeholder,
  type = "text",
  required = false,
  step,
  onChange
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  value?: string | number;
  placeholder?: string;
  type?: string;
  required?: boolean;
  step?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">{label}
      <input className="field" name={name} type={type} step={step} defaultValue={defaultValue} value={value} onChange={onChange ? (event) => onChange(event.target.value) : undefined} placeholder={placeholder} required={required} min={type === "number" ? 0 : undefined} />
    </label>
  );
}
