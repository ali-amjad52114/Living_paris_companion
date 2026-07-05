import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Footprints, Pause, Play } from "lucide-react";
import { progressToMinutes } from "@/lib/route-progress";
import { useCityStore } from "@/store/useCityStore";
import { usePrefsStore } from "@/store/usePrefsStore";

const ROUTE_COLOR = "#C77E6A";

export function RouteScrubber() {
  const route = useCityStore((s) => s.route);
  const progress = useCityStore((s) => s.routeProgress);
  const routeWalkStarted = useCityStore((s) => s.routeWalkStarted);
  const setProgress = useCityStore((s) => s.setRouteProgress);
  const setRouteWalkStarted = useCityStore((s) => s.setRouteWalkStarted);
  const reduced = usePrefsStore((s) => s.reducedMotion);

  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);

  const stopPlay = useCallback(() => {
    setPlaying(false);
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const startWalk = useCallback(() => {
    setRouteWalkStarted(true);
    if (progress <= 0) setProgress(0);
    if (!reduced) setPlaying(true);
  }, [progress, reduced, setProgress, setRouteWalkStarted]);

  useEffect(() => {
    if (!route) stopPlay();
  }, [route, stopPlay]);

  useEffect(() => {
    if (!playing || !route || !routeWalkStarted || reduced) return;

    const durationMs = Math.max(route.durationMinutes * 60_000, 8000);
    const startProgress = useCityStore.getState().routeProgress;
    const t0 = performance.now();

    const tick = (now: number) => {
      const next = Math.min(1, startProgress + (now - t0) / durationMs);
      setProgress(next);
      if (next >= 1) {
        stopPlay();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, route, routeWalkStarted, reduced, setProgress, stopPlay]);

  if (!route) return null;

  const elapsed = progressToMinutes(route.durationMinutes, progress);
  const remaining = Math.max(0, route.durationMinutes - elapsed);
  const walkedKm = (route.distanceMeters / 1000) * progress;

  return (
    <AnimatePresence>
      <motion.div
        key="route-scrubber"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
        className="pointer-events-auto fixed z-40 left-1/2 -translate-x-1/2"
        style={{
          bottom: "calc(132px + env(safe-area-inset-bottom))",
          width: "min(420px, calc(100vw - 24px))",
        }}
      >
        <div
          className="glass-strong"
          style={{
            padding: "12px 14px 10px",
            borderRadius: 20,
            boxShadow: "var(--shadow-card)",
            border: `1px solid color-mix(in oklab, ${ROUTE_COLOR} 35%, white)`,
          }}
        >
          {!routeWalkStarted ? (
            <div className="flex flex-col gap-2">
              <p style={{ fontSize: 12, color: "var(--ink-2)", fontWeight: 500 }}>
                Route ready · {Math.round(route.durationMinutes)} min ·{" "}
                {(route.distanceMeters / 1000).toFixed(1)} km
              </p>
              <button
                type="button"
                onClick={startWalk}
                className="flex w-full items-center justify-center gap-2 rounded-full"
                style={{
                  padding: "11px 16px",
                  background: ROUTE_COLOR,
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 700,
                  boxShadow: "0 8px 24px color-mix(in oklab, #C77E6A 45%, transparent)",
                }}
              >
                <Play size={16} fill="#fff" />
                Play route
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Footprints size={14} strokeWidth={2} style={{ color: ROUTE_COLOR }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>
                    {Math.round(elapsed)} min
                  </span>
                  <span style={{ fontSize: 12, color: "var(--ink-3)" }}>
                    / {Math.round(route.durationMinutes)} min
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span style={{ fontSize: 11.5, color: "var(--ink-2)", fontWeight: 500 }}>
                    {walkedKm.toFixed(1)} / {(route.distanceMeters / 1000).toFixed(1)} km
                  </span>
                  {!reduced && (
                    <button
                      type="button"
                      onClick={() => (playing ? stopPlay() : setPlaying(true))}
                      aria-label={playing ? "Pause route preview" : "Resume route preview"}
                      className="grid size-7 place-items-center rounded-full"
                      style={{
                        background: "color-mix(in oklab, var(--accent) 18%, white)",
                        color: "var(--accent-text)",
                      }}
                    >
                      {playing ? <Pause size={12} /> : <Play size={12} />}
                    </button>
                  )}
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => {
                  stopPlay();
                  setProgress(Number(e.target.value) / 1000);
                }}
                aria-label="Move along route"
                className="w-full cursor-pointer accent-[#C77E6A]"
                style={{ height: 6 }}
              />

              <div
                className="flex justify-between mt-1.5"
                style={{ fontSize: 10.5, color: "var(--ink-3)" }}
              >
                <span>Start</span>
                <span>{Math.round(remaining)} min left</span>
                <span>Destination</span>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
