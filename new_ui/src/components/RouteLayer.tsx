import { useEffect, useMemo } from "react";
import { Layer, Marker as MapMarker, Source, useMap } from "react-map-gl/mapbox";
import type { Feature, LineString } from "geojson";
import { sliceRouteAtProgress } from "@/lib/route-progress";
import { useCityStore } from "@/store/useCityStore";
import { Navigation } from "lucide-react";

interface Props {
  geometry: Feature<LineString> | null;
}

const ROUTE_COLOR = "#C77E6A";
const ROUTE_GLOW = "rgba(199, 126, 106, 0.45)";

function toLine(coords: [number, number][]): Feature<LineString> | null {
  if (coords.length < 2) return null;
  return {
    type: "Feature",
    geometry: { type: "LineString", coordinates: coords },
    properties: {},
  };
}

export function RouteLayer({ geometry }: Props) {
  const route = useCityStore((s) => s.route);
  const progress = useCityStore((s) => s.routeProgress);
  const routeWalkStarted = useCityStore((s) => s.routeWalkStarted);

  const coords = useMemo(
    () => (geometry?.geometry.coordinates as [number, number][]) ?? [],
    [geometry],
  );

  const previewLine = useMemo(() => toLine(coords), [coords]);

  const slice = useMemo(
    () =>
      routeWalkStarted && coords.length >= 2
        ? sliceRouteAtProgress(coords, progress)
        : null,
    [coords, progress, routeWalkStarted],
  );

  const traveledLine = useMemo(
    () => (slice && progress > 0 ? toLine(slice.traveled) : null),
    [slice, progress],
  );
  const remainingLine = useMemo(
    () => (slice ? toLine(slice.remaining) : null),
    [slice],
  );

  if (!geometry || coords.length < 2) return null;

  return (
    <>
      {/* Preview: full path before Play — visible line start → destination */}
      {!routeWalkStarted && previewLine && (
        <Source id="lp-route-preview" type="geojson" data={previewLine}>
          <Layer
            id="lp-route-preview-casing"
            type="line"
            slot="middle"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ROUTE_GLOW,
              "line-width": 8,
              "line-opacity": 0.4,
            }}
          />
          <Layer
            id="lp-route-preview-line"
            type="line"
            slot="middle"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ROUTE_COLOR,
              "line-width": 4,
              "line-opacity": 0.72,
              "line-dasharray": [1.2, 1.4],
            }}
          />
        </Source>
      )}

      {routeWalkStarted && remainingLine && (
        <Source id="lp-route-remaining" type="geojson" data={remainingLine}>
          <Layer
            id="lp-route-remaining-line"
            type="line"
            slot="middle"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ROUTE_COLOR,
              "line-width": 3,
              "line-opacity": 0.28,
              "line-dasharray": [1, 1.8],
            }}
          />
        </Source>
      )}

      {routeWalkStarted && traveledLine && (
        <Source id="lp-route-traveled" type="geojson" data={traveledLine}>
          <Layer
            id="lp-route-traveled-casing"
            type="line"
            slot="middle"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ROUTE_GLOW,
              "line-width": 12,
              "line-opacity": 0.55,
              "line-blur": 2,
            }}
          />
          <Layer
            id="lp-route-traveled-line"
            type="line"
            slot="middle"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ROUTE_COLOR,
              "line-width": 5,
              "line-opacity": 0.98,
            }}
          />
        </Source>
      )}

      {routeWalkStarted && slice && (
        <>
          <MapMarker
            longitude={slice.point[0]}
            latitude={slice.point[1]}
            anchor="center"
            rotation={slice.bearing}
            rotationAlignment="map"
          >
            <div
              className="relative -translate-x-1/2 -translate-y-1/2"
              style={{ pointerEvents: "none" }}
            >
              <span
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full animate-pulse"
                style={{
                  width: 44,
                  height: 44,
                  background: `radial-gradient(circle, ${ROUTE_GLOW} 0%, transparent 70%)`,
                }}
              />
              <span
                className="relative grid size-9 place-items-center rounded-full border-2 border-white"
                style={{
                  background: ROUTE_COLOR,
                  boxShadow: `0 0 0 6px ${ROUTE_GLOW}, 0 8px 20px rgba(28,26,22,0.25)`,
                }}
              >
                <Navigation size={16} strokeWidth={2.4} color="#fff" fill="#fff" />
              </span>
            </div>
          </MapMarker>

          {route && progress > 0.02 && (
            <MapMarker longitude={slice.point[0]} latitude={slice.point[1]} anchor="bottom">
              <div
                className="glass-strong inline-flex items-center gap-1 mb-12"
                style={{
                  padding: "4px 8px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--ink)",
                  whiteSpace: "nowrap",
                  pointerEvents: "none",
                }}
              >
                {Math.round(route.durationMinutes * progress)} min
              </div>
            </MapMarker>
          )}
        </>
      )}
    </>
  );
}
