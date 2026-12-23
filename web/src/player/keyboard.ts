// Keys for the player and the workspace. See docs/DESIGN.md, section 5. They
// do nothing while someone is typing in a field.
import { useEffect } from "react";
import { useWorkspace } from "../workspace/store";
import { usePlayer } from "./store";

export type Command =
  | { kind: "move"; delta: number }
  | { kind: "play" }
  | { kind: "critical" }
  | { kind: "failure"; dir: 1 | -1 }
  | { kind: "left" }
  | { kind: "view"; view: "review" | "map" }
  | null;

interface Key {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

export function commandFor(e: Key): Command {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const step = e.shiftKey ? 10 : 1;
  if (e.key === "ArrowRight") return { kind: "move", delta: step };
  if (e.key === "ArrowLeft") return { kind: "move", delta: -step };
  if (e.key === " " && !e.shiftKey) return { kind: "play" };
  if (e.key.toLowerCase() === "f" && !e.shiftKey) return { kind: "critical" };
  if (e.key === "[") return { kind: "failure", dir: -1 };
  if (e.key === "]") return { kind: "failure", dir: 1 };
  if (e.key === "\\") return { kind: "left" };
  if (e.key === "1") return { kind: "view", view: "review" };
  if (e.key === "2") return { kind: "view", view: "map" };
  return null;
}

/** The nearest failure before (dir -1) or after (dir 1) the current step, or null. */
export function nearestFailure(failures: number[], index: number, dir: 1 | -1): number | null {
  const sorted = [...failures].sort((a, b) => a - b);
  if (dir > 0) return sorted.find((f) => f > index) ?? null;
  return sorted.findLast((f) => f < index) ?? null;
}

/** Below this width the left panels fold away (docs/WORKSPACE.md, section 2). */
export const NARROW = "(max-width: 1099px)";

export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Listen for the keys. failures are the indices of steps marked as failures;
 *  for now that's the critical step, when there is one. */
export function useKeyboard(failures: number[]) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const command = commandFor(e);
      if (!command) return;
      e.preventDefault(); // stop the page scrolling, and Space pressing a focused button
      const player = usePlayer.getState();
      if (command.kind === "move") player.move(command.delta);
      if (command.kind === "play") player.togglePlay();
      if (command.kind === "critical" && failures[0] !== undefined) player.go(failures[0]);
      if (command.kind === "failure") {
        const to = nearestFailure(failures, player.index, command.dir);
        if (to !== null) player.go(to);
      }
      if (command.kind === "left")
        useWorkspace.getState().toggleLeft(window.matchMedia(NARROW).matches);
      if (command.kind === "view") useWorkspace.getState().setView(command.view);
    };
    // A button presses on Space when the key comes up, so stop that too.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && !isTyping(e.target)) e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [failures]);
}
