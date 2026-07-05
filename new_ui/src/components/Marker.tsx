import { motion, AnimatePresence } from "framer-motion";
import type { ParisFeature } from "@/lib/types";
import { useCityStore } from "@/store/useCityStore";
import { rainDim, isRainFriendly } from "@/lib/rainMode";

interface Props {
  feature: ParisFeature;
  index: number;
  selected: boolean;
  onClick: () => void;
}

function badgeFor(f: ParisFeature, rainMode: boolean, accessibleMode: boolean): string | null {
  if (accessibleMode && f.properties.accessible) return "Step-free";
  if (rainMode && isRainFriendly(f)) return "Covered";
  if (f.properties.romantic) return "Date-friendly";
  if (f.properties.quiet) return "Quiet";
  if (f.properties.tags?.includes("view") || f.properties.tags?.includes("sunset")) return "★ View";
  if (f.properties.tags?.includes("bakery") || f.properties.tags?.includes("coffee")) return "★ Top rated";
  if (f.properties.familyFriendly) return "Family";
  if (f.properties.indoor) return "Indoor";
  return null;
}

export function ParisMarker({ feature, index, selected, onClick }: Props) {
  const hoveredId = useCityStore((s) => s.hoveredId);
  const hover = useCityStore((s) => s.hover);
  const rainMode = useCityStore((s) => s.rainMode);
  const accessibleMode = useCityStore((s) => s.accessibleMode);
  const isHover = hoveredId === feature.properties.id;
  const active = selected || isHover;
  const dim = rainMode ? rainDim(feature) : 1;
  const badge = badgeFor(feature, rainMode, accessibleMode);

  return (
    <div className="relative -translate-x-1/2 -translate-y-1/2" style={{ pointerEvents: "auto" }}>
      {/* Floating glass badge chip above the pin */}
      <AnimatePresence>
        {badge && dim > 0.5 && (
          <motion.span
            key={badge}
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: dim, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.9 }}
            transition={{
              type: "spring", stiffness: 260, damping: 22,
              delay: Math.min(index * 0.04, 0.4) + 0.18,
            }}
            className="glass-strong absolute left-1/2 -translate-x-1/2 whitespace-nowrap"
            style={{
              bottom: 26,
              padding: "3px 9px",
              borderRadius: 999,
              fontSize: 10.5,
              fontWeight: 500,
              letterSpacing: "0.02em",
              color: "var(--ink)",
              border: "1px solid var(--line-strong)",
              boxShadow: "0 4px 12px rgba(28,26,22,0.16)",
            }}
          >
            {badge}
          </motion.span>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onMouseEnter={() => hover(feature.properties.id)}
        onMouseLeave={() => hover(null)}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: dim }}
        exit={{ scale: 0, opacity: 0 }}
        transition={{
          type: "spring", stiffness: 300, damping: 20,
          delay: Math.min(index * 0.04, 0.4),
        }}
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.94 }}
        className="relative cursor-pointer"
        aria-label={feature.properties.name}
        style={{ transformOrigin: "center", background: "transparent", border: 0, padding: 0 }}
      >
        {active && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
            style={{
              width: 22, height: 22,
              marginLeft: -11, marginTop: -11,
              border: "2px solid var(--accent)",
              opacity: 0.55,
              animation: "lp-pulse-ring 1.8s var(--ease-out) infinite",
            }}
          />
        )}
        <span
          className="block rounded-full"
          style={{
            width: active ? 18 : 14,
            height: active ? 18 : 14,
            background: "var(--accent)",
            border: "3px solid var(--paper-2)",
            boxShadow: active
              ? "0 6px 18px rgba(28,26,22,0.32), 0 0 0 1px var(--accent-line)"
              : "0 3px 10px rgba(28,26,22,0.22)",
            transition: "width 0.25s var(--ease-spring), height 0.25s var(--ease-spring), box-shadow 0.25s var(--ease-out)",
          }}
        />
      </motion.button>
    </div>
  );
}
