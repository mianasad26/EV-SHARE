export const LOCATIONS = {
  Lahore: {
    center: [31.5204, 74.3587],
    zones: {
      "Gulberg III": [31.5148, 74.3572],
      "DHA Phase 5": [31.4695, 74.4057],
      "Garden Town": [31.5082, 74.3236],
      "Lahore Cantt": [31.5482, 74.3975],
      "Model Town": [31.4834, 74.3251],
      "Johar Town": [31.4697, 74.2733]
    }
  },
  Islamabad: {
    center: [33.6844, 73.0479],
    zones: {
      "F-7 Markaz": [33.7215, 73.0565],
      "F-10": [33.6989, 73.014],
      "G-11": [33.6697, 72.9925],
      "E-7": [33.7165, 73.0752],
      "DHA Phase 2": [33.5292, 73.1196]
    }
  },
  Rawalpindi: {
    center: [33.5651, 73.0169],
    zones: {
      "Bahria Town Phase 7": [33.5006, 73.1095],
      Saddar: [33.5975, 73.0479],
      "Satellite Town": [33.6429, 73.0715]
    }
  },
  Karachi: {
    center: [24.8607, 67.0011],
    zones: {
      "Clifton Block 4": [24.8138, 67.0309],
      "DHA Phase 6": [24.8036, 67.0614],
      PECHS: [24.8673, 67.0647],
      "Gulshan-e-Iqbal": [24.9233, 67.0931]
    }
  },
  Faisalabad: {
    center: [31.4504, 73.135],
    zones: {
      "Peoples Colony": [31.4166, 73.1083],
      "Canal Road": [31.3851, 73.1179]
    }
  },
  Multan: {
    center: [30.1575, 71.5249],
    zones: {
      Cantt: [30.1984, 71.4687],
      "Bosan Road": [30.2477, 71.5087]
    }
  },
  Peshawar: {
    center: [34.0151, 71.5249],
    zones: {
      Hayatabad: [33.9967, 71.4377],
      "University Town": [33.9995, 71.5168]
    }
  },
  Sialkot: {
    center: [32.4945, 74.5365],
    zones: {
      Cantt: [32.4945, 74.5365],
      "Paris Road": [32.5011, 74.5444]
    }
  },
  Gujranwala: {
    center: [32.1617, 74.1883],
    zones: {
      "Model Town": [32.1571, 74.1887],
      "Satellite Town": [32.1694, 74.1961]
    }
  }
} as const;

export type PakistaniCity = keyof typeof LOCATIONS;
export const PAKISTANI_CITIES = Object.keys(LOCATIONS) as PakistaniCity[];

export function zonesForCity(city: string): string[] {
  if (!Object.hasOwn(LOCATIONS, city)) return [];
  return Object.keys(LOCATIONS[city as PakistaniCity].zones);
}

export function cityCoordinates(city: string): [number, number] | null {
  if (!Object.hasOwn(LOCATIONS, city)) return null;
  return [...LOCATIONS[city as PakistaniCity].center];
}

export function zoneCoordinates(city: string, zone: string): [number, number] | null {
  if (!Object.hasOwn(LOCATIONS, city)) return null;
  const coordinates = LOCATIONS[city as PakistaniCity].zones[zone as keyof typeof LOCATIONS[PakistaniCity]["zones"]];
  return coordinates ? [...coordinates] : null;
}
