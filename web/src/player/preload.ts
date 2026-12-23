// Load the screens just ahead (5) and behind (2), so changing step shows an
// image the browser already has. Blob addresses never change, so the browser
// cache keeps them.
import { useEffect } from "react";
import { blobUrl } from "../api/client";
import type { Step } from "../api/types";

const AHEAD = 5;
const BEHIND = 2;

export function usePreload(runId: string, steps: Step[], index: number, showAfter: boolean) {
  useEffect(() => {
    const images: HTMLImageElement[] = [];
    for (let i = index - BEHIND; i <= index + AHEAD; i++) {
      const step = steps[i];
      if (!step || i === index) continue;
      const obs = showAfter && step.after ? step.after : step.before;
      const img = new Image();
      img.src = blobUrl(runId, obs.image);
      images.push(img);
    }
    return () => images.forEach((img) => (img.src = ""));
  }, [runId, steps, index, showAfter]);
}

/** While playing, move one step every PLAY_MS. */
export const PLAY_MS = 500;
