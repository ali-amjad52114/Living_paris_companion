// Hardcoded demo scenario: Gare du Nord → Louvre Museum.
// Six persona routes with distinct waypoints, colors, labels, and reasons.
// Geometries are resolved via Mapbox walking directions at runtime.

import type { Feature, LineString } from "geojson";
import { planRoute } from "./api";

export type PersonaKey =
  | "asthma"
  | "wheelchair"
  | "sensory"
  | "night"
  | "halal"
  | "date";

export interface DemoRoute {
  key: PersonaKey;
  label: string;
  reason: string;
  color: string;
  /** Intermediate [lon, lat] stops — Mapbox routes along streets between start, these, and end. */
  waypoints: [number, number][];
}

export interface ResolvedDemoRoute extends DemoRoute {
  geometry: Feature<LineString>;
  distanceKm: number;
  minutes: number;
}

export const DEMO_START: { name: string; coord: [number, number] } = {
  name: "Gare du Nord",
  coord: [2.3554, 48.8809],
};

export const DEMO_END: { name: string; coord: [number, number] } = {
  name: "Louvre Museum",
  coord: [2.3376, 48.8606],
};

export const DEMO_ROUTES: DemoRoute[] = [
  {
    key: "asthma",
    label: "Cleaner air route",
    reason: "Avoids polluted roads",
    color: "#2FAE66",
    waypoints: [
      [2.3470, 48.8760],
      [2.3430, 48.8735],
      [2.3395, 48.8670],
    ],
  },
  {
    key: "wheelchair",
    label: "Step-free route",
    reason: "Avoids stairs, prefers lifts",
    color: "#2E7BE8",
    waypoints: [
      [2.3540, 48.8770],
      [2.3510, 48.8735],
      [2.3440, 48.8680],
    ],
  },
  {
    key: "sensory",
    label: "Quieter route",
    reason: "Avoids loud/crowded streets",
    color: "#8B5CF6",
    waypoints: [
      [2.3585, 48.8775],
      [2.3570, 48.8740],
      [2.3500, 48.8680],
    ],
  },
  {
    key: "night",
    label: "Well-lit route",
    reason: "Prefers lit and active streets",
    color: "#F59E0B",
    waypoints: [
      [2.3500, 48.8790],
      [2.3465, 48.8735],
      [2.3420, 48.8665],
    ],
  },
  {
    key: "halal",
    label: "Halal-aware route",
    reason: "Includes halal/prayer-aware stops",
    color: "#14B8A6",
    waypoints: [
      [2.3590, 48.8780],
      [2.3560, 48.8740],
      [2.3480, 48.8685],
    ],
  },
  {
    key: "date",
    label: "Date-night route",
    reason: "Scenic and budget-friendly stops",
    color: "#EC4899",
    waypoints: [
      [2.3505, 48.8770],
      [2.3455, 48.8735],
      [2.3395, 48.8680],
    ],
  },
];

export const DEMO_BOUNDS: [[number, number], [number, number]] = [
  [2.335, 48.858],
  [2.360, 48.883],
];

export function boundsFromResolvedRoutes(
  routes: ResolvedDemoRoute[],
): [[number, number], [number, number]] {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  for (const route of routes) {
    const coords = route.geometry.geometry.coordinates as [number, number][];
    for (const [lon, lat] of coords) {
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    }
  }

  if (!Number.isFinite(minLon)) return DEMO_BOUNDS;
  return [[minLon, minLat], [maxLon, maxLat]];
}

export async function resolveDemoRoutes(): Promise<ResolvedDemoRoute[]> {
  return Promise.all(
    DEMO_ROUTES.map(async (route) => {
      const waypoints = [
        { lon: DEMO_START.coord[0], lat: DEMO_START.coord[1], name: DEMO_START.name },
        ...route.waypoints.map(([lon, lat]) => ({ lon, lat })),
        { lon: DEMO_END.coord[0], lat: DEMO_END.coord[1], name: DEMO_END.name },
      ];
      const result = await planRoute(waypoints);
      return {
        ...route,
        geometry: result.geometry as Feature<LineString>,
        distanceKm: Math.round((result.distanceMeters / 1000) * 10) / 10,
        minutes: Math.round(result.durationMinutes),
      };
    }),
  );
}
