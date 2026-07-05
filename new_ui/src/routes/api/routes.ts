import { createFileRoute } from "@tanstack/react-router";
import type { Feature, LineString } from "geojson";

const MAPBOX_TOKEN =
  process.env.VITE_MAPBOX_TOKEN ?? process.env.MAPBOX_ACCESS_TOKEN;

type Waypoint = { lon: number; lat: number; name?: string };

function errResp(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export const Route = createFileRoute("/api/routes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!MAPBOX_TOKEN) return errResp("Mapbox token not configured", 500);

        let body: { waypoints?: Waypoint[]; profile?: "walking" | "cycling" };
        try {
          body = await request.json();
        } catch {
          return errResp("Invalid JSON body", 400);
        }

        const waypoints = body.waypoints ?? [];
        if (waypoints.length < 2) return errResp("Need at least 2 waypoints", 400);

        const profile = body.profile === "cycling" ? "cycling" : "walking";
        const coords = waypoints.map((w) => `${w.lon},${w.lat}`).join(";");
        const url =
          `https://api.mapbox.com/directions/v5/mapbox/${profile}/${coords}` +
          `?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;

        try {
          const r = await fetch(url);
          const data = (await r.json()) as {
            code?: string;
            message?: string;
            routes?: {
              distance: number;
              duration: number;
              geometry: LineString;
            }[];
          };

          if (!r.ok || data.code !== "Ok" || !data.routes?.[0]) {
            return errResp(data.message ?? `Mapbox directions failed (${r.status})`, 502);
          }

          const route = data.routes[0];
          const geometry: Feature<LineString> = {
            type: "Feature",
            geometry: route.geometry,
            properties: {},
          };

          return Response.json({
            profile,
            provider: "mapbox",
            geometry,
            distanceMeters: route.distance,
            durationMinutes: route.duration / 60,
            legs: [],
            cameraPath: route.geometry.coordinates,
            accessible: true,
          });
        } catch {
          return errResp("Route request failed", 502);
        }
      },
    },
  },
});
