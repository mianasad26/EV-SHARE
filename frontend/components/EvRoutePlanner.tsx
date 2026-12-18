"use client";

import { useMemo, useState } from "react";
import { ArrowDownUp, BatteryCharging, Clock3, ExternalLink, MapPin, Pencil, Plus, Route, Search, Zap } from "lucide-react";
import { PAKISTAN_CITIES, PAKISTAN_EV_MODELS, PAKISTAN_HIGHWAY_CORRIDORS } from "@/data/pakistanEvData";
import type { EvConnector, PakistanEvModel, PakistanHighwayWaypoint } from "@/data/pakistanEvData";
import type { Charger } from "@/lib/api";
import { distanceKm } from "@/lib/geo";
import type { Coordinates } from "@/lib/geo";

type ChargeTarget = 70 | 85 | 95;

type ChargeOption = {
  targetPercent: ChargeTarget;
  chargeMinutes: number;
  rangeToReserveKm: number;
  costPkr: number;
};

type PlannedChargingStop = {
  charger: Charger;
  routeProgressKm: number;
  arrivalBatteryPercent: number;
  targetBatteryPercent: ChargeTarget;
  departureBatteryPercent: number;
  chargeTimeMinutes: number;
  costPkr: number;
  chargeOptions: ChargeOption[];
};

type HighwayRouteSegment = {
  fromCityKey: string;
  toCityKey: string;
  fromLabel: string;
  toLabel: string;
  roadName: string;
  distanceKm: number;
  startProgressKm: number;
  endProgressKm: number;
  chargerHint?: string;
};

type DrivingLeg = {
  fromLabel: string;
  toLabel: string;
  roadName: string;
  distanceKm: number;
  durationMinutes: number;
  departureBatteryPercent: number;
  arrivalBatteryPercent: number;
};

type RouteTimelineItem =
  | { type: "drive"; id: string; leg: DrivingLeg }
  | { type: "charge"; id: string; stop: PlannedChargingStop };

type EvPlannedRoute = {
  start: Coordinates;
  destination: Coordinates;
  startCityKey: string | null;
  startLabel: string;
  destinationLabel: string;
  segments: HighwayRouteSegment[];
  timeline: RouteTimelineItem[];
  stops: PlannedChargingStop[];
  totalDistanceKm: number;
  drivingTimeMinutes: number;
  totalChargingTimeMinutes: number;
  totalTripTimeMinutes: number;
  startingBatteryPercent: number;
  arrivalBatteryPercent: number;
  destinationReachableWithStops: boolean;
  coverageWarning: string;
  vehicle: PakistanEvModel;
};

type HighwayEdge = {
  a: string;
  b: string;
  distanceKm: number;
  roadName: string;
  waypointA: PakistanHighwayWaypoint;
  waypointB: PakistanHighwayWaypoint;
};

type TraversedEdge = {
  edge: HighwayEdge;
  fromKey: string;
  toKey: string;
};

type ChargingCandidate = {
  charger: Charger;
  cityKey: string;
  cityLabel: string;
  progressKm: number;
};

const CITY_NAMES = Object.keys(PAKISTAN_CITIES);
const POPULAR_ROUTES = [
  { from: "Islamabad", to: "Lahore", distanceKm: 375, label: "Islamabad ↔ Lahore" },
  { from: "Lahore", to: "Karachi", distanceKm: 1_215, label: "Lahore → Karachi" },
  { from: "Islamabad", to: "Peshawar", distanceKm: 180, label: "Islamabad → Peshawar" },
  { from: "Lahore", to: "Murree", distanceKm: 440, label: "Lahore → Murree" }
];
const CHARGE_TARGETS: ChargeTarget[] = [70, 85, 95];
const AVERAGE_HIGHWAY_SPEED_KMH = 90;
const HIGHWAY_EFFICIENCY = 0.72;
const RESERVE_BATTERY_PERCENT = 20;
const CUSTOM_EV_STORAGE_KEY = "evshare.customVehicles.v1";
const CITY_EV_BRANDS = new Set(["Alektra", "Honri", "Inverex", "GuGo", "JMEV", "Dongfeng"]);
const VEHICLE_BRAND_FILTERS = ["All", "BYD", "MG", "Deepal", "Kia", "Hyundai", "Audi", "BMW", "Tesla", "City EVs"];

function isPakistanEvModel(value: unknown): value is PakistanEvModel {
  if (!value || typeof value !== "object") return false;
  const model = value as Partial<PakistanEvModel>;
  return typeof model.id === "string"
    && typeof model.brand === "string"
    && typeof model.name === "string"
    && typeof model.batteryKwh === "number" && model.batteryKwh > 0
    && typeof model.realRangeKm === "number" && model.realRangeKm > 0
    && typeof model.maxDcKw === "number" && model.maxDcKw > 0
    && (model.connector === "CCS2" || model.connector === "Type 2" || model.connector === "GB/T");
}

function readCustomVehicleStorage(): { vehicles: PakistanEvModel[]; message: string } {
  if (typeof window === "undefined") return { vehicles: [], message: "" };
  try {
    const savedVehicles = window.localStorage.getItem(CUSTOM_EV_STORAGE_KEY);
    if (!savedVehicles) return { vehicles: [], message: "" };
    const parsed: unknown = JSON.parse(savedVehicles);
    if (!Array.isArray(parsed) || !parsed.every(isPakistanEvModel)) {
      throw new Error("Saved custom EV data has an invalid format.");
    }
    return { vehicles: parsed, message: "" };
  } catch (reason) {
    return {
      vehicles: [],
      message: reason instanceof Error
        ? `${reason.message} Custom EVs could not be loaded.`
        : "Custom EVs could not be loaded from this browser."
    };
  }
}

function getHighwayEdges(): HighwayEdge[] {
  return PAKISTAN_HIGHWAY_CORRIDORS.flatMap(({ waypoints }) =>
    waypoints.slice(1).map((waypoint, index) => {
      const previous = waypoints[index];
      return {
        a: previous.cityKey,
        b: waypoint.cityKey,
        distanceKm: waypoint.distanceKm - previous.distanceKm,
        roadName: waypoint.roadName,
        waypointA: previous,
        waypointB: waypoint
      };
    })
  );
}

const HIGHWAY_EDGES = getHighwayEdges();
const NETWORK_CITY_KEYS = new Set(HIGHWAY_EDGES.flatMap(({ a, b }) => [a, b]));

function nearestNetworkCity(coordinates: Coordinates): string {
  return [...NETWORK_CITY_KEYS]
    .filter((city) => PAKISTAN_CITIES[city])
    .sort((left, right) =>
      distanceKm(coordinates, PAKISTAN_CITIES[left]) - distanceKm(coordinates, PAKISTAN_CITIES[right])
    )[0] ?? "Lahore";
}

function findNetworkPath(startKey: string, destinationKey: string): TraversedEdge[] {
  if (startKey === destinationKey) return [];
  const distances = new Map<string, number>([...NETWORK_CITY_KEYS].map((city) => [city, Number.POSITIVE_INFINITY]));
  const previous = new Map<string, { city: string; edge: HighwayEdge }>();
  const unvisited = new Set(NETWORK_CITY_KEYS);
  distances.set(startKey, 0);

  while (unvisited.size) {
    let current: string | null = null;
    for (const city of unvisited) {
      if (current === null || (distances.get(city) ?? Infinity) < (distances.get(current) ?? Infinity)) current = city;
    }
    if (current === null || !Number.isFinite(distances.get(current)) || current === destinationKey) break;
    unvisited.delete(current);

    for (const edge of HIGHWAY_EDGES) {
      const next = edge.a === current ? edge.b : edge.b === current ? edge.a : null;
      if (!next || !unvisited.has(next)) continue;
      const nextDistance = (distances.get(current) ?? Infinity) + edge.distanceKm;
      if (nextDistance < (distances.get(next) ?? Infinity)) {
        distances.set(next, nextDistance);
        previous.set(next, { city: current, edge });
      }
    }
  }

  const path: TraversedEdge[] = [];
  let current = destinationKey;
  while (current !== startKey) {
    const previousStep = previous.get(current);
    if (!previousStep) return [];
    path.unshift({ edge: previousStep.edge, fromKey: previousStep.city, toKey: current });
    current = previousStep.city;
  }
  return path;
}

function buildHighwayRoute(
  fromKey: string | null,
  toKey: string,
  start: Coordinates,
  destination: Coordinates,
  startLabel: string,
  destinationLabel: string
): HighwayRouteSegment[] {
  const startHubKey = fromKey && NETWORK_CITY_KEYS.has(fromKey) ? fromKey : nearestNetworkCity(start);
  const destinationHubKey = NETWORK_CITY_KEYS.has(toKey) ? toKey : nearestNetworkCity(destination);
  const segments: HighwayRouteSegment[] = [];
  let progressKm = 0;

  function addSegment(
    segmentFromKey: string,
    segmentToKey: string,
    segmentFromLabel: string,
    segmentToLabel: string,
    roadName: string,
    distance: number,
    chargerHint?: string
  ) {
    const distanceKmValue = Math.max(0, Math.round(distance));
    if (distanceKmValue === 0) return;
    segments.push({
      fromCityKey: segmentFromKey,
      toCityKey: segmentToKey,
      fromLabel: segmentFromLabel,
      toLabel: segmentToLabel,
      roadName,
      distanceKm: distanceKmValue,
      startProgressKm: progressKm,
      endProgressKm: progressKm + distanceKmValue,
      ...(chargerHint ? { chargerHint } : {})
    });
    progressKm += distanceKmValue;
  }

  if (startHubKey !== fromKey) {
    const hubCoordinates = PAKISTAN_CITIES[startHubKey];
    if (hubCoordinates) {
      addSegment(
        fromKey ?? "gps",
        startHubKey,
        startLabel,
        startHubKey,
        "Local connector roads",
        distanceKm(start, hubCoordinates) * 1.22
      );
    }
  }

  const path = findNetworkPath(startHubKey, destinationHubKey);
  for (const { edge, fromKey: segmentFromKey, toKey: segmentToKey } of path) {
    const forward = edge.a === segmentFromKey;
    const fromWaypoint = forward ? edge.waypointA : edge.waypointB;
    const toWaypoint = forward ? edge.waypointB : edge.waypointA;
    addSegment(
      segmentFromKey,
      segmentToKey,
      fromWaypoint.label,
      toWaypoint.label,
      edge.roadName,
      edge.distanceKm,
      toWaypoint.chargerHint
    );
  }

  if (destinationHubKey !== toKey) {
    const hubCoordinates = PAKISTAN_CITIES[destinationHubKey];
    if (hubCoordinates) {
      addSegment(
        destinationHubKey,
        toKey,
        destinationHubKey,
        destinationLabel,
        "Local connector roads",
        distanceKm(hubCoordinates, destination) * 1.22
      );
    }
  }

  if (!segments.length && startLabel !== destinationLabel) {
    addSegment(
      fromKey ?? "gps",
      toKey,
      startLabel,
      destinationLabel,
      "Local connector roads",
      distanceKm(start, destination) * 1.22
    );
  }
  return segments;
}

function connectorMatches(charger: Charger, vehicle: PakistanEvModel) {
  return (
    charger.connector_type === vehicle.connector ||
    (vehicle.connector === "CCS2" && charger.connector_type === "Type 2") ||
    (vehicle.connector === "Type 2" && charger.connector_type === "CCS2")
  );
}

function distanceToSegmentKm(
  point: Coordinates,
  segStart: Coordinates,
  segEnd: Coordinates
): { perpendicularKm: number; fractionAlong: number } {
  const [pLat, pLng] = point;
  const [aLat, aLng] = segStart;
  const [bLat, bLng] = segEnd;
  const dLat = bLat - aLat;
  const dLng = bLng - aLng;
  const lengthSq = dLat * dLat + dLng * dLng;
  const t = lengthSq === 0
    ? 0
    : Math.max(0, Math.min(1, ((pLat - aLat) * dLat + (pLng - aLng) * dLng) / lengthSq));
  const closest: Coordinates = [aLat + t * dLat, aLng + t * dLng];
  return {
    perpendicularKm: distanceKm(point, closest),
    fractionAlong: t
  };
}

function routeChargingCandidates(
  segments: HighwayRouteSegment[],
  chargers: Charger[],
  vehicle: PakistanEvModel,
  start: Coordinates,
  destination: Coordinates
): ChargingCandidate[] {
  const publicChargers = chargers.filter(
    (charger) => charger.listingType === "public" && connectorMatches(charger, vehicle)
  );

  // Build ordered coordinate polyline from Start -> all highway waypoints -> Destination
  const polyline: { coords: Coordinates; progressKm: number; label: string; cityKey: string }[] = [
    { coords: start, progressKm: 0, label: segments[0]?.fromLabel ?? "Start", cityKey: segments[0]?.fromCityKey ?? "start" }
  ];
  for (const seg of segments) {
    const hubCoords = PAKISTAN_CITIES[seg.toCityKey];
    if (hubCoords) {
      polyline.push({
        coords: hubCoords,
        progressKm: seg.endProgressKm,
        label: seg.toLabel,
        cityKey: seg.toCityKey
      });
    }
  }
  const totalKm = segments.at(-1)?.endProgressKm ?? Math.round(distanceKm(start, destination) * 1.22);
  if (
    polyline.length === 1 ||
    distanceKm(polyline[polyline.length - 1].coords, destination) > 5
  ) {
    polyline.push({
      coords: destination,
      progressKm: totalKm,
      label: segments.at(-1)?.toLabel ?? "Destination",
      cityKey: segments.at(-1)?.toCityKey ?? "dest"
    });
  }

  const candidates: ChargingCandidate[] = [];

  for (const charger of publicChargers) {
    const chargerCoords: Coordinates = [charger.latitude, charger.longitude];
    let bestPerpKm = Number.POSITIVE_INFINITY;
    let bestProgressKm = 0;
    let bestCityKey = charger.city;
    let bestLabel = charger.city;

    for (let i = 0; i < polyline.length - 1; i += 1) {
      const a = polyline[i];
      const b = polyline[i + 1];
      const { perpendicularKm, fractionAlong } = distanceToSegmentKm(chargerCoords, a.coords, b.coords);
      if (perpendicularKm < bestPerpKm) {
        bestPerpKm = perpendicularKm;
        bestProgressKm = Math.round(a.progressKm + fractionAlong * (b.progressKm - a.progressKm));
        bestCityKey = fractionAlong > 0.5 ? b.cityKey : a.cityKey;
        bestLabel = charger.city || (fractionAlong > 0.5 ? b.label : a.label);
      }
    }

    if (bestPerpKm <= 40 && bestProgressKm > 5 && bestProgressKm < totalKm - 5) {
      candidates.push({
        charger,
        cityKey: bestCityKey,
        cityLabel: bestLabel,
        progressKm: bestProgressKm
      });
    }
  }

  // Deduplicate chargers that are within 8 km of each other, keeping the highest kW charger
  const sorted = candidates.sort((a, b) => a.progressKm - b.progressKm || b.charger.power_kw - a.charger.power_kw);
  const filtered: ChargingCandidate[] = [];
  for (const item of sorted) {
    const prev = filtered.at(-1);
    if (prev && Math.abs(item.progressKm - prev.progressKm) < 8) {
      if (item.charger.power_kw > prev.charger.power_kw) {
        filtered[filtered.length - 1] = item;
      }
      continue;
    }
    filtered.push(item);
  }

  return filtered;
}

function preTripChargingCandidate(
  chargers: Charger[],
  vehicle: PakistanEvModel,
  startCityKey: string | null,
  start: Coordinates
): ChargingCandidate | null {
  const publicChargers = chargers
    .filter((charger) => charger.listingType === "public" && connectorMatches(charger, vehicle))
    .map((charger) => ({
      charger,
      distance: distanceKm(start, [charger.latitude, charger.longitude])
    }))
    .filter(({ distance, charger }) => (startCityKey ? charger.city === startCityKey : distance <= 25))
    .sort((left, right) => left.distance - right.distance);
  const closest = publicChargers[0];
  if (!closest) return null;
  return {
    charger: closest.charger,
    cityKey: startCityKey ?? "gps",
    cityLabel: startCityKey ?? "Current location",
    progressKm: 0
  };
}

function safeLegKm(realRangeKm: number, batteryPercent: number) {
  return Math.max(35, Math.round(realRangeKm * ((batteryPercent - RESERVE_BATTERY_PERCENT) / 100) * HIGHWAY_EFFICIENCY));
}

function chargeOptions(
  charger: Charger,
  vehicle: PakistanEvModel,
  arrivalBatteryPercent: number
): ChargeOption[] {
  const usablePowerKw = Math.max(1, Math.min(charger.power_kw, vehicle.maxDcKw));
  return CHARGE_TARGETS.map((targetPercent) => {
    const energyKwh = Math.max(0, ((targetPercent - arrivalBatteryPercent) / 100) * vehicle.batteryKwh);
    return {
      targetPercent,
      chargeMinutes: Math.ceil((energyKwh / usablePowerKw / 0.9) * 60),
      rangeToReserveKm: Math.round(vehicle.realRangeKm * ((targetPercent - RESERVE_BATTERY_PERCENT) / 100) * HIGHWAY_EFFICIENCY),
      costPkr: Math.round(energyKwh * charger.price_per_kwh)
    };
  });
}

function planHighwayTrip(
  segments: HighwayRouteSegment[],
  chargers: Charger[],
  start: Coordinates,
  destination: Coordinates,
  startCityKey: string | null,
  startLabel: string,
  destinationLabel: string,
  vehicle: PakistanEvModel,
  startingBatteryPercent: number,
  targetSelections: Record<number, ChargeTarget>
): EvPlannedRoute {
  const totalDistanceKm = segments.reduce((total, segment) => total + segment.distanceKm, 0);
 const candidates = routeChargingCandidates(segments, chargers, vehicle, start, destination);
  const timeline: RouteTimelineItem[] = [];
  const stops: PlannedChargingStop[] = [];
  let currentProgressKm = 0;
  let currentBatteryPercent = startingBatteryPercent;
  let coverageWarning = "";

  function appendDrivingLegs(targetProgressKm: number, rangeLimit = false) {
    let cursor = currentProgressKm;
    for (const segment of segments) {
      const overlapStart = Math.max(cursor, segment.startProgressKm);
      const overlapEnd = Math.min(targetProgressKm, segment.endProgressKm);
      if (overlapEnd <= overlapStart) continue;
      const distance = overlapEnd - overlapStart;
      const departureBatteryPercent = currentBatteryPercent;
      const consumedPercent = (distance / (vehicle.realRangeKm * HIGHWAY_EFFICIENCY)) * 100;
      currentBatteryPercent = Math.max(
        RESERVE_BATTERY_PERCENT,
        Math.floor(currentBatteryPercent - consumedPercent + Number.EPSILON)
      );
      const reachesHub = Math.abs(overlapEnd - segment.endProgressKm) < 0.01;
      const leg: DrivingLeg = {
        fromLabel: Math.abs(overlapStart - segment.startProgressKm) < 0.01 ? segment.fromLabel : `Along ${segment.roadName}`,
        toLabel:
          rangeLimit && Math.abs(overlapEnd - targetProgressKm) < 0.01
            ? "Safe-range limit"
            : reachesHub
              ? segment.toLabel
              : `Along ${segment.roadName}`,
        roadName: segment.roadName,
        distanceKm: Math.round(distance),
        durationMinutes: Math.round((distance / AVERAGE_HIGHWAY_SPEED_KMH) * 60),
        departureBatteryPercent: Math.round(departureBatteryPercent),
        arrivalBatteryPercent: Math.round(currentBatteryPercent)
      };
      timeline.push({ type: "drive", id: `${timeline.length}-drive`, leg });
      cursor = overlapEnd;
    }
    currentProgressKm = targetProgressKm;
  }

  function appendChargingStop(candidate: ChargingCandidate) {
    const options = chargeOptions(candidate.charger, vehicle, currentBatteryPercent);
    const targetPercent = targetSelections[candidate.charger.id] ?? 85;
    const selectedOption = options.find((option) => option.targetPercent === targetPercent) ?? options[1];
    const stop: PlannedChargingStop = {
      charger: candidate.charger,
      routeProgressKm: candidate.progressKm,
      arrivalBatteryPercent: currentBatteryPercent,
      targetBatteryPercent: targetPercent,
      departureBatteryPercent: Math.max(currentBatteryPercent, targetPercent),
      chargeTimeMinutes: selectedOption.chargeMinutes,
      costPkr: selectedOption.costPkr,
      chargeOptions: options
    };
    stops.push(stop);
    timeline.push({ type: "charge", id: `${timeline.length}-charge`, stop });
    currentBatteryPercent = stop.departureBatteryPercent;
  }

  if (startingBatteryPercent <= 25) {
    const preTripCandidate = preTripChargingCandidate(chargers, vehicle, startCityKey, start);
    if (preTripCandidate) {
      appendChargingStop(preTripCandidate);
    } else {
      const actualReserveReachKm = Math.max(
        0,
        Math.floor(vehicle.realRangeKm * ((currentBatteryPercent - RESERVE_BATTERY_PERCENT) / 100) * HIGHWAY_EFFICIENCY)
      );
      const earlyStop = candidates.find(
        (candidate) => candidate.progressKm >= 20 && candidate.progressKm <= 55 && candidate.progressKm <= actualReserveReachKm
      );
      if (earlyStop) {
        appendDrivingLegs(earlyStop.progressKm);
        appendChargingStop(earlyStop);
        candidates.splice(candidates.indexOf(earlyStop), 1);
      } else {
        coverageWarning = `With ${startingBatteryPercent}% battery, charge before entering the highway. No compatible public station is reachable within the first 50 km while keeping the ${RESERVE_BATTERY_PERCENT}% reserve.`;
      }
    }
  }

  const remainingCandidates = candidates.filter((candidate) => candidate.progressKm > currentProgressKm + 0.5);
  let reachedDestination = false;
  for (let iteration = 0; iteration < 32 && currentProgressKm < totalDistanceKm; iteration += 1) {
    const remainingDistanceKm = totalDistanceKm - currentProgressKm;
    const formulaSafeLegKm = safeLegKm(vehicle.realRangeKm, currentBatteryPercent);
    const distanceToReserveKm = Math.max(
      0,
      Math.floor(vehicle.realRangeKm * ((currentBatteryPercent - RESERVE_BATTERY_PERCENT) / 100) * HIGHWAY_EFFICIENCY)
    );
    const maximumLegKm = Math.min(formulaSafeLegKm, distanceToReserveKm);

    if (remainingDistanceKm <= maximumLegKm) {
      appendDrivingLegs(totalDistanceKm);
      reachedDestination = true;
      break;
    }

    const nextStop = remainingCandidates
      .filter(
        (candidate) =>
          candidate.progressKm > currentProgressKm + 0.5 && candidate.progressKm - currentProgressKm <= maximumLegKm
      )
      .at(-1);
    if (nextStop) {
      appendDrivingLegs(nextStop.progressKm);
      appendChargingStop(nextStop);
      remainingCandidates.splice(remainingCandidates.indexOf(nextStop), 1);
      continue;
    }

    const safeLimit = Math.min(totalDistanceKm, currentProgressKm + maximumLegKm);
    if (safeLimit > currentProgressKm) appendDrivingLegs(safeLimit, true);
    const nextStation = remainingCandidates.find((candidate) => candidate.progressKm > currentProgressKm);
    const distanceToStation = nextStation
      ? Math.round(nextStation.progressKm - currentProgressKm)
      : Math.round(totalDistanceKm - currentProgressKm);
    coverageWarning = nextStation
      ? `Route gap: the next public charger (${nextStation.charger.title}) is ${distanceToStation} km ahead, beyond your EV's ${maximumLegKm} km safe range.`
      : `Route gap: no public chargers are listed along the remaining ${distanceToStation} km stretch to ${destinationLabel} (vehicle safe range: ${maximumLegKm} km).`;
    break;
  }

  const fullTripDrivingMinutes = Math.round((totalDistanceKm / AVERAGE_HIGHWAY_SPEED_KMH) * 60);
  const totalChargingTimeMinutes = stops.reduce((total, stop) => total + stop.chargeTimeMinutes, 0);
  return {
    start,
    destination,
    startCityKey,
    startLabel,
    destinationLabel,
    segments,
    timeline,
    stops,
    totalDistanceKm,
    drivingTimeMinutes: fullTripDrivingMinutes,
    totalChargingTimeMinutes,
    totalTripTimeMinutes: fullTripDrivingMinutes + totalChargingTimeMinutes,
    startingBatteryPercent,
    arrivalBatteryPercent: currentBatteryPercent,
    destinationReachableWithStops: reachedDestination && !coverageWarning,
    coverageWarning,
    vehicle
  };
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes} min`;
}

function googleMapsRouteUrl(route: EvPlannedRoute) {
  const params = new URLSearchParams({
    api: "1",
    origin: `${route.start[0]},${route.start[1]}`,
    destination: `${route.destination[0]},${route.destination[1]}`,
    travelmode: "driving"
  });
  if (route.stops.length) {
    params.set("waypoints", route.stops.map(({ charger }) => `${charger.latitude},${charger.longitude}`).join("|"));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function EvRoutePlanner({
  chargers,
  userLocation,
  onRequestLocation
}: {
  chargers: Charger[];
  userLocation: Coordinates | null;
  onRequestLocation: () => void;
  onUserLocationChange?: (location: Coordinates | null) => void;
  onBook?: (charger: Charger) => void;
  onNavigate?: (charger: Charger) => void;
}) {
  const [from, setFrom] = useState("gps");
  const [to, setTo] = useState("Islamabad");
  const [vehicleId, setVehicleId] = useState(PAKISTAN_EV_MODELS[0].id);
  const [vehicleSearch, setVehicleSearch] = useState(PAKISTAN_EV_MODELS[0].name);
  const [savedVehicleStorage] = useState(readCustomVehicleStorage);
  const [customVehicles, setCustomVehicles] = useState<PakistanEvModel[]>(savedVehicleStorage.vehicles);
  const [vehicleBrandFilter, setVehicleBrandFilter] = useState("All");
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  const [showCustomVehicleForm, setShowCustomVehicleForm] = useState(false);
  const [customVehicleMessage, setCustomVehicleMessage] = useState(savedVehicleStorage.message);
  const [customVehicleForm, setCustomVehicleForm] = useState({
    brand: "",
    name: "",
    batteryKwh: "",
    realRangeKm: "",
    maxDcKw: "50",
    connector: "CCS2" as EvConnector
  });
  const [batteryPercent, setBatteryPercent] = useState(80);
  const [targetSelections, setTargetSelections] = useState<Record<number, ChargeTarget>>({});
  const [route, setRoute] = useState<EvPlannedRoute | null>(null);
  const [error, setError] = useState("");
  const [vehicleCatalog] = useState(() => [...PAKISTAN_EV_MODELS]);
  const allVehicles = useMemo(() => [...vehicleCatalog, ...customVehicles], [vehicleCatalog, customVehicles]);
  const selectedVehicle = allVehicles.find((vehicle) => vehicle.id === vehicleId) ?? null;
  const vehicleOptions = useMemo(() => allVehicles.filter((vehicle) => {
    const matchesBrand = vehicleBrandFilter === "All"
      || (vehicleBrandFilter === "City EVs" ? CITY_EV_BRANDS.has(vehicle.brand) : vehicle.brand === vehicleBrandFilter);
    return matchesBrand && `${vehicle.name} ${vehicle.brand} ${vehicle.year}`.toLowerCase().includes(vehicleSearch.toLowerCase());
  }), [allVehicles, vehicleBrandFilter, vehicleSearch]);
  const safeStartingRangeKm = selectedVehicle
    ? Math.max(0, Math.floor(selectedVehicle.realRangeKm * ((batteryPercent - RESERVE_BATTERY_PERCENT) / 100) * HIGHWAY_EFFICIENCY))
    : 0;

  function getCurrentCoordinates(location: string): Coordinates | null {
    if (location === "gps") return userLocation;
    return PAKISTAN_CITIES[location] ?? null;
  }

  function calculateSelectedRoute(targets = targetSelections) {
    setError("");
    if (!selectedVehicle) {
      setError("Select an EV from the vehicle suggestions.");
      return null;
    }
    const start = getCurrentCoordinates(from);
    const destination = getCurrentCoordinates(to);
    if (!start || !destination) {
      setError("Allow location access to plan from or to your current location.");
      onRequestLocation();
      return null;
    }
    if (from !== "gps" && from === to) {
      setError("Choose a destination different from the start city.");
      return null;
    }
    const startCityKey = from === "gps" ? null : from;
    const startLabel = from === "gps" ? "Current GPS Location" : from;
    const destinationLabel = to === "gps" ? "Current GPS Location" : to;
    const segments = buildHighwayRoute(startCityKey, to === "gps" ? nearestNetworkCity(destination) : to, start, destination, startLabel, destinationLabel);
    const plannedRoute = planHighwayTrip(
      segments,
      chargers,
      start,
      destination,
      startCityKey,
      startLabel,
      destinationLabel,
      selectedVehicle,
      batteryPercent,
      targets
    );
    setRoute(plannedRoute);
    return plannedRoute;
  }

  function selectPopularRoute(popular: (typeof POPULAR_ROUTES)[number]) {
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
    const match = allVehicles.find((vehicle) => vehicle.name.toLowerCase() === value.toLowerCase());
    setVehicleId(match?.id ?? "");
  }

  function selectChargeTarget(chargerId: number, target: ChargeTarget) {
    const nextTargets = { ...targetSelections, [chargerId]: target };
    setTargetSelections(nextTargets);
    calculateSelectedRoute(nextTargets);
  }

  function saveCustomVehicle() {
    const brand = customVehicleForm.brand.trim();
    const name = customVehicleForm.name.trim();
    const batteryKwh = Number(customVehicleForm.batteryKwh);
    const realRangeKm = Number(customVehicleForm.realRangeKm);
    const maxDcKw = Number(customVehicleForm.maxDcKw);
    if (!brand || !name || !Number.isFinite(batteryKwh) || batteryKwh <= 0
      || !Number.isFinite(realRangeKm) || realRangeKm <= 0
      || !Number.isFinite(maxDcKw) || maxDcKw <= 0) {
      setCustomVehicleMessage("Enter a brand, model, and positive battery, range, and charging-power values.");
      return;
    }
    const baseId = `custom-${`${brand}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    let id = baseId;
    let suffix = 2;
    while (allVehicles.some((vehicle) => vehicle.id === id)) id = `${baseId}-${suffix++}`;
    const vehicle: PakistanEvModel = {
      id,
      brand,
      name: `${brand} ${name}`,
      year: new Date().getFullYear(),
      batteryKwh,
      realRangeKm,
      maxDcKw,
      connector: customVehicleForm.connector
    };
    const nextVehicles = [...customVehicles, vehicle];
    setCustomVehicles(nextVehicles);
    try {
      window.localStorage.setItem(CUSTOM_EV_STORAGE_KEY, JSON.stringify(nextVehicles));
      setCustomVehicleMessage("");
    } catch {
      setCustomVehicleMessage("This EV is available for this session, but could not be saved in local storage.");
    }
    setVehicleId(vehicle.id);
    setVehicleSearch(vehicle.name);
    setVehicleDropdownOpen(false);
    setShowCustomVehicleForm(false);
    setCustomVehicleForm({ brand: "", name: "", batteryKwh: "", realRangeKm: "", maxDcKw: "50", connector: "CCS2" });
  }

  function resetRoute() {
    setRoute(null);
    setError("");
  }

  return (
    <div className="grid h-full min-h-0 w-full grid-cols-1 gap-4 overflow-y-auto p-4 pb-24 sm:p-6 md:pb-6 lg:grid-cols-[minmax(330px,0.82fr)_minmax(0,1.5fr)] lg:gap-6 lg:overflow-hidden lg:p-7">
      <aside className="min-w-0 lg:overflow-y-auto lg:pr-1">
        <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
          <div className="mb-5">
            <p className="text-[10px] font-bold tracking-[.2em] text-lime">EV SHARE · SMART ROUTING</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight">Plan an EV trip</h1>
            <p className="mt-1 text-[11px] leading-5 text-[#829087]">Plan safe highway legs with a 20% battery reserve.</p>
          </div>

          <div className="relative space-y-3">
            <label className="block text-[11px] font-semibold text-[#9BA79F]">From
              <select className="field mt-1.5 py-3" value={from} onChange={(event) => { setFrom(event.target.value); setError(""); }}>
                <option value="gps">Use my current location</option>
                {CITY_NAMES.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Swap start and destination" onClick={swapLocations} className="absolute right-2 top-[45px] z-10 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel text-lime hover:border-lime/50">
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

          <section className="mt-4 text-[11px] font-semibold text-[#9BA79F]" aria-label="EV vehicle selector">
            <label htmlFor="ev-model-search">Your EV</label>
            <span className="relative mt-1.5 block">
              <Search size={15} className="absolute left-3 top-3.5 text-[#738078]" />
              <input id="ev-model-search" className="field py-3 pl-9" aria-label="Searchable EV vehicle selector" role="combobox" aria-expanded={vehicleDropdownOpen} aria-controls="ev-model-options" value={vehicleSearch} onFocus={() => setVehicleDropdownOpen(true)} onChange={(event) => chooseVehicle(event.target.value)} placeholder="Search vehicle models" />
            </span>
            <span className="mt-1.5 block text-[10px] text-[#829087]">
              {selectedVehicle
                ? `${selectedVehicle.year} · ${selectedVehicle.batteryKwh} kWh · ${selectedVehicle.realRangeKm} km rated · ${selectedVehicle.connector}`
                : "Choose a vehicle from the list"}
            </span>
            {vehicleDropdownOpen && (
              <div id="ev-model-options" className="mt-2 rounded-xl border border-line bg-[var(--ev-field-bg)] p-2">
                <div className="mb-2 flex flex-wrap gap-1">
                  {VEHICLE_BRAND_FILTERS.map((filter) => (
                    <button key={filter} type="button" aria-pressed={vehicleBrandFilter === filter} onClick={() => { setVehicleBrandFilter(filter); setVehicleSearch(""); }}
                      className={`rounded-full border px-2 py-1 text-[9px] ${vehicleBrandFilter === filter ? "border-lime/40 bg-lime/10 text-lime" : "border-line text-[#8F9C94] hover:text-white"}`}>
                      {filter}
                    </button>
                  ))}
                </div>
                <div className="max-h-40 overflow-y-auto" role="listbox" aria-label="EV models">
                  {vehicleOptions.map((vehicle) => (
                    <button key={vehicle.id} type="button" role="option" aria-selected={vehicle.id === vehicleId}
                      onClick={() => { setVehicleId(vehicle.id); setVehicleSearch(vehicle.name); setVehicleDropdownOpen(false); }}
                      className="block w-full rounded-lg px-2 py-2 text-left hover:bg-white/[.05]">
                      <span className="block text-[10px] font-bold text-white">{vehicle.name}</span>
                      <span className="mt-0.5 block text-[9px] text-[#829087]">{vehicle.year} · {vehicle.batteryKwh} kWh · {vehicle.realRangeKm} km · {vehicle.connector}</span>
                    </button>
                  ))}
                  {!vehicleOptions.length && <p className="p-2 text-[10px] text-[#829087]">No models match this filter.</p>}
                </div>
                <button type="button" onClick={() => { setShowCustomVehicleForm((open) => !open); setCustomVehicleMessage(""); }}
                  className="mt-2 flex w-full items-center gap-1.5 border-t border-line pt-2 text-left text-[10px] font-bold text-lime hover:text-[#B8E600]">
                  <Plus size={13} />Add Custom EV
                </button>
                {showCustomVehicleForm && (
                  <div className="mt-2 space-y-2 border-t border-line pt-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[9px] text-[#9BA79F]">Car brand
                        <input className="field mt-1 py-2 text-[10px]" value={customVehicleForm.brand} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, brand: event.target.value }))} placeholder="Brand" />
                      </label>
                      <label className="text-[9px] text-[#9BA79F]">Model
                        <input className="field mt-1 py-2 text-[10px]" value={customVehicleForm.name} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, name: event.target.value }))} placeholder="Model" />
                      </label>
                      <label className="text-[9px] text-[#9BA79F]">Battery (kWh)
                        <input className="field mt-1 py-2 text-[10px]" type="number" min="1" step="0.1" value={customVehicleForm.batteryKwh} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, batteryKwh: event.target.value }))} />
                      </label>
                      <label className="text-[9px] text-[#9BA79F]">Rated range (km)
                        <input className="field mt-1 py-2 text-[10px]" type="number" min="1" step="1" value={customVehicleForm.realRangeKm} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, realRangeKm: event.target.value }))} />
                      </label>
                      <label className="text-[9px] text-[#9BA79F]">Max DC (kW)
                        <input className="field mt-1 py-2 text-[10px]" type="number" min="1" step="1" value={customVehicleForm.maxDcKw} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, maxDcKw: event.target.value }))} />
                      </label>
                      <label className="text-[9px] text-[#9BA79F]">Connector
                       <select className="field mt-1 py-2 text-[10px]" value={customVehicleForm.connector} onChange={(event) => setCustomVehicleForm((form) => ({ ...form, connector: event.target.value as EvConnector }))}>
                          <option>CCS2</option><option>Type 2</option><option>GB/T</option>
                        </select>
                      </label>
                    </div>
                    <button type="button" onClick={saveCustomVehicle} className="flex w-full items-center justify-center gap-1 rounded-lg bg-[#D4F936] px-3 py-2 text-[10px] font-bold text-[#0A0B0A] hover:bg-[#B8E600]"><Plus size={13} />Save Custom EV</button>
                  </div>
                )}
                {customVehicleMessage && <p role="status" className="mt-2 text-[9px] leading-4 text-amber-200">{customVehicleMessage}</p>}
              </div>
            )}
          </section>

          <div className="mt-4 rounded-xl border border-line bg-[var(--ev-field-bg)] p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Battery — Leaving with {batteryPercent}%</span>
              <BatteryCharging size={15} className="text-lime" />
            </div>
            <input className="mt-4 block w-full accent-lime" type="range" min="0" max="100" step="1" value={batteryPercent} onChange={(event) => setBatteryPercent(Number(event.target.value))} aria-label="Battery level when leaving" />
            <div className="mt-2 flex items-center justify-between text-[10px] text-[#829087]">
              <span>0%</span><span className="rounded-full border border-lime/30 bg-lime/10 px-2 py-0.5 font-semibold text-lime">~{safeStartingRangeKm} km to 20% reserve</span><span>100%</span>
            </div>
            <p className="mt-2 text-[9px] leading-4 text-[#76837A]">Highway estimate uses 72% of rated range at 110 km/h with A/C. Route legs preserve a 20% battery reserve.</p>
          </div>

          {error && <p role="alert" className="mt-3 rounded-lg border border-amber-300/20 bg-amber-300/[.05] p-2.5 text-xs leading-5 text-amber-200">{error}</p>}
          <button type="button" disabled={!selectedVehicle} onClick={() => calculateSelectedRoute()} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4F936] px-4 py-3.5 text-sm font-bold text-[#0A0B0A] transition hover:bg-[#B8E600] disabled:cursor-not-allowed disabled:opacity-50">
            <Route size={17} />Plan Route
          </button>

          <section className="mt-5 border-t border-line pt-4">
            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[.15em] text-[#829087]">Popular routes</p>
            <div className="space-y-1.5">
              {POPULAR_ROUTES.map((popular) => (
                <button key={popular.label} type="button" onClick={() => selectPopularRoute(popular)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition ${from === popular.from && to === popular.to ? "bg-lime/10 text-lime" : "text-[#B9C4BC] hover:bg-white/[.04]"}`}>
                  <span>{popular.label}</span><span className="font-semibold text-[#87948B]">{popular.distanceKm.toLocaleString()} km</span>
                </button>
              ))}
            </div>
          </section>
        </section>
      </aside>

      <section className="min-w-0 lg:overflow-y-auto lg:pl-1" aria-label="City-by-city highway route and charging plan">
        {route ? (
          <TripTimeline
            route={route}
            onEdit={resetRoute}
            onChargeTarget={selectChargeTarget}
          />
        ) : (
          <div className="flex min-h-[420px] h-full flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-panel/40 p-8 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime/10 text-lime"><Route size={24} /></span>
            <h2 className="mt-4 text-lg font-bold">Your highway route will appear here</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[#829087]">Choose your start, destination, EV, and current battery. The planner will build a city-by-city itinerary using Pakistan’s M-1, M-2, M-3/M-4, M-5/M-9, and GT Road corridors.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function TripTimeline({
  route,
  onEdit,
  onChargeTarget
}: {
  route: EvPlannedRoute;
  onEdit: () => void;
  onChargeTarget: (chargerId: number, target: ChargeTarget) => void;
}) {
  return (
    <div className="space-y-4 pb-3">
      <section className="rounded-2xl border border-lime/30 bg-gradient-to-br from-lime/20 via-panel to-panel p-4 dark:border-lime/25 dark:from-lime/[.12] dark:via-[#141614] dark:to-panel sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-lime">CITY-BY-CITY HIGHWAY PLAN</p>
            <h2 className="mt-1 text-lg font-bold">{route.startLabel} <span className="text-lime">→</span> {route.destinationLabel}</h2>
            <p className="mt-1 text-[10px] text-[#829087]">{route.vehicle.name} · {route.vehicle.batteryKwh} kWh · {route.vehicle.connector} · 20% reserve protected</p>
          </div>
          <button type="button" onClick={onEdit} className="secondary-button gap-1.5 px-3 py-2 text-xs"><Pencil size={13} />Edit trip</button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          <TripMetric label="Total trip time" value={formatDuration(route.totalTripTimeMinutes)} />
          <TripMetric label="Total distance" value={`${route.totalDistanceKm.toLocaleString()} km`} />
          <TripMetric label="Driving time" value={formatDuration(route.drivingTimeMinutes)} />
          <TripMetric label="Charging stops" value={String(route.stops.length)} />
          <TripMetric label="Charging time" value={formatDuration(route.totalChargingTimeMinutes)} />
        </div>
        <a href={googleMapsRouteUrl(route)} target="_blank" rel="noreferrer" className="primary-button mt-4 w-full justify-center py-3 text-xs sm:w-auto">
          <ExternalLink size={15} />Open Full Multi-Stop Route in Google Maps
        </a>
      </section>

      {route.coverageWarning && <p role="status" className="rounded-xl border border-amber-300/25 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100">{route.coverageWarning}</p>}
      {!route.destinationReachableWithStops && !route.coverageWarning && <p role="status" className="rounded-xl border border-amber-300/25 bg-amber-300/[.06] p-3 text-xs leading-5 text-amber-100">Public chargers do not cover the full safe highway range for this vehicle. Confirm additional charging before departure.</p>}

      <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[.16em] text-lime">YOUR ITINERARY</p>
            <h3 className="mt-1 text-base font-bold">City-by-city & charging plan</h3>
          </div>
          <span className="rounded-full border border-line px-2.5 py-1 text-[9px] font-semibold text-[#AEB9B1]">{route.destinationReachableWithStops ? "Safe range planned" : "Review route coverage"}</span>
        </div>

        <div className="relative space-y-2 before:absolute before:bottom-5 before:left-[15px] before:top-5 before:w-px before:bg-line">
          <TimelineLocation title="Start" detail={route.startLabel} trailing={`Leave on ${route.startingBatteryPercent}%`} icon="start" />
          {route.timeline.map((item) => item.type === "drive"
            ? <DrivingLegCard key={item.id} leg={item.leg} />
            : <ChargingStopCard key={item.id} stop={item.stop} onChargeTarget={onChargeTarget} />)}
          {route.destinationReachableWithStops && <TimelineLocation title="Destination" detail={route.destinationLabel} trailing={`Arrive on ${route.arrivalBatteryPercent}%`} icon="destination" />}
        </div>
        <p className="mt-4 text-[10px] leading-5 text-[#76837A]">Corridor distances are planning estimates, not live traffic. Highway range assumes 110 km/h and A/C; charge times and tariffs are estimates. Verify station access and current conditions before travel.</p>
      </section>
    </div>
  );
}

function ChargingStopCard({
  stop,
  onChargeTarget
}: {
  stop: PlannedChargingStop;
  onChargeTarget: (chargerId: number, target: ChargeTarget) => void;
}) {
  const stationMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.charger.latitude},${stop.charger.longitude}`)}`;
  return (
    <section className="relative py-1 pl-10">
      <span className="absolute left-[6px] top-4 z-[1] flex h-5 w-5 items-center justify-center rounded-full border border-lime/40 bg-lime/15 text-lime shadow-[0_0_16px_rgba(212,249,54,.35)]"><Zap size={11} /></span>
      <div className="rounded-xl border border-lime/30 bg-gradient-to-br from-lime/15 via-panel to-panel p-3.5 shadow-[0_0_24px_rgba(132,204,22,.08)] dark:border-lime/25 dark:from-lime/[.08] dark:via-[#141614] dark:to-[#0A0B0A] dark:shadow-[0_0_24px_rgba(212,249,54,.06)] sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[.15em] text-lime">Charging Stop · {stop.charger.power_kw} kW DC</p>
            <h4 className="mt-1 text-sm font-bold leading-5">{stop.charger.title}</h4>
            <p className="mt-1 text-[10px] text-[#A2AEA5]">{stop.charger.zone}, {stop.charger.city} · Arrive at {stop.arrivalBatteryPercent}%</p>
          </div>
          <a href={stationMapsUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-lime/40 bg-lime/20 px-3 py-2 text-[10px] font-bold text-lime transition hover:bg-lime/30 dark:bg-lime/10 dark:hover:bg-lime/20">
            <MapPin size={13} />Open Station in Google Maps
          </a>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {stop.chargeOptions.map((option) => {
            const selected = stop.targetBatteryPercent === option.targetPercent;
            return (
              <button key={option.targetPercent} type="button" aria-pressed={selected} onClick={() => onChargeTarget(stop.charger.id, option.targetPercent)}
                className={`rounded-lg border px-2 py-2.5 text-center transition ${selected ? "border-lime/60 bg-lime/20 text-lime dark:border-lime/50 dark:bg-lime/10" : "border-line bg-[var(--ev-field-bg)] text-[#B5C0B9] hover:border-lime/40"}`}>
                <span className="block text-[11px] font-bold">{option.targetPercent}%{option.targetPercent === 85 && <span className="ml-1 text-[8px]">RECOMMENDED</span>}</span>
                <span className="mt-1 block text-[9px]">{option.chargeMinutes} min · PKR {option.costPkr.toLocaleString()}</span>
                <span className="mt-0.5 block text-[8px] text-[#829087]">~{option.rangeToReserveKm} km to 20% reserve</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex items-center gap-1 text-[9px] text-[#829087]"><Clock3 size={10} />Estimated charge: {stop.chargeTimeMinutes} min · PKR {stop.costPkr.toLocaleString()} · Leave at {stop.departureBatteryPercent}%</p>
      </div>
    </section>
  );
}

function DrivingLegCard({ leg }: { leg: DrivingLeg }) {
  return (
    <div className="relative py-1 pl-10">
      <span className="absolute left-[12px] top-4 z-[1] h-2 w-2 rounded-full border border-[#5A635A] bg-panel" />
      <div className="rounded-lg border border-line/75 bg-[var(--ev-field-bg)] px-3 py-2.5">
        <p className="text-[10px] font-semibold text-[#D4DDD6]">
          Drive {leg.distanceKm} km <span className="text-lime">via {leg.roadName}</span>
        </p>
        <p className="mt-1 text-[9px] text-[#8F9C94]">{leg.fromLabel} → {leg.toLabel} · ~{formatDuration(leg.durationMinutes)} · Battery {leg.departureBatteryPercent}% → {leg.arrivalBatteryPercent}%</p>
      </div>
    </div>
  );
}

function TripMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-black/[0.04] px-2.5 py-2 dark:bg-black/20"><p className="text-[8px] uppercase tracking-wide text-[#829087]">{label}</p><p className="mt-0.5 truncate text-[11px] font-bold text-white">{value}</p></div>;
}

function TimelineLocation({
  title,
  detail,
  trailing,
  icon
}: {
  title: string;
  detail: string;
  trailing: string;
  icon: "start" | "destination";
}) {
  return (
    <div className="relative flex items-center gap-3 py-2 pl-10">
      <span className={`absolute left-[6px] z-[1] flex h-5 w-5 items-center justify-center rounded-full ${icon === "start" ? "bg-[#D4F936] text-[#0A0B0A]" : "border border-sky-300/40 bg-sky-300/10 text-sky-200"}`}>
        <MapPin size={11} />
      </span>
      <div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-[.14em] text-[#829087]">{title}</p><p className="mt-0.5 truncate text-[11px] font-semibold">{detail}</p></div>
      <span className="text-[9px] font-semibold text-lime">{trailing}</span>
    </div>
  );
}
