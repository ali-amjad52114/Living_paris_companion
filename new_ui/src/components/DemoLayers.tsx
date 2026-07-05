import { useEffect, useMemo } from "react";
import { Marker as MapMarker, useMap } from "react-map-gl/mapbox";
import type { FeatureCollection, LineString } from "geojson";
import type { Map as MapboxMap } from "mapbox-gl";
import { useDemoStore } from "@/store/useDemoStore";
import {
  boundsFromResolvedRoutes,
  DEMO_BOUNDS,
  DEMO_END,
  DEMO_START,
} from "@/lib/demoRoutes";

const SOURCE_ID = "lp-demo-routes";
const CASING_ID = "lp-demo-routes-casing";
const LINE_ID = "lp-demo-routes-line";

function removeDemoRouteLayers(map: MapboxMap) {
  if (map.getLayer(LINE_ID)) map.removeLayer(LINE_ID);
  if (map.getLayer(CASING_ID)) map.removeLayer(CASING_ID);
  if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
}

function addDemoRouteLayers(map: MapboxMap, data: FeatureCollection<LineString>) {
  removeDemoRouteLayers(map);

  map.addSource(SOURCE_ID, { type: "geojson", data });

  map.addLayer({
    id: CASING_ID,
    type: "line",
    source: SOURCE_ID,
    slot: "middle",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["get", "color"],
      "line-width": 10,
      "line-opacity": 0.35,
      "line-emissive-strength": 1,
    },
  });

  map.addLayer({
    id: LINE_ID,
    type: "line",
    source: SOURCE_ID,
    slot: "middle",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["get", "color"],
      "line-width": 4,
      "line-opacity": 0.95,
      "line-emissive-strength": 1,
    },
  });
}

export function DemoLayers() {
  const active = useDemoStore((s) => s.active);
  const resolvedRoutes = useDemoStore((s) => s.resolvedRoutes);
  const { current: mapRef } = useMap();

  const routeCollection = useMemo<FeatureCollection<LineString> | null>(() => {
    if (!resolvedRoutes?.length) return null;
    return {
      type: "FeatureCollection",
      features: resolvedRoutes.map((route) => ({
        type: "Feature",
        properties: {
          key: route.key,
          color: route.color,
        },
        geometry: route.geometry.geometry,
      })),
    };
  }, [resolvedRoutes]);

  useEffect(() => {
    if (!active || !mapRef || !routeCollection) return;
    const map = mapRef.getMap();
    const bounds = resolvedRoutes
      ? boundsFromResolvedRoutes(resolvedRoutes)
      : DEMO_BOUNDS;

    const mount = () => {
      try {
        addDemoRouteLayers(map, routeCollection);
        map.fitBounds(bounds, {
          padding: { top: 160, bottom: 220, left: 80, right: 360 },
          duration: 1200,
          pitch: 30,
          bearing: -6,
          maxZoom: 14.2,
        });
      } catch {
        /* ignore */
      }
    };

    if (map.isStyleLoaded()) mount();
    else map.once("style.load", mount);

    return () => {
      try {
        removeDemoRouteLayers(map);
      } catch {
        /* ignore */
      }
    };
  }, [active, mapRef, routeCollection, resolvedRoutes]);

  if (!active) return null;

  return (
    <>
      <MapMarker longitude={DEMO_START.coord[0]} latitude={DEMO_START.coord[1]} anchor="bottom">
        <div
          className="glass-strong animate-scale-in"
          style={{
            padding: "6px 10px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            color: "var(--ink)",
            boxShadow: "var(--shadow-card)",
            whiteSpace: "nowrap",
          }}
        >
          A · {DEMO_START.name}
        </div>
      </MapMarker>

      <MapMarker longitude={DEMO_END.coord[0]} latitude={DEMO_END.coord[1]} anchor="bottom">
        <div
          className="glass-strong animate-scale-in"
          style={{
            padding: "6px 10px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            color: "var(--ink)",
            boxShadow: "var(--shadow-card)",
            whiteSpace: "nowrap",
          }}
        >
          B · {DEMO_END.name}
        </div>
      </MapMarker>
    </>
  );
}
