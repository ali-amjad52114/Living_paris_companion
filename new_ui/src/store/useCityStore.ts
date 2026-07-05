import { create } from "zustand";
import { planRoute } from "@/lib/api";
import {
  fetchLiveContext,
  mapExperienceToGeoJSON,
  postIntegratedChat,
  synthesizeSpeech,
} from "@/lib/living-paris-client";
import type {
  BackendIntentQuery,
  ChatHistoryEntry,
  IntegratedChatResponse,
  LiveContext,
  PersonaId,
} from "@/lib/living-paris-types";
import { useTraitsStore } from "@/store/useTraitsStore";
import { useSceneStore } from "@/store/useSceneStore";
import { useUIStore } from "@/store/useUIStore";
import { isRainFriendly } from "@/lib/rainMode";
import { DEFAULT_USER_LOCATION, DEFAULT_USER_LOCATION_LABEL } from "@/lib/userLocation";
import type { MoodType, ParisFeature, ParisFeatureCollection, RouteResponse } from "@/lib/types";

export type ChatMessage = { role: "user" | "ai"; text: string; places?: ParisFeature[] };

function speakWithBrowser(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 1.02;
    utter.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  } catch {
    /* ignore */
  }
}

async function speak(text: string) {
  const blob = await synthesizeSpeech(text);
  if (!blob) {
    speakWithBrowser(text);
    return;
  }
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  void audio.play().catch(() => speakWithBrowser(text));
}

function diffLabels(
  prevMood: MoodType,
  nextMood: MoodType,
  prevCount: number,
  nextCount: number,
  rainOn: boolean,
  experienceName?: string,
  persona?: PersonaId
): string[] {
  const out: string[] = [];
  if (experienceName) out.push(experienceName);
  if (persona) out.push(`Persona · ${persona.replace(/-/g, " ")}`);
  if (prevMood !== nextMood) out.push(`Mood → ${nextMood}`);
  if (nextCount !== prevCount) out.push(`${nextCount} places`);
  if (rainOn) out.push("Rain-aware");
  return out.slice(0, 3);
}

function detectVoiceCommand(raw: string): {
  kind: "rain-on" | "rain-off" | "accessible" | "start-route" | "night" | "dawn" | null;
  reply?: string;
} {
  const t = raw.toLowerCase();
  if (/\b(it'?s raining|its raining|actually.*rain|start(ed)? raining|now it'?s raining|make it rain)\b/.test(t))
    return { kind: "rain-on", reply: "Rain moving in. Swapping to covered stops." };
  if (/\b(stopped raining|rain stopped|no more rain|clear skies|sunny again)\b/.test(t))
    return { kind: "rain-off", reply: "Skies clearing. Outdoor spots are back on." };
  if (/\b(wheelchair|step[- ]?free|accessible|mobility|my mom|elevator only)\b/.test(t))
    return { kind: "accessible", reply: "Understood. Rerouting step-free — this path avoids every stair." };
  if (/\b(i like this|start route|start directions|take me|let'?s go|navigate|go there|book it|do it)\b/.test(t))
    return { kind: "start-route", reply: "On our way." };
  if (/\b(make it night|it'?s night|after dark|nighttime)\b/.test(t))
    return { kind: "night", reply: "Turning down the lights." };
  if (/\b(dawn|sunrise|morning light)\b/.test(t))
    return { kind: "dawn", reply: "Bringing up the dawn." };
  return { kind: null };
}

let chatHistory: ChatHistoryEntry[] = [];

function patchNewRoute(
  route: RouteResponse | null,
  extra: Partial<CityState> = {}
): Partial<CityState> {
  return { route, routeProgress: 0, routeWalkStarted: false, ...extra };
}

interface CityState {
  messages: ChatMessage[];
  mood: MoodType;
  geojson: ParisFeatureCollection | null;
  center: [number, number];
  selected: ParisFeature | null;
  hoveredId: string | null;
  route: RouteResponse | null;
  routeProgress: number;
  /** False until user taps Play — arrow and walk animation stay hidden. */
  routeWalkStarted: boolean;
  isThinking: boolean;
  hasSent: boolean;
  error: string | null;
  lastChanged: string[];
  rainMode: boolean;
  liveTranscript: string;
  accessibleMode: boolean;
  userLocation: [number, number] | null;
  userLocationLabel: string;
  liveContext: LiveContext | null;
  setRouteProgress: (t: number) => void;
  setRouteWalkStarted: (v: boolean) => void;
  send: (text: string, intentPatch?: Partial<BackendIntentQuery>) => Promise<void>;
  select: (f: ParisFeature) => Promise<void>;
  hover: (id: string | null) => void;
  clearSelection: () => void;
  planItinerary: (stops: ParisFeature[]) => Promise<void>;
  setRainMode: (on: boolean) => Promise<void>;
  setAccessibleMode: (on: boolean) => void;
  setLiveTranscript: (t: string) => void;
  setUserLocation: (loc: [number, number] | null, label?: string) => void;
  startRouteToSelected: () => Promise<void>;
}

export const useCityStore = create<CityState>((set, get) => {
  const applyIntegrated = async (
    data: IntegratedChatResponse,
    userText: string,
    prevMood: MoodType,
    prevCount: number
  ) => {
    const { result, route, intent, reply } = data;
    const markers = result.mapState.markers;
    const geojson = mapExperienceToGeoJSON(
      markers,
      result.mapState.contextMarkers ?? []
    );
    const places = geojson.features.slice(0, 4);
    const nextMood: MoodType = (intent.mood as MoodType) ?? "general";
    const rainOn = get().rainMode;
    const center = result.mapState.flyTo.center;

    chatHistory = [
      ...chatHistory.slice(-18),
      { role: "user", content: userText },
      { role: "assistant", content: reply },
    ];

    set((s) => ({
      mood: nextMood,
      geojson,
      center,
      ...patchNewRoute(route),
      selected: null,
      isThinking: false,
      error: null,
      messages: [...s.messages, { role: "ai", text: reply, places }],
      lastChanged: diffLabels(
        prevMood,
        nextMood,
        prevCount,
        geojson.features.length,
        rainOn,
        result.experience.name,
        intent.persona
      ),
    }));

    setTimeout(() => set({ lastChanged: [] }), 3200);
    void speak(reply);

    if (intent.persona) {
      const liveContext = await fetchLiveContext(intent.persona);
      const firstStop = result.itinerary.stops[0];
      if (firstStop) {
        useUIStore.getState().setDestination({
          name: firstStop.name,
          address: firstStop.reasons[0] ?? "",
          lon: firstStop.coords[0],
          lat: firstStop.coords[1],
        });
      }
      set({ liveContext });
    }
  };

  const runBackendChat = async (
    text: string,
    intentPatch?: Partial<BackendIntentQuery>
  ) => {
    const prevMood = get().mood;
    const prevCount = get().geojson?.features.length ?? 0;
    set({ isThinking: true, lastChanged: [], error: null });

    try {
      const activePersona = useUIStore.getState().activePersona;
      const patch: Partial<BackendIntentQuery> = { ...intentPatch };
      if (activePersona && !patch.persona) patch.persona = activePersona;
      if (get().rainMode) patch.rainy = true;
      if (get().accessibleMode) patch.accessibility = true;

      const data = await postIntegratedChat(text, patch, chatHistory);
      await applyIntegrated(data, text, prevMood, prevCount);
    } catch (error) {
      set({ isThinking: false });
      throw error;
    }
  };

  return {
    messages: [],
    mood: "general",
    geojson: null,
    center: [2.3522, 48.8566],
    selected: null,
    hoveredId: null,
    route: null,
    routeProgress: 0,
    routeWalkStarted: false,
    isThinking: false,
    hasSent: false,
    error: null,
    lastChanged: [],
    rainMode: false,
    liveTranscript: "",
    accessibleMode: false,
    userLocation: DEFAULT_USER_LOCATION,
    userLocationLabel: DEFAULT_USER_LOCATION_LABEL,
    liveContext: null,

    setLiveTranscript: (t) => set({ liveTranscript: t }),
    setRouteProgress: (t) => set({ routeProgress: Math.max(0, Math.min(1, t)) }),
    setRouteWalkStarted: (v) => set({ routeWalkStarted: v }),
    setUserLocation: (loc, label) =>
      set({
        userLocation: loc,
        userLocationLabel: loc
          ? (label ?? DEFAULT_USER_LOCATION_LABEL)
          : DEFAULT_USER_LOCATION_LABEL,
      }),
    setAccessibleMode: (on) => set({ accessibleMode: on, mood: on ? "relaxing" : get().mood }),

    send: async (text: string, intentPatch?: Partial<BackendIntentQuery>) => {
      const clean = text.trim();
      if (!clean) return;

      set((s) => ({
        messages: [...s.messages, { role: "user", text: clean }],
        hasSent: true,
        liveTranscript: "",
      }));

      const cmd = detectVoiceCommand(clean);
      if (cmd.kind) {
        if (cmd.kind !== "accessible") {
          const reply = cmd.reply ?? "Done.";
          set((s) => ({
            messages: [...s.messages, { role: "ai", text: reply }],
          }));
          void speak(reply);
        }

        switch (cmd.kind) {
          case "rain-on":
            await get().setRainMode(true);
            break;
          case "rain-off":
            await get().setRainMode(false);
            break;
          case "accessible":
            get().setAccessibleMode(true);
            useUIStore.getState().setActivePersona("wheelchair");
            try {
              await runBackendChat(clean, {
                persona: "wheelchair",
                accessibility: true,
              });
            } catch {
              set({
                isThinking: false,
                error: "Couldn't reach Paris — retry?",
                messages: [
                  ...get().messages,
                  { role: "ai", text: "Couldn't reach Paris — is the API running on :3000?" },
                ],
              });
            }
            break;
          case "start-route":
            await get().startRouteToSelected();
            get().setRouteWalkStarted(true);
            break;
          case "night":
            useSceneStore.getState().setHour(22);
            break;
          case "dawn":
            useSceneStore.getState().setHour(6);
            break;
        }
        return;
      }

      try {
        useTraitsStore.getState().ingest(clean);
        await runBackendChat(clean, intentPatch);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Couldn't reach Paris — retry?";
        set({
          isThinking: false,
          error: message,
          messages: [
            ...get().messages,
            { role: "ai", text: message },
          ],
        });
      }
    },

    hover: (id) => set({ hoveredId: id }),
    clearSelection: () => set({ selected: null }),

    select: async (f: ParisFeature) => {
      const [lon, lat] = f.geometry.coordinates as [number, number];
      set({ selected: f });
      const loc = get().userLocation;
      if (loc) {
        try {
          const route = await planRoute([
            { lon: loc[0], lat: loc[1], name: "You" },
            { lon, lat, name: f.properties.name },
          ]);
          set({
            ...patchNewRoute(route),
            lastChanged: [`Route · to ${f.properties.name}`],
          });
          setTimeout(() => set({ lastChanged: [] }), 3200);
        } catch {
          /* ignore routing failure */
        }
      }
    },

    startRouteToSelected: async () => {
      const sel = get().selected;
      const geo = get().geojson;
      const loc = get().userLocation ?? get().center;
      if (sel) {
        const [lon, lat] = sel.geometry.coordinates as [number, number];
        try {
          const route = await planRoute([
            { lon: loc[0], lat: loc[1], name: "You" },
            { lon, lat, name: sel.properties.name },
          ]);
          set({
            ...patchNewRoute(route),
            selected: null,
            lastChanged: [`Route · to ${sel.properties.name}`],
          });
          setTimeout(() => set({ lastChanged: [] }), 3200);
          return;
        } catch {
          /* fall through */
        }
      }
      if (geo && geo.features.length >= 2) {
        await get().planItinerary(geo.features.slice(0, 3));
      }
    },

    planItinerary: async (stops: ParisFeature[]) => {
      if (stops.length < 2) return;
      const start = get().userLocation ?? get().center;
      const waypoints = [
        { lon: start[0], lat: start[1], name: "You" },
        ...stops.map((s) => {
          const [lon, lat] = s.geometry.coordinates as [number, number];
          return { lon, lat, name: s.properties.name };
        }),
      ];
      try {
        const route = await planRoute(waypoints);
        set({
          ...patchNewRoute(route),
          lastChanged: [`Route · ${stops.length} stops`],
        });
        setTimeout(() => set({ lastChanged: [] }), 3200);
      } catch {
        /* ignore */
      }
    },

    setRainMode: async (on: boolean) => {
      const geo = get().geojson;
      set({
        rainMode: on,
        mood: on ? "rainy" : get().mood,
        lastChanged: on
          ? ["Rain-aware", "Swapped rooftop → covered passage"]
          : ["Rain cleared"],
      });
      setTimeout(() => set({ lastChanged: [] }), 3200);
      if (on && geo && geo.features.length >= 2) {
        const covered = geo.features.filter(isRainFriendly).slice(0, 4);
        if (covered.length >= 2) {
          await get().planItinerary(covered);
        }
      }
    },
  };
});
