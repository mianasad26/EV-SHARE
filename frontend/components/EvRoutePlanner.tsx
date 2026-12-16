"use client";

import { useMemo, useState } from "react";
import { BatteryCharging, Route, Search, Zap } from "lucide-react";
import { PAKISTAN_CITIES, PAKISTAN_EV_MODELS, PakistanEvModel } from "@/data/pakistanEvData";
import { Charger } from "@/lib/api";
import { Coordinates, distanceKm } from "@/lib/geo";

export type PlannedChargingStop = {
  charger: Charger;
  routeProgressKm: number;
  chargeTimeMinutes: number;
  costPkr: number;
};

export type EvPlannedRoute = {
  start: Coordinates;
  destination: Coordinates;
  startLabel: string;
  destinationLabel: string;
  totalDistanceKm: number;
  maxReachableDistanceKm: number;
  destinationReachableWithStops: boolean;
  vehicle: PakistanEvModel;
  stops: PlannedChargingStop[];
};

const cityNames = Object.keys(PAKISTAN_CITIES);

function routeProgress(charger: Charger, start: Coordinates, destination: Coordinates) {
  const meanLatitude = (start[0] + destination[0]) / 2;
  const longitudeScale = Math.cos(meanLatitude * Math.PI / 180);
  const startX = start[1] * longitudeScale;
  const destinationX = destination[1] * longitudeScale;
  const chargerX = charger.longitude * longitudeScale;
  const dx = destinationX - startX;
  const dy = destination[0] - start[0];
  const lengthSquared = dx * dx + dy * dy;
  const progress = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((chargerX - startX) * dx + (charger.latitude - start[0]) * dy) / lengthSquared));
  const projected: Coordinates = [
    start[0] + dy * progress,
    start[1] + (destinationX - startX) * progress / longitudeScale
  ];
  return {
    progress,
    distanceFromRouteKm: distanceKm([charger.latitude, charger.longitude], projected)
  };
}

function recommendStops(
  chargers: Charger[],
  start: Coordinates,
  destination: Coordinates,
  totalDistanceKm: number,
  vehicle: PakistanEvModel,
  currentBatteryPercent: number,
  maxReachableDistanceKm: number
): PlannedChargingStop[] {
  if (totalDistanceKm <= maxReachableDistanceKm) return [];

  const fullHighwayRangeKm = vehicle.realRangeKm * 0.82;
  const candidates = chargers
    .map((charger) => ({ charger, ...routeProgress(charger, start, destination) }))
    .filter((item) => item.distanceFromRouteKm <= 55)
    .sort((left, right) => left.progress - right.progress);
  const stops: PlannedChargingStop[] = [];
  const visited = new Set<number>();
  let progressKm = 0;
  let availableRangeKm = maxReachableDistanceKm;
  let batteryPercent = currentBatteryPercent;

  while (totalDistanceKm - progressKm > availableRangeKm && stops.length < 4) {
    const furthestReachableKm = progressKm + availableRangeKm - 12;
    const next = candidates
      .filter(({ charger, progress }) => !visited.has(charger.id)
        && progress * totalDistanceKm > progressKm + 12
        && progress * totalDistanceKm <= furthestReachableKm)
      .at(-1);
    if (!next) break;

    visited.add(next.charger.id);
    const stopProgressKm = next.progress * totalDistanceKm;
    const drivenSinceChargeKm = stopProgressKm - progressKm;
    const arrivalPercent = Math.max(5, batteryPercent - drivenSinceChargeKm / fullHighwayRangeKm * 100);
    const energyTo80PercentKwh = Math.max(0, (0.8 - arrivalPercent / 100) * vehicle.batteryKwh);
    const chargingPowerKw = Math.max(1, Math.min(next.charger.power_kw, vehicle.maxDcKw));
    stops.push({
      charger: next.charger,
      routeProgressKm: stopProgressKm,
      chargeTimeMinutes: Math.ceil(energyTo80PercentKwh / chargingPowerKw / 0.9 * 60),
      costPkr: Math.round(energyTo80PercentKwh * next.charger.price_per_kwh)
    });
    progressKm = stopProgressKm;
    batteryPercent = 80;
    availableRangeKm = fullHighwayRangeKm * 0.8;
  }
  return stops;
}

export default function EvRoutePlanner({
  chargers,
  userLocation,
  onRequestLocation,
  onPlan
}: {
  chargers: Charger[];
  userLocation: Coordinates | null;
  onRequestLocation: () => void;
  onPlan: (route: EvPlannedRoute) => void;
}) {
  const [from, setFrom] = useState("gps");
  const [to, setTo] = useState("Islamabad");
  const [vehicleId, setVehicleId] = useState(PAKISTAN_EV_MODELS[0].id);
  const [vehicleSearch, setVehicleSearch] = useState(PAKISTAN_EV_MODELS[0].name);
  const [batteryPercent, setBatteryPercent] = useState(80);
  const [error, setError] = useState("");
  const selectedVehicle = PAKISTAN_EV_MODELS.find((vehicle) => vehicle.id === vehicleId) ?? null;
  const availableRangeKm = useMemo(
    () => selectedVehicle ? Math.round(selectedVehicle.realRangeKm * 0.82 * batteryPercent / 100) : 0,
    [selectedVehicle, batteryPercent]
  );
  const vehicleOptions = PAKISTAN_EV_MODELS.filter((vehicle) =>
    `${vehicle.name} ${vehicle.brand}`.toLowerCase().includes(vehicleSearch.toLowerCase())
  );

  function planRoute() {
    setError("");
    if (!selectedVehicle) {
      setError("Select an EV from the vehicle suggestions before planning.");
      return;
    }
    const start = from === "gps" ? userLocation : PAKISTAN_CITIES[from];
    if (!start) {
      setError("Current GPS location is not available. Allow location access and try again.");
      onRequestLocation();
      return;
    }
    if (from !== "gps" && from === to) {
      setError("Choose a different destination city.");
      return;
    }
    const destination = PAKISTAN_CITIES[to];
    if (!destination) {
      setError("Choose a destination from the city list.");
      return;
    }

    const directDistanceKm = distanceKm(start, destination);
    const totalDistanceKm = Math.round(directDistanceKm * 1.22);
    const maxReachableDistanceKm = Math.round(selectedVehicle.realRangeKm * 0.82 * batteryPercent / 100);
    const startLabel = from === "gps" ? "My Current GPS Location" : from;
    const stops = recommendStops(
      chargers,
      start,
      destination,
      totalDistanceKm,
      selectedVehicle,
      batteryPercent,
      maxReachableDistanceKm
    );
    const remainingRangeAfterChargeKm = selectedVehicle.realRangeKm * 0.82 * 0.8;
    const lastStopProgressKm = stops.at(-1)?.routeProgressKm ?? 0;
    const destinationReachableWithStops = totalDistanceKm <= maxReachableDistanceKm
      || totalDistanceKm - lastStopProgressKm <= (stops.length ? remainingRangeAfterChargeKm : maxReachableDistanceKm);
    onPlan({
      start,
      destination,
      startLabel,
      destinationLabel: to,
      totalDistanceKm,
      maxReachableDistanceKm,
      destinationReachableWithStops,
      vehicle: selectedVehicle,
      stops
    });
  }

  function chooseVehicle(value: string) {
    setVehicleSearch(value);
    const match = PAKISTAN_EV_MODELS.find((vehicle) => vehicle.name.toLowerCase() === value.toLowerCase());
    if (match) setVehicleId(match.id);
  }

  return (
    <section className="panel mb-6 p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300"><Route size={19} /></div>
        <div><p className="text-[10px] font-bold tracking-[.18em] text-sky-300">SMART EV TRIP PLANNER</p><h2 className="mt-1 text-xl font-bold">Plan EV Route</h2><p className="mt-1 text-xs leading-5 text-[#95A29A]">Estimate highway range and charging stops, then view the route on the map below.</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs font-medium text-[#AAB6AE]">From
          <select className="field mt-2 py-2.5" value={from} onChange={(event) => setFrom(event.target.value)}>
            <option value="gps">My Current GPS Location</option>
            {cityNames.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-[#AAB6AE]">To (destination)
          <select className="field mt-2 py-2.5" value={to} onChange={(event) => setTo(event.target.value)}>
            {cityNames.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium text-[#AAB6AE]">Your EV vehicle
          <span className="relative mt-2 block">
            <Search size={15} className="absolute left-3 top-3 text-[#738078]" />
            <input className="field py-2.5 pl-9" aria-label="Searchable EV vehicle selector" list="pakistan-ev-models" value={vehicleSearch} onChange={(event) => chooseVehicle(event.target.value)} placeholder="Search EV models" />
            <datalist id="pakistan-ev-models">{vehicleOptions.map((vehicle) => <option key={vehicle.id} value={vehicle.name} />)}</datalist>
          </span>
          <span className="mt-1 block text-[10px] text-[#829087]">{selectedVehicle ? `${selectedVehicle.batteryKwh} kWh · rated range ${selectedVehicle.realRangeKm} km · ${selectedVehicle.connector}` : "Choose a vehicle from the suggestions"}</span>
        </label>
        <label className="text-xs font-medium text-[#AAB6AE]">Current battery <span className="text-lime">{batteryPercent}%</span>
          <input className="mt-3 block w-full accent-lime" type="range" min="10" max="100" step="1" value={batteryPercent} onChange={(event) => setBatteryPercent(Number(event.target.value))} />
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-sky-300"><BatteryCharging size={13} />~{availableRangeKm} km highway range (0.82 factor)</span>
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="primary-button disabled:cursor-not-allowed disabled:opacity-60" disabled={!selectedVehicle} onClick={planRoute}>Plan Route <Route size={15} /></button>
        {from === "gps" && !userLocation && <button type="button" className="text-xs font-semibold text-sky-300 hover:text-sky-200" onClick={onRequestLocation}>Enable GPS location</button>}
        {error && <p role="alert" className="text-xs text-amber-300">{error}</p>}
      </div>
    </section>
  );
}

export function RouteSummary({ route }: { route: EvPlannedRoute }) {
  const reachable = route.totalDistanceKm <= route.maxReachableDistanceKm;
  const supportedWithStops = route.destinationReachableWithStops;
  return (
    <section className="panel mb-5 p-4 sm:p-5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold tracking-[.15em] text-lime">ROUTE ESTIMATE</p><h3 className="mt-1 font-semibold">{route.startLabel} → {route.destinationLabel}</h3></div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${reachable ? "bg-lime/10 text-lime" : route.stops.length ? "bg-amber-400/10 text-amber-200" : "bg-red-400/10 text-red-300"}`}>
          {reachable ? "Reachable non-stop" : supportedWithStops ? `${route.stops.length} charging stop${route.stops.length === 1 ? "" : "s"} recommended` : route.stops.length ? "Charging coverage incomplete" : "No suitable charging stop found"}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Total road estimate" value={`${route.totalDistanceKm} km`} />
        <Metric label="Range at current battery" value={`${route.maxReachableDistanceKm} km`} />
        <Metric label="Vehicle" value={route.vehicle.name} />
      </div>
      {!!route.stops.length && <div className="mt-4 space-y-2">
        {route.stops.map((stop, index) => (
          <div key={stop.charger.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-3 text-xs">
            <div className="flex items-start gap-2"><Zap size={15} className="mt-0.5 shrink-0 text-amber-300" /><div><p className="font-semibold text-white">Stop {index + 1} · {stop.charger.title}</p><p className="mt-1 text-[#9BA79F]">{stop.charger.power_kw} kW DC · {stop.charger.listingType === "public" ? "Public Station" : "Home Charger"} · approx. {Math.round(stop.routeProgressKm)} km into route</p></div></div>
            <p className="font-semibold text-amber-100">~{stop.chargeTimeMinutes} min · PKR {stop.costPkr.toLocaleString()}</p>
          </div>
        ))}
      </div>}
      {!reachable && !supportedWithStops && <p role="status" className="mt-3 text-xs text-amber-200">The listed stops do not provide enough estimated range to complete this trip. Check live charging coverage and plan additional stops.</p>}
      <p className="mt-3 text-[10px] leading-4 text-[#829087]">Distance uses a 1.22× road factor and charging estimates are indicative. Confirm station access, connector compatibility, operating hours and current tariffs before departure.</p>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-white/[.03] p-3"><p className="text-[10px] text-[#829087]">{label}</p><p className="mt-1 text-sm font-bold text-white">{value}</p></div>;
}
