// The workspace: how big each panel is, which one fills the window, and which
// workspace is open. Sizes are saved in the browser (Zustand's persist), so a
// reload keeps the layout the person made. See docs/WORKSPACE.md, section 2.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type PanelId = "steps" | "frames" | "screen" | "details" | "timeline";
export type View = "review" | "map" | "export";

/** Sizes in CSS pixels: the left column, the right column, the lower row. */
export const SIZES = {
  left: { min: 200, max: 420, start: 272 },
  right: { min: 240, max: 440, start: 288 },
  lower: { min: 200, max: 560, start: 322 },
} as const;
export type Size = keyof typeof SIZES;

export const clampSize = (which: Size, px: number) =>
  Math.round(Math.max(SIZES[which].min, Math.min(SIZES[which].max, px)));

interface Workspace {
  left: number;
  right: number;
  lower: number;
  leftHidden: boolean; // `\` on a wide window: the left column folds away
  leftOpen: boolean; // `\` on a narrow window: the left panels open over the screen
  maximized: PanelId | null;
  view: View;
  resize: (which: Size, px: number) => void;
  toggleMaximized: (panel: PanelId) => void;
  toggleLeft: (narrow: boolean) => void;
  setView: (view: View) => void;
}

export const useWorkspace = create<Workspace>()(
  persist(
    (set) => ({
      left: SIZES.left.start,
      right: SIZES.right.start,
      lower: SIZES.lower.start,
      leftHidden: false,
      leftOpen: false,
      maximized: null,
      view: "review",
      resize: (which, px) => set({ [which]: clampSize(which, px) }),
      toggleMaximized: (panel) => set((s) => ({ maximized: s.maximized === panel ? null : panel })),
      toggleLeft: (narrow) =>
        set((s) => (narrow ? { leftOpen: !s.leftOpen } : { leftHidden: !s.leftHidden })),
      setView: (view) => set({ view, maximized: null }),
    }),
    {
      name: "repaso.workspace",
      version: 1,
      // Only the layout is remembered. The view and a filled panel start fresh.
      partialize: (s) => ({ left: s.left, right: s.right, lower: s.lower, leftHidden: s.leftHidden }),
    },
  ),
);
