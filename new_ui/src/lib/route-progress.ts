type Coord = [number, number];

const R = 6371000;

function toRad(d: number) {
  return (d * Math.PI) / 180;
}

function haversineMeters(a: Coord, b: Coord): number {
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Geographic bearing in degrees (0 = north, clockwise). */
export function bearingDeg(from: Coord, to: Coord): number {
  const dLon = toRad(to[0] - from[0]);
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function pathLengthMeters(coords: Coord[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += haversineMeters(coords[i - 1], coords[i]);
  return total;
}

export function sliceRouteAtProgress(coords: Coord[], progress: number) {
  const t = Math.max(0, Math.min(1, progress));
  if (coords.length < 2) {
    const p = coords[0] ?? [0, 0];
    return { point: p as Coord, bearing: 0, traveled: [p] as Coord[], remaining: [p] as Coord[] };
  }
  if (t <= 0) {
    return {
      point: coords[0],
      bearing: bearingDeg(coords[0], coords[1]),
      traveled: [coords[0]],
      remaining: coords,
    };
  }
  if (t >= 1) {
    const last = coords[coords.length - 1];
    const prev = coords[coords.length - 2];
    return {
      point: last,
      bearing: bearingDeg(prev, last),
      traveled: coords,
      remaining: [last],
    };
  }

  const target = t * pathLengthMeters(coords);
  let acc = 0;
  const traveled: Coord[] = [coords[0]];

  for (let i = 1; i < coords.length; i++) {
    const segLen = haversineMeters(coords[i - 1], coords[i]);
    if (acc + segLen >= target) {
      const frac = (target - acc) / segLen;
      const point: Coord = [
        coords[i - 1][0] + frac * (coords[i][0] - coords[i - 1][0]),
        coords[i - 1][1] + frac * (coords[i][1] - coords[i - 1][1]),
      ];
      traveled.push(point);
      return {
        point,
        bearing: bearingDeg(coords[i - 1], coords[i]),
        traveled,
        remaining: [point, ...coords.slice(i)],
      };
    }
    acc += segLen;
    traveled.push(coords[i]);
  }

  const last = coords[coords.length - 1];
  const prev = coords[coords.length - 2];
  return {
    point: last,
    bearing: bearingDeg(prev, last),
    traveled: coords,
    remaining: [last],
  };
}

export function progressToMinutes(totalMinutes: number, progress: number): number {
  return totalMinutes * Math.max(0, Math.min(1, progress));
}

/** Move a point forward along a geographic bearing (meters). */
export function pointAhead(coord: Coord, bearing: number, meters: number): Coord {
  if (meters <= 0) return coord;
  const θ = toRad(bearing);
  const φ1 = toRad(coord[1]);
  const λ1 = toRad(coord[0]);
  const δ = meters / R;

  const φ2 = Math.asin(
    Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ)
  );
  const λ2 =
    λ1 +
    Math.atan2(
      Math.sin(θ) * Math.sin(δ) * Math.cos(φ1),
      Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2)
    );

  return [(λ2 * 180) / Math.PI, (φ2 * 180) / Math.PI];
}

/** Google Maps–style walking nav camera. */
export const NAV_CAMERA = {
  zoom: 19.35,
  pitch: 78,
  /** Camera center sits this far ahead of the arrow so buildings fill the view. */
  lookAheadMeters: 55,
  previewZoom: 18.6,
  previewPitch: 72,
  previewLookAheadM: 35,
} as const;
