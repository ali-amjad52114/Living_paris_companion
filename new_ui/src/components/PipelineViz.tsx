import { AnimatePresence, motion } from "framer-motion";
import { useCityStore } from "@/store/useCityStore";

const STEPS = ["Intent", "Score", "Filter", "Redraw"] as const;

export function PipelineViz() {
  const thinking = useCityStore((s) => s.isThinking);
  return (
    <AnimatePresence>
      {thinking && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          className="glass pointer-events-none absolute z-20 hidden sm:flex items-center gap-1.5"
          style={{
            top: 24,
            left: "50%",
            transform: "translateX(-50%)",
            padding: "6px 12px",
            borderRadius: 999,
            boxShadow: "var(--shadow-soft)",
          }}
        >
          {STEPS.map((s, i) => (
            <motion.span
              key={s}
              initial={{ opacity: 0.35 }}
              animate={{ opacity: [0.35, 1, 0.35] }}
              transition={{ duration: 1.4, delay: i * 0.35, repeat: Infinity, ease: "easeInOut" }}
              className="text-[10px] uppercase"
              style={{ color: "var(--ink)", letterSpacing: "0.16em", fontWeight: 600 }}
            >
              {s}{i < STEPS.length - 1 && <span style={{ margin: "0 6px", opacity: 0.4 }}>→</span>}
            </motion.span>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
