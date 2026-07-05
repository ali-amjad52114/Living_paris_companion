import { create } from "zustand";
import { resolveDemoRoutes, type ResolvedDemoRoute } from "@/lib/demoRoutes";

interface DemoState {
  active: boolean;
  loading: boolean;
  error: string | null;
  resolvedRoutes: ResolvedDemoRoute[] | null;
  toggle: () => void;
  activate: () => void;
  deactivate: () => void;
  loadRoutes: () => Promise<void>;
}

export const useDemoStore = create<DemoState>((set, get) => ({
  active: false,
  loading: false,
  error: null,
  resolvedRoutes: null,

  loadRoutes: async () => {
    if (get().resolvedRoutes || get().loading) return;
    set({ loading: true, error: null });
    try {
      const resolvedRoutes = await resolveDemoRoutes();
      set({ resolvedRoutes, loading: false });
    } catch {
      set({ loading: false, error: "Couldn't load street routes" });
    }
  },

  toggle: () => {
    const next = !get().active;
    set({ active: next });
    if (next) void get().loadRoutes();
  },

  activate: () => {
    set({ active: true });
    void get().loadRoutes();
  },

  deactivate: () => set({ active: false }),
}));
