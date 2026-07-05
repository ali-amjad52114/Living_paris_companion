import { createFileRoute } from "@tanstack/react-router";
import { MotionConfig } from "framer-motion";
import { CommandDock } from "@/components/CommandDock";
import { MapCanvas } from "@/components/MapCanvas";
import { PlaceDetail } from "@/components/PlaceDetail";
import { VoiceOrb } from "@/components/VoiceOrb";
import { KnowsYouRing } from "@/components/KnowsYouRing";
import { PipelineViz } from "@/components/PipelineViz";
import { WhatChangedChips } from "@/components/WhatChangedChips";
import { PersonaSidebar } from "@/components/PersonaSidebar";
import { LocationButton } from "@/components/LocationButton";

import { PersonaDestinationPanel } from "@/components/PersonaDestinationPanel";
import { DemoOverlay } from "@/components/DemoOverlay";
import { RouteScrubber } from "@/components/RouteScrubber";
import { moodStyleVars } from "@/lib/moods";
import { useCityStore } from "@/store/useCityStore";
import { usePrefsStore } from "@/store/usePrefsStore";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const mood = useCityStore((s) => s.mood);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "never"}>
      <main
        className="relative h-screen w-screen overflow-hidden"
        style={{ background: "var(--paper)", ...moodStyleVars(mood) }}
      >
        <MapCanvas />

        {/* Ephemeral overlays — minimal chrome */}
        <PipelineViz />
        <WhatChangedChips />
        <KnowsYouRing />

        {/* Persona rail — left side */}
        <PersonaSidebar />

        {/* Top-center: enable / show user location */}
        <LocationButton />

        {/* Persona destination panel */}
        <PersonaDestinationPanel />

        {/* Signature center modal */}
        <PlaceDetail />

        {/* Hero: floating glass voice orb */}
        <VoiceOrb />

        {/* Chat sits under the voice orb */}
        <CommandDock />

        <RouteScrubber />

        {/* Hackathon demo: one-click persona route comparison */}
        <DemoOverlay />
      </main>
    </MotionConfig>
  );
}
