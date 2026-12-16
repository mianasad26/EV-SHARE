"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { ArrowDownUp, BatteryCharging, Clock3, MapPin, Pencil, Route, Search, Zap } from "lucide-react";
import { PAKISTAN_CITIES, PAKISTAN_EV_MODELS, PakistanEvModel } from "@/data/pakistanEvData";
import type { Charger } from "@/lib/api";
import { Coordinates, distanceKm } from "@/lib/geo";

const ChargerMap = dynamic(() => import("@/components/ChargerMap"), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[360px] items-center justify-center bg-[#0A0F0C] text-sm text-[#8C9991]">Loading live route map…</div>
});

type ChargeOption = {
  targetPercent: 50 | 70 | 90;
  chargeMinutes: number;
  rangeAddedKm: number;
  costPkr: number;
};

export type PlannedChargingStop = {
  charger: Charger;
  routeProgressKm: number;
  arrivalBatteryPercent: number;
  targetBatteryPercent: 50 | 70 | 90;
  departureBatteryPercent: number;
  chargeTimeMinutes: number;
  rangeAddedKm: number;
  costPkr: number;
  chargeOptions: ChargeOption[];
};

export type DrivingLeg = {
  distanceKm: number;
  durationMinutes: number;
  departureBatteryPercent: number;
  arrivalBatteryPercent: number;
};

export type EvPlannedRoute = {
  start: Coordinates;
  destination: Coordinates;
  corridor: Coordinates[];
  startLabel: string;
  destinationLabel: string;
  totalDistanceKm: number;
  drivingTimeMinutes: number;
  totalChargingTimeMinutes: number;
  totalTripTimeMinutes: number;
  startingBatteryPercent: number;
  arrivalBatteryPercent: number;
  destinationReachableWithStops: boolean;
  vehicle: PakistanEvModel;
  stops: PlannedChargingStop[];
  drivingLegs: DrivingLeg[];
};

type PopularRoute = {
  from: string;
  to: string;
  distanceKm: number;
  label: string;
};

const CITY_NAMES = Object.keys(PAKISTAN_CITIES);
const POPULAR_ROUTES: PopularRoute[] = [
  { from: "Islamabad", to: "Lahore", distanceKm: 375, label: "Islamabad ↔ Lahore" },
  { from: "Lahore", to: "Karachi", distanceKm: 1_215, label: "Lahore → Karachi" },
  { from: "Islamabad", to: "Peshawar", distanceKm: 180, label: "Islamabad → Peshawar" },
  { from: "Lahore", to: "Murree", distanceKm: 441, label: "Lahore → Murree" }
];
const CHARGE_TARGETS = [50, 70, 90] as const;
const AVERAGE_DRIVING_SPEED_KMH = 90;

function routeProgress(charger: Charger, corridor: Coordinates[]) {
  const pathLengthKm = corridor.slice(1).reduce((total, point, index) => total + distanceKm(corridor[index], point), 0);
  let distanceAlongPathKm = 0;
  let closestRouteDistanceKm = Number.POSITIVE_INFINITY;
  let closestProgressKm = 0;

  corridor.slice(1).forEach((destination, index) => {
    const start = corridor[index];
    const longitudeScale = Math.cos(((start[0] + destination[0]) / 2) * Math.PI / 180);
    const startX = start[1] * longitudeScale;
    const destinationX = destination[1] * longitudeScale;
    const chargerX = charger.longitude * longitudeScale;
    const dx = destinationX - startX;
    const dy = destination[0] - start[0];
    const segmentLengthSquared = dx * dx + dy * dy;
    const progress = segmentLengthSquared
      ? Math.max(0, Math.min(1, ((chargerX - startX) * dx + (charger.latitude - start[0]) * dy) / segmentLengthSquared))
      : 0;
    const nearestPoint: Coordinates = [
      start[0] + dy * progress,
      start[1] + (destinationX - startX) * progress / longitudeScale
    ];
    const lateralDistanceKm = distanceKm([charger.latitude, charger.longitude], nearestPoint);
    if (lateralDistanceKm < closestRouteDistanceKm) {
      closestRouteDistanceKm = lateralDistanceKm;
      closestProgressKm = distanceAlongPathKm + distanceKm(start, nearestPoint);
    }
    distanceAlongPathKm += distanceKm(start, destination);
  });

  return {
    progress: pathLengthKm ? closestProgressKm / pathLengthKm : 0,
    distanceFromRouteKm: closestRouteDistanceKm
  };
}

function tripCorridor(start: Coordinates, destination: Coordinates, startLabel: string, destinationLabel: string, chargers: Charger[]): Coordinates[] {
  const cities = new Set([startLabel, destinationLabel]);
  const includesLahoreAndIslamabad = cities.has("Lahore") && cities.has("Islamabad");
  if (includesLahoreAndIslamabad) {
    const motorwayStops = chargers
      .filter((charger) => charger.zone === "M-2 Motorway")
      .sort((left, right) => start[0] > destination[0]
        ? right.latitude - left.latitude
        : left.latitude - right.latitude);
    return [start, ...motorwayStops.map((charger) => [charger.latitude, charger.longitude] as Coordinates), destination];
  }

  const includesLahoreAndKarachi = cities.has("Lahore") && cities.has("Karachi");
  if (!includesLahoreAndKarachi) return [start, destination];
  const motorwayOrder = ["M-4 Motorway", "M-5 Motorway", "M-9 Motorway"];
  const motorwayStops = motorwayOrder.flatMap((zone) =>
    chargers.filter((charger) => charger.zone === zone)
  );
  const orderedStops = start[0] < destination[0] ? motorwayStops.reverse() : motorwayStops;
  return [start, ...orderedStops.map((charger) => [charger.latitude, charger.longitude] as Coordinates), destination];
}

function chargingOptions(
  charger: Charger,
  vehicle: PakistanEvModel,
  arrivalBatteryPercent: number
): ChargeOption[] {
  const usablePowerKw = Math.max(1, Math.min(charger.power_kw, vehicle.maxDcKw));
  return CHARGE_TARGETS.map((targetPercent) => {
    const energyKwh = Math.max(0, (targetPercent - arrivalBatteryPercent) / 100 * vehicle.batteryKwh);
    return {
      targetPercent,
      chargeMinutes: Math.ceil(energyKwh / usablePowerKw / 0.9 * 60),
      rangeAddedKm: Math.round(vehicle.realRangeKm * 0.82 * Math.max(0, targetPercent - arrivalBatteryPercent) / 100),
      costPkr: Math.round(energyKwh * charger.price_per_kwh)
    };
  });
}

function calculateRoute(
  chargers: Charger[],
  start: Coordinates,
  destination: Coordinates,
  startLabel: string,
  destinationLabel: string,
  vehicle: PakistanEvModel,
  startingBatteryPercent: number,
  targetSelections: Record<number, 50 | 70 | 90>,
  distanceOverride?: number
): EvPlannedRoute {
  const totalDistanceKm = distanceOverride ?? Math.round(distanceKm(start, destination) * 1.22);
  const fullHighwayRangeKm = vehicle.realRangeKm * 0.82;
  const corridor = tripCorridor(start, destination, startLabel, destinationLabel, chargers);
  const corridorToleranceKm = corridor.length > 2 ? 30 : 55;
  const candidates = chargers
    .filter((charger) => charger.connector_type === vehicle.connector
      || (vehicle.connector === "CCS2" && charger.connector_type === "Type 2"))
    .map((charger) => ({ charger, ...routeProgress(charger, corridor) }))
    .filter((candidate) => candidate.distanceFromRouteKm <= corridorToleranceKm)
    .sort((left, right) => left.progress - right.progress);

  const stops: PlannedChargingStop[] = [];
  const visited = new Set<number>();
  let routeProgressKm = 0;
  let currentBatteryPercent = startingBatteryPercent;
  let availableRangeKm = fullHighwayRangeKm * currentBatteryPercent / 100;

  while (totalDistanceKm - routeProgressKm > availableRangeKm && stops.length < 6) {
    const furthestReachableKm = routeProgressKm + availableRangeKm - 12;
    const next = candidates
      .filter(({ charger, progress }) => !visited.has(charger.id)
        && progress * totalDistanceKm > routeProgressKm + 12
        && progress * totalDistanceKm <= furthestReachableKm)
      .at(-1);
    if (!next) break;

    visited.add(next.charger.id);
    const stopProgressKm = next.progress * totalDistanceKm;
    const drivenKm = stopProgressKm - routeProgressKm;
    const arrivalBatteryPercent = Math.max(0, currentBatteryPercent - drivenKm / fullHighwayRangeKm * 100);
    const options = chargingOptions(next.charger, vehicle, arrivalBatteryPercent);
    const selectedTarget = targetSelections[next.charger.id] ?? 90;
    const selectedOption = options.find((option) => option.targetPercent === selectedTarget) ?? options[2];
    const departureBatteryPercent = Math.max(arrivalBatteryPercent, selectedTarget);
    stops.push({
      charger: next.charger,
      routeProgressKm: stopProgressKm,
      arrivalBatteryPercent: Math.round(arrivalBatteryPercent),
      targetBatteryPercent: selectedTarget,
      departureBatteryPercent,
      chargeTimeMinutes: selectedOption.chargeMinutes,
      rangeAddedKm: selectedOption.rangeAddedKm,
      costPkr: selectedOption.costPkr,
      chargeOptions: options
    });
    routeProgressKm = stopProgressKm;
    currentBatteryPercent = departureBatteryPercent;
    availableRangeKm = fullHighwayRangeKm * currentBatteryPercent / 100;
  }

  const destinationReachableWithStops = totalDistanceKm - routeProgressKm <= availableRangeKm;
  const boundaries = [0, ...stops.map((stop) => stop.routeProgressKm), totalDistanceKm];
  const drivingLegs = boundaries.slice(1).map((endProgress, index) => {
    const startProgress = boundaries[index];
    const departureBatteryPercent = index === 0 ? startingBatteryPercent : stops[index - 1].departureBatteryPercent;
    const distance = Math.max(0, endProgress - startProgress);
    return {
      distanceKm: Math.round(distance),
      durationMinutes: Math.round(distance / AVERAGE_DRIVING_SPEED_KMH * 60),
      departureBatteryPercent: Math.round(departureBatteryPercent),
      arrivalBatteryPercent: Math.round(Math.max(0, departureBatteryPercent - distance / fullHighwayRangeKm * 100))
    };
  });
  const drivingTimeMinutes = drivingLegs.reduce((sum, leg) => sum + leg.durationMinutes, 0);
  const totalChargingTimeMinutes = stops.reduce((sum, stop) => sum + stop.chargeTimeMinutes, 0);
  const arrivalBatteryPercent = drivingLegs.at(-1)?.arrivalBatteryPercent ?? startingBatteryPercent;

  return {
    start,
    destination,
    corridor,
    startLabel,
    destinationLabel,
    totalDistanceKm,
    drivingTimeMinutes,
    totalChargingTimeMinutes,
    totalTripTimeMinutes: drivingTimeMinutes + totalChargingTimeMinutes,
    startingBatteryPercent,
    arrivalBatteryPercent,
    destinationReachableWithStops,
    vehicle,
    stops,
    drivingLegs
  };
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes} min`;
}

export default function EvRoutePlanner({
  chargers,
  userLocation,
  onRequestLocation,
  onUserLocationChange,
  onBook,
  onNavigate
}: {
  chargers: Charger[];
  userLocation: Coordinates | null;
  onRequestLocation: () => void;
  onUserLocationChange: (location: Coordinates) => void;
  onBook: (charger: Charger) => void;
  onNavigate: (charger: Charger) => void;
}) {
  const [from, setFrom] = useState("gps");
  const [to, setTo] = useState("Islamabad");
  const [vehicleId, setVehicleId] = useState(PAKISTAN_EV_MODELS[0].id);
  const [vehicleSearch, setVehicleSearch] = useState(PAKISTAN_EV_MODELS[0].name);
  const [batteryPercent, setBatteryPercent] = useState(80);
  const [targetSelections, setTargetSelections] = useState<Record<number, 50 | 70 | 90>>({});
  const [route, setRoute] = useState<EvPlannedRoute | null>(null);
  const [error, setError] = useState("");
  const [focusRequest, setFocusRequest] = useState<{ chargerId: number; sequence: number } | null>(null);
  const [focusSequence, setFocusSequence] = useState(0);
  const selectedVehicle = PAKISTAN_EV_MODELS.find((vehicle) => vehicle.id === vehicleId) ?? null;
  const vehicleOptions = useMemo(() => PAKISTAN_EV_MODELS.filter((vehicle) =>
    `${vehicle.name} ${vehicle.brand} ${vehicle.year}`.toLowerCase().includes(vehicleSearch.toLowerCase())
  ), [vehicleSearch]);
  const routeChargers = useMemo(() => {
    if (!route) return chargers;
    const stopIds = new Set(route.stops.map((stop) => stop.charger.id));
    return chargers.filter((charger) => stopIds.has(charger.id)
      || routeProgress(charger, route.corridor).distanceFromRouteKm <= (route.corridor.length > 2 ? 40 : 65));
  }, [chargers, route]);
  const availableRangeKm = selectedVehicle
    ? Math.round(selectedVehicle.realRangeKm * 0.82 * batteryPercent / 100)
    : 0;

  function getCurrentCoordinates(location: string): Coordinates | null {
    if (location === "gps") return userLocation;
    return PAKISTAN_CITIES[location] ?? null;
  }

  function buildRoute(targets = targetSelections) {
    setError("");
    if (!selectedVehicle) {
      setError("Select an EV from the vehicle suggestions.");
      return;
    }
    const start = getCurrentCoordinates(from);
    const destination = getCurrentCoordinates(to);
    if (!start || !destination) {
      setError("Allow location access to plan from or to your current location.");
      onRequestLocation();
      return;
    }
    if (from !== "gps" && from === to) {
      setError("Choose a destination different from the start city.");
      return;
    }
    if (batteryPercent === 0) {
      setError("Set a battery level above 0% to plan a trip.");
      return;
    }
    const popularDistance = POPULAR_ROUTES.find((popular) =>
      (popular.from === from && popular.to === to) || (popular.from === to && popular.to === from)
    )?.distanceKm;
    setRoute(calculateRoute(
      chargers,
      start,
      destination,
      from === "gps" ? "Current location" : from,
      to === "gps" ? "Current location" : to,
      selectedVehicle,
      batteryPercent,
      targets,
      popularDistance
    ));
  }

  function selectPopularRoute(popular: PopularRoute) {
    setFrom(popular.from);
    setTo(popular.to);
    setError("");
  }

  function swapLocations() {
    setFrom(to);
    setTo(from);
    setError("");
  }

  function chooseVehicle(value: string) {
    setVehicleSearch(value);
    const match = PAKISTAN_EV_MODELS.find((vehicle) => vehicle.name.toLowerCase() === value.toLowerCase());
    setVehicleId(match?.id ?? "");
  }

  function selectChargeTarget(chargerId: number, target: 50 | 70 | 90) {
    const nextTargets = { ...targetSelections, [chargerId]: target };
    setTargetSelections(nextTargets);
    buildRoute(nextTargets);
  }

  function focusStop(chargerId: number) {
    const sequence = focusSequence + 1;
    setFocusSequence(sequence);
    setFocusRequest({ chargerId, sequence });
  }

  return (
    <div className="relative grid h-full min-h-0 grid-rows-[minmax(300px,44%)_minmax(320px,1fr)] overflow-hidden bg-[#090E0B] lg:block">
      <aside className="z-10 min-h-0 overflow-y-auto border-b border-line bg-[#0D120F] p-4 sm:p-5 lg:absolute lg:bottom-3 lg:left-3 lg:top-3 lg:w-[380px] lg:rounded-2xl lg:border lg:border-line lg:bg-[#0D120F]/95 lg:p-5 lg:shadow-2xl lg:backdrop-blur">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.2em] text-lime">EV SHARE · TRIP PLANNER</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight">Plan an EV trip</h1>
          </div>
          {route && <button type="button" className="secondary-button gap-1.5 px-3 py-2 text-xs" onClick={() => setRoute(null)}><Pencil size={13} />Edit trip</button>}
        </div>

        {!route ? (
          <div className="space-y-4">
            <div className="relative space-y-3">
              <label className="block text-[11px] font-semibold text-[#9BA79F]">From
                <select className="field mt-1.5 py-3" value={from} onChange={(event) => { setFrom(event.target.value); setError(""); }}>
                  <option value="gps">Use my current location</option>
                  {CITY_NAMES.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
              </label>
              <button type="button" aria-label="Swap start and destination" onClick={swapLocations} className="absolute right-2 top-[45px] z-10 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-[#131A16] text-lime hover:border-lime/40">
                <ArrowDownUp size={15} />
              </button>
              <label className="block text-[11px] font-semibold text-[#9BA79F]">To
                <select className="field mt-1.5 py-3" value={to} onChange={(event) => { setTo(event.target.value); setError(""); }}>
                  <option value="gps">Use my current location</option>
                  {CITY_NAMES.map((city) => <option key={city} value={city}>{city}</option>)}
                </select>
              </label>
              {from === "gps" && !userLocation && <button type="button" onClick={onRequestLocation} className="text-[11px] font-semibold text-sky-300 hover:text-sky-200">Enable current location</button>}
            </div>

            <label className="block text-[11px] font-semibold text-[#9BA79F]">Your EV
              <span className="relative mt-1.5 block">
                <Search size={15} className="absolute left-3 top-3.5 text-[#738078]" />
                <input className="field py-3 pl-9" aria-label="Searchable EV vehicle selector" list="pakistan-ev-models" value={vehicleSearch} onChange={(event) => chooseVehicle(event.target.value)} placeholder="Search vehicle models" />
                <datalist id="pakistan-ev-models">
                  {vehicleOptions.map((vehicle) => <option key={vehicle.id} value={vehicle.name} label={`${vehicle.year} · ${vehicle.realRangeKm} km · ${vehicle.connector}`} />)}
                </datalist>
              </span>
              <span className="mt-1.5 block text-[10px] text-[#829087]">
                {selectedVehicle
                  ? `${selectedVehicle.year} · ${selectedVehicle.realRangeKm} km rated · ${selectedVehicle.connector}`
                  : "Choose a vehicle from the suggestions"}
              </span>
            </label>

            <div className="rounded-xl border border-line bg-[#111713] p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Battery — Leaving with {batteryPercent}%</span>
                <BatteryCharging size={15} className="text-lime" />
              </div>
              <input className="mt-4 block w-full accent-lime" type="range" min="0" max="100" step="1" value={batteryPercent} onChange={(event) => setBatteryPercent(Number(event.target.value))} aria-label="Battery level when leaving" />
              <div className="mt-2 flex items-center justify-between text-[10px] text-[#829087]"><span>0%</span><span className="font-semibold text-lime">~{availableRangeKm} km highway range</span><span>100%</span></div>
            </div>

            {error && <p role="alert" className="rounded-lg border border-amber-300/20 bg-amber-300/[.05] p-2.5 text-xs leading-5 text-amber-200">{error}</p>}
            <button type="button" disabled={!selectedVehicle} onClick={() => buildRoute()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-4 py-3.5 text-sm font-bold text-[#07120A] transition hover:bg-lime/90 disabled:cursor-not-allowed disabled:opacity-50">
              <Route size={17} />Plan route
            </button>

            <section className="border-t border-line pt-4">
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[.15em] text-[#829087]">Popular routes</p>
              <div className="space-y-1.5">
                {POPULAR_ROUTES.map((popular) => (
                  <button key={popular.label} type="button" onClick={() => selectPopularRoute(popular)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition ${from === popular.from && to === popular.to ? "bg-lime/10 text-lime" : "text-[#B9C4BC] hover:bg-white/[.04]"}`}>
                    <span>{popular.label}</span><span className="font-semibold text-[#87948B]">{popular.distanceKm.toLocaleString()} km</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <TripDetails
            route={route}
            onEdit={() => setRoute(null)}
            onChargeTarget={selectChargeTarget}
            onFocusStop={focusStop}
          />
        )}
      </aside>

      <section className="relative min-h-0 bg-[#090E0B] lg:absolute lg:inset-0" aria-label="Live route map">
        <ChargerMap
          chargers={routeChargers}
          city=""
          zone=""
          onBook={onBook}
          onNavigate={onNavigate}
          userLocation={userLocation}
          plannedRoute={route}
          focusRequest={focusRequest}
          onUserLocationChange={onUserLocationChange}
          fullBleed
        />
        {route && <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-line bg-[#0B0F0E]/90 px-3 py-2 text-[10px] text-[#C2CCC5]"><Route size={13} className="text-lime" />{route.startLabel} → {route.destinationLabel} · {route.totalDistanceKm.toLocaleString()} km · {route.stops.length} stops</div>}
      </section>
    </div>
  );
}

function TripDetails({
  route,
  onEdit,
  onChargeTarget,
  onFocusStop
}: {
  route: EvPlannedRoute;
  onEdit: () => void;
  onChargeTarget: (chargerId: number, target: 50 | 70 | 90) => void;
  onFocusStop: (chargerId: number) => void;
}) {
  return (
    <div>
      <div className="mb-4 rounded-xl border border-lime/20 bg-gradient-to-br from-lime/[.12] to-[#111713] p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div><p className="text-[9px] font-bold tracking-[.16em] text-lime">TRIP OVERVIEW</p><p className="mt-1 text-xs font-semibold">{route.startLabel} → {route.destinationLabel}</p></div>
          <div className="text-right"><p className="text-[9px] text-[#829087]">TOTAL TRIP TIME</p><p className="text-sm font-bold text-white">{formatDuration(route.totalTripTimeMinutes)}</p></div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <TripMetric label="Distance" value={`${route.totalDistanceKm.toLocaleString()} km`} />
          <TripMetric label="Driving" value={formatDuration(route.drivingTimeMinutes)} />
          <TripMetric label="Arrive on" value={`${route.arrivalBatteryPercent}%`} />
          <TripMetric label="Stops" value={String(route.stops.length)} />
          <TripMetric label="Charging" value={formatDuration(route.totalChargingTimeMinutes)} />
          <TripMetric label="EV" value={`${route.vehicle.name} ${route.vehicle.year}`} />
        </div>
      </div>

      {!route.destinationReachableWithStops && <p role="status" className="mb-4 rounded-lg border border-amber-300/20 bg-amber-300/[.05] p-2.5 text-[10px] leading-4 text-amber-100">Listed chargers do not cover the full estimated range. Confirm additional live charging options before departure.</p>}

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold">Your Charging Plan</h2>
        <button type="button" onClick={onEdit} className="text-[10px] font-semibold text-lime hover:text-lime/80">Edit trip</button>
      </div>
      <div className="relative space-y-0 before:absolute before:bottom-5 before:left-[13px] before:top-5 before:w-px before:bg-[#29352D]">
        <TimelineLocation icon="start" title="Start" detail={route.startLabel} trailing={`Leave on ${route.startingBatteryPercent}%`} />
        {route.stops.map((stop, index) => (
          <div key={stop.charger.id}>
            <DriveLeg leg={route.drivingLegs[index]} />
            <section className="relative py-2 pl-9">
              <span className="absolute left-[5px] top-4 z-[1] flex h-[18px] w-[18px] items-center justify-center rounded-full border border-amber-300/40 bg-amber-300/15 text-amber-200"><Zap size={10} /></span>
              <div className="rounded-xl border border-amber-300/20 bg-[#141813] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-[.15em] text-amber-200">Stop {index + 1} · {stop.charger.power_kw} kW DC</p>
                    <h3 className="mt-1 text-xs font-bold leading-4">{stop.charger.title}</h3>
                    <p className="mt-1 text-[10px] text-[#929F96]">{stop.charger.zone}, {stop.charger.city} · Arrive on {stop.arrivalBatteryPercent}%</p>
                  </div>
                  <button type="button" onClick={() => onFocusStop(stop.charger.id)} className="shrink-0 rounded-lg border border-line px-2 py-1.5 text-[9px] font-semibold text-sky-300 hover:border-sky-400/40">View on map</button>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {stop.chargeOptions.map((option) => {
                    const recommended = option.targetPercent === 90;
                    const selected = stop.targetBatteryPercent === option.targetPercent;
                    return (
                      <button key={option.targetPercent} type="button" aria-pressed={selected} onClick={() => onChargeTarget(stop.charger.id, option.targetPercent)}
                        className={`rounded-lg border px-1 py-2 text-center transition ${selected ? "border-lime/45 bg-lime/10 text-lime" : "border-line bg-[#0E130F] text-[#AEB9B1] hover:border-[#536158]"}`}>
                        <span className="block text-[10px] font-bold">{option.targetPercent}%{recommended && <span className="ml-0.5 text-[7px]">RECOMMENDED</span>}</span>
                        <span className="mt-1 block text-[8px]">{option.chargeMinutes} min</span>
                        <span className="mt-0.5 block text-[8px] text-[#829087]">+{option.rangeAddedKm} km</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 flex items-center gap-1 text-[9px] text-[#829087]"><Clock3 size={10} />Charging estimate · PKR {stop.costPkr.toLocaleString()}</p>
              </div>
          </section>
          </div>
        ))}
        {route.drivingLegs[route.stops.length] && <DriveLeg leg={route.drivingLegs[route.stops.length]} />}
        <TimelineLocation icon="destination" title="Destination" detail={route.destinationLabel} trailing={`Arrive on ${route.arrivalBatteryPercent}%`} />
      </div>
      <p className="mt-3 text-[9px] leading-4 text-[#76837A]">Estimates use 0.82 highway efficiency, 90 km/h average speed and indicative tariffs. Verify station access and current conditions before travel.</p>
    </div>
  );
}

function TripMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-black/20 px-2 py-1.5"><p className="text-[8px] uppercase tracking-wide text-[#829087]">{label}</p><p className="mt-0.5 truncate text-[10px] font-bold text-white">{value}</p></div>;
}

function TimelineLocation({ icon, title, detail, trailing }: { icon: "start" | "destination"; title: string; detail: string; trailing: string }) {
  return (
    <div className="relative flex items-center gap-3 py-2 pl-9">
      <span className={`absolute left-[5px] z-[1] flex h-[18px] w-[18px] items-center justify-center rounded-full ${icon === "start" ? "bg-lime text-[#07120A]" : "border border-sky-300/40 bg-sky-300/10 text-sky-200"}`}>
        {icon === "start" ? <MapPin size={11} /> : <MapPin size={11} />}
      </span>
      <div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#829087]">{title}</p><p className="mt-0.5 truncate text-[11px] font-semibold">{detail}</p></div>
      <span className="text-[9px] font-semibold text-lime">{trailing}</span>
    </div>
  );
}

function DriveLeg({ leg }: { leg: DrivingLeg }) {
  return (
    <div className="relative py-1.5 pl-9">
      <div className="rounded-lg border border-line/70 bg-[#101511] px-2.5 py-2">
        <p className="text-[10px] font-semibold text-[#C5CEC8]">Drive {leg.distanceKm} km <span className="font-normal text-[#829087]">(~{formatDuration(leg.durationMinutes)}, {leg.departureBatteryPercent}% → {leg.arrivalBatteryPercent}%)</span></p>
      </div>
    </div>
  );
}
