import type { Charger } from "@/lib/api";

export type EvConnector = "CCS2" | "Type 2" | "GB/T";

export type PakistanEvModel = {
  id: string;
  name: string;
  brand: string;
  year: number;
  batteryKwh: number;
  realRangeKm: number;
  maxDcKw: number;
  connector: EvConnector;
};

export const PAKISTAN_EV_MODELS: PakistanEvModel[] = [
  { id: "byd-atto-3", name: "BYD Atto 3", brand: "BYD", year: 2024, batteryKwh: 60.48, realRangeKm: 420, maxDcKw: 88, connector: "CCS2" },
  { id: "byd-seal", name: "BYD Seal", brand: "BYD", year: 2024, batteryKwh: 82.5, realRangeKm: 570, maxDcKw: 150, connector: "CCS2" },
  { id: "byd-dolphin", name: "BYD Dolphin", brand: "BYD", year: 2024, batteryKwh: 44.9, realRangeKm: 340, maxDcKw: 60, connector: "CCS2" },
  { id: "mg-zs-ev", name: "MG ZS EV", brand: "MG", year: 2024, batteryKwh: 50.3, realRangeKm: 320, maxDcKw: 76, connector: "CCS2" },
  { id: "mg4-ev", name: "MG4 EV", brand: "MG", year: 2024, batteryKwh: 64, realRangeKm: 435, maxDcKw: 135, connector: "CCS2" },
  { id: "alektra-mini-x2", name: "Alektra MINI X2", brand: "Alektra", year: 2024, batteryKwh: 7.2, realRangeKm: 100, maxDcKw: 3.3, connector: "Type 2" },
  { id: "alektra-mini-x4", name: "Alektra MINI X4", brand: "Alektra", year: 2024, batteryKwh: 13.8, realRangeKm: 180, maxDcKw: 6.6, connector: "Type 2" },
  { id: "audi-e-tron-gt", name: "Audi e-tron GT", brand: "Audi", year: 2024, batteryKwh: 83.7, realRangeKm: 488, maxDcKw: 270, connector: "CCS2" },
  { id: "audi-q8-e-tron", name: "Audi Q8 e-tron", brand: "Audi", year: 2024, batteryKwh: 89, realRangeKm: 491, maxDcKw: 150, connector: "CCS2" },
  { id: "bmw-i4", name: "BMW i4", brand: "BMW", year: 2024, batteryKwh: 67.1, realRangeKm: 514, maxDcKw: 180, connector: "CCS2" },
  { id: "bmw-ix", name: "BMW iX", brand: "BMW", year: 2024, batteryKwh: 94.8, realRangeKm: 602, maxDcKw: 175, connector: "CCS2" },
  { id: "seres-3", name: "Seres 3", brand: "Seres", year: 2024, batteryKwh: 53.6, realRangeKm: 330, maxDcKw: 60, connector: "CCS2" },
  { id: "deepal-s07", name: "Deepal S07", brand: "Deepal", year: 2025, batteryKwh: 66.8, realRangeKm: 485, maxDcKw: 92, connector: "CCS2" },
  { id: "chery-omoda-e5", name: "Chery Omoda E5", brand: "Chery", year: 2025, batteryKwh: 61, realRangeKm: 430, maxDcKw: 80, connector: "CCS2" },
  { id: "honri-ve-2", name: "Honri Ve 2.0", brand: "Honri", year: 2024, batteryKwh: 18.5, realRangeKm: 200, maxDcKw: 6.6, connector: "Type 2" },
  { id: "hyundai-ioniq-5", name: "Hyundai Ioniq 5", brand: "Hyundai", year: 2024, batteryKwh: 72.6, realRangeKm: 480, maxDcKw: 220, connector: "CCS2" },
  { id: "kia-ev6", name: "Kia EV6", brand: "Kia", year: 2024, batteryKwh: 77.4, realRangeKm: 510, maxDcKw: 233, connector: "CCS2" },
  { id: "jac-e30x", name: "JAC E30X", brand: "JAC", year: 2025, batteryKwh: 41, realRangeKm: 350, maxDcKw: 60, connector: "CCS2" }
];

export type PublicCharger = Charger & { listingType: "public" };

function publicCharger(
  id: number,
  title: string,
  city: string,
  zone: string,
  latitude: number,
  longitude: number,
  power_kw: number,
  price_per_kwh = 100
): PublicCharger {
  return {
    id: -id,
    title,
    city,
    area: zone,
    zone,
    connector_type: "CCS2",
    power_kw,
    price_per_kwh,
    availability: "24/7",
    rating: 4.5,
    reviews: 0,
    latitude,
    longitude,
    is_available: true,
    photos: [],
    listingType: "public"
  };
}

// Coordinates mark the named site/area; access, operator, hours and tariffs need confirmation.
export const PUBLIC_CHARGERS: PublicCharger[] = [
  publicCharger(1, "PSO Bahria Town", "Lahore", "Bahria Town", 31.3702, 74.1844, 60),
  publicCharger(2, "Packages Mall", "Lahore", "Walton Road", 31.4687, 74.3552, 120),
  publicCharger(3, "Emporium Mall Johar Town", "Lahore", "Johar Town", 31.4639, 74.2658, 60),
  publicCharger(4, "DHA Phase 5 Y-Block", "Lahore", "DHA Phase 5", 31.4695, 74.4057, 60),
  publicCharger(5, "Canal Road Gulberg", "Lahore", "Gulberg", 31.5206, 74.3461, 120),
  publicCharger(6, "M-2 Sheikhupura Interchange", "Sheikhupura", "M-2 Motorway", 31.7812, 73.8752, 60),
  publicCharger(7, "M-2 Sukheki Service Area", "Hafizabad", "M-2 Motorway", 31.9956, 73.7155, 120),
  publicCharger(8, "M-2 Sial Service Area", "Sargodha", "M-2 Motorway", 32.2958, 72.9698, 120),
  publicCharger(27, "M-2 Chakri Service Area", "Rawalpindi", "M-2 Motorway", 33.3812, 72.7177, 120),
  publicCharger(9, "M-2 Bhera Service Area North", "Bhera", "M-2 Motorway", 32.4702, 72.9113, 180),
  publicCharger(10, "M-2 Bhera Service Area South", "Bhera", "M-2 Motorway", 32.4586, 72.9099, 180),
  publicCharger(11, "M-2 Kallar Kahar Service Area", "Chakwal", "M-2 Motorway", 32.7791, 72.7128, 120),
  publicCharger(12, "F-7 Markaz Jinnah Super", "Islamabad", "F-7 Markaz", 33.7215, 73.0565, 120),
  publicCharger(13, "Centaurus Mall F-8", "Islamabad", "F-8", 33.7073, 73.0501, 60),
  publicCharger(14, "Giga Mall DHA Phase 2", "Rawalpindi", "DHA Phase 2", 33.5292, 73.1196, 120),
  publicCharger(15, "Bahria Town Phase 7", "Rawalpindi", "Bahria Town", 33.5006, 73.1095, 60),
  publicCharger(16, "D-Ground Commercial", "Faisalabad", "D-Ground", 31.4086, 73.1112, 60),
  publicCharger(17, "M-4 Sahianwala Interchange", "Faisalabad", "M-4 Motorway", 31.5807, 73.0574, 120),
  publicCharger(18, "Gulgasht Colony", "Multan", "Gulgasht Colony", 30.2117, 71.4698, 60),
  publicCharger(19, "M-5 Shujabad Service Area", "Shujabad", "M-5 Motorway", 29.8822, 71.3112, 120),
  publicCharger(20, "Bahawalpur Dubai Chowk", "Bahawalpur", "Dubai Chowk", 29.3956, 71.6836, 60),
  publicCharger(21, "University Road", "Peshawar", "University Road", 34.0056, 71.5099, 60),
  publicCharger(22, "M-1 Rashakai Interchange", "Nowshera", "M-1 Motorway", 34.0912, 72.0101, 120),
  publicCharger(23, "Clifton Block 4", "Karachi", "Clifton Block 4", 24.8138, 67.0309, 120),
  publicCharger(24, "DHA Phase 8", "Karachi", "DHA Phase 8", 24.7947, 67.0735, 180),
  publicCharger(25, "Dolmen Mall Tariq Road", "Karachi", "Tariq Road", 24.8721, 67.0647, 60),
  publicCharger(26, "M-9 Nooriabad Superhighway", "Nooriabad", "M-9 Motorway", 25.1896, 67.8078, 120)
];

export const PAKISTAN_CITIES: Record<string, [latitude: number, longitude: number]> = {
  Lahore: [31.5204, 74.3587],
  Islamabad: [33.6844, 73.0479],
  Rawalpindi: [33.5651, 73.0169],
  Faisalabad: [31.4504, 73.135],
  Multan: [30.1575, 71.5249],
  Peshawar: [34.0151, 71.5249],
  Karachi: [24.8607, 67.0011],
  Sialkot: [32.4945, 74.5365],
  Gujranwala: [32.1617, 74.1883],
  Bahawalpur: [29.3956, 71.6836],
  Murree: [33.9073, 73.3943]
};
