import type { ParisFeature, ParisFeatureCollection } from "./types";
import type {
  BackendIntentQuery,
  ChatHistoryEntry,
  IntegratedChatResponse,
  LiveContext,
  MapMarker,
  PersonaId,
  AirQualityLiveResponse,
  PrayerTimesLiveResponse,
} from "./living-paris-types";

/** Next.js Living Paris app — proxied as `/living-paris` in dev. */
export const LIVING_PARIS_API =
  (import.meta.env.VITE_LIVING_PARIS_API as string | undefined)?.replace(/\/$/, "") ??
  (import.meta.env.DEV ? "/living-paris" : "http://localhost:3000");

let accumulatedIntent: BackendIntentQuery | undefined;

export function getAccumulatedIntent(): BackendIntentQuery | undefined {
  return accumulatedIntent;
}

export function resetAccumulatedIntent(): void {
  accumulatedIntent = undefined;
}

function apiUrl(path: string): string {
  const base = LIVING_PARIS_API;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function markerToFeature(marker: MapMarker): ParisFeature {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: marker.coords },
    properties: {
      id: marker.id,
      name: marker.name,
      layer: marker.layer,
      tags: marker.reasons,
      quiet: marker.noiseLevel != null ? marker.noiseLevel < 55 : undefined,
      airQualityIndex: marker.airQualityIndex,
      capacity: marker.capacity,
    },
  };
}

export function mapExperienceToGeoJSON(
  markers: MapMarker[],
  contextMarkers: MapMarker[] = []
): ParisFeatureCollection {
  const seen = new Set<string>();
  const features: ParisFeature[] = [];

  for (const marker of [...markers, ...contextMarkers]) {
    if (seen.has(marker.id)) continue;
    seen.add(marker.id);
    features.push(markerToFeature(marker));
  }

  return { type: "FeatureCollection", features };
}

export async function postIntegratedChat(
  message: string,
  intentPatch?: Partial<BackendIntentQuery>,
  history: ChatHistoryEntry[] = [],
  signal?: AbortSignal
): Promise<IntegratedChatResponse> {
  if (intentPatch) {
    accumulatedIntent = { ...accumulatedIntent, ...intentPatch };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55_000);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const res = await fetch(apiUrl("/api/chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        intent: accumulatedIntent,
        history: history.slice(-10),
        context: { lat: 48.8566, lon: 2.3522 },
      }),
      signal: controller.signal,
    });

    const data = (await res.json()) as IntegratedChatResponse & { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? `Chat failed (${res.status})`);
    }
    if (!data.reply || !data.result?.mapState) {
      throw new Error("Chat response missing reply or map markers");
    }

    accumulatedIntent = data.intent;
    return data;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(
        "Chat timed out — is the Living Paris backend running on port 3000?"
      );
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(apiUrl(path));
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchLiveContext(persona: PersonaId): Promise<LiveContext> {
  const ctx: LiveContext = {};

  if (persona === "asthma") {
    ctx.airQuality =
      (await fetchJson<AirQualityLiveResponse>("/api/live/air-quality")) ?? undefined;
  }

  if (persona === "halal") {
    ctx.prayerTimes =
      (await fetchJson<PrayerTimesLiveResponse>("/api/live/prayer-times")) ?? undefined;
  }

  return ctx;
}

export async function synthesizeSpeech(text: string): Promise<Blob | null> {
  try {
    const res = await fetch(apiUrl("/api/voice/speech"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const ct = res.headers.get("Content-Type") ?? "";
    if (!res.ok || ct.includes("application/json")) return null;
    return await res.blob();
  } catch {
    return null;
  }
}
