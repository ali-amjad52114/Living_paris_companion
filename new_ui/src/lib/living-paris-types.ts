import type { MoodType, RouteResponse } from "./types";

export const PERSONA_IDS = [
  "asthma",
  "wheelchair",
  "halal",
  "sensory",
  "night-safety",
  "date-night",
  "visually-impaired",
] as const;

export type PersonaId = (typeof PERSONA_IDS)[number];

export type BackendLayerType =
  | "cafes"
  | "museums"
  | "metro"
  | "parks"
  | "trees"
  | "bikes"
  | "accessibility"
  | "noise"
  | "air-quality"
  | "lighting"
  | "halal"
  | "metro-accessibility";

export interface BackendIntentQuery {
  mood?: MoodType;
  budget?: number;
  walk?: number;
  accessibility?: boolean;
  indoor?: boolean;
  rainy?: boolean;
  lat?: number;
  lon?: number;
  radius?: number;
  layers?: BackendLayerType[];
  limit?: number;
  timeBudget?: number;
  dietary?: string[];
  persona?: PersonaId;
}

export interface MapMarker {
  id: string;
  name: string;
  coords: [number, number];
  layer: BackendLayerType;
  score: number;
  highlighted: boolean;
  reasons: string[];
  noiseLevel?: number;
  airQualityIndex?: number;
  capacity?: number;
}

export interface ItineraryStop {
  order: number;
  id: string;
  name: string;
  layer: BackendLayerType;
  coords: [number, number];
  reasons: string[];
  walkFromPreviousMinutes: number;
}

export interface ExperienceResult {
  experience: {
    id: string;
    name: string;
    emoji: string;
    description: string;
  };
  intent: BackendIntentQuery;
  mapState: {
    flyTo: { center: [number, number]; zoom: number; pitch: number };
    theme: string;
    visibleLayers: BackendLayerType[];
    markers: MapMarker[];
    contextMarkers?: MapMarker[];
    routeWaypoints: { lon: number; lat: number; name: string }[];
  };
  itinerary: {
    stops: ItineraryStop[];
    totalWalkMinutes: number;
    totalDurationMinutes: number;
    fitsTimeBudget: boolean;
  };
  recommendations: {
    id: string;
    name: string;
    layer: BackendLayerType;
    score: number;
    reasons: string[];
    distanceMeters: number;
  }[];
  meta: { totalCandidates: number; queryMs: number };
}

export interface IntegratedChatResponse {
  reply: string;
  intent: BackendIntentQuery;
  result: ExperienceResult;
  route: RouteResponse | null;
  intentSource: "llm" | "heuristic";
}

export type AirQualityLiveResponse = {
  source: "open-meteo";
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  updatedAt: string;
  coords: { lat: number; lon: number };
};

export type PrayerTimesLiveResponse = {
  source: "aladhan";
  timings: Record<string, string>;
  date: { readable?: string } | null;
};

export type LiveContext = {
  airQuality?: AirQualityLiveResponse;
  prayerTimes?: PrayerTimesLiveResponse;
};

export type ChatHistoryEntry = { role: "user" | "assistant"; content: string };
