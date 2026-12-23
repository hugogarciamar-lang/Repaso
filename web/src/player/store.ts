// The player: which step is on screen and how it is shown. Zustand keeps it in
// one place so the screen, the step list, the timeline and the keyboard all
// read and change the same state.
import { create } from "zustand";

export interface Player {
  count: number; // steps in the run
  index: number; // current step, from 0; the page shows index + 1
  showAfter: boolean; // show the screen after the action instead of before
  playing: boolean;
  focusApp: string | null; // the app pressed on the timeline; others are dimmed
  reset: (count: number, index?: number) => void;
  go: (index: number) => void;
  move: (delta: number) => void;
  toggleAfter: () => void;
  setShowAfter: (after: boolean) => void;
  togglePlay: () => void;
  toggleApp: (app: string) => void;
}

const clamp = (i: number, count: number) => Math.max(0, Math.min(count - 1, i));

export const usePlayer = create<Player>()((set) => ({
  count: 0,
  index: 0,
  showAfter: false,
  playing: false,
  focusApp: null,
  reset: (count, index = 0) =>
    set({ count, index: clamp(index, count), showAfter: false, playing: false, focusApp: null }),
  go: (index) => set((s) => ({ index: clamp(index, s.count) })),
  move: (delta) =>
    set((s) => {
      const index = clamp(s.index + delta, s.count);
      // Playing stops by itself at the last step.
      return { index, playing: s.playing && index < s.count - 1 };
    }),
  toggleAfter: () => set((s) => ({ showAfter: !s.showAfter })),
  setShowAfter: (showAfter) => set({ showAfter }),
  togglePlay: () =>
    set((s) => {
      if (s.playing) return { playing: false };
      // Pressing play on the last step starts again from the first.
      return { playing: true, index: s.index >= s.count - 1 ? 0 : s.index };
    }),
  toggleApp: (app) => set((s) => ({ focusApp: s.focusApp === app ? null : app })),
}));
