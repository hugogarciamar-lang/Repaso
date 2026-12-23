// Keys for the player. See docs/DESIGN.md, section 5. They do nothing while
// someone is typing in a field.
import { useEffect } from "react";
import { usePlayer } from "./store";

export type Command =
  | { kind: "move"; delta: number }
  | { kind: "play" }
  | { kind: "critical" }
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
  return null;
}

export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Listen for the player's keys. critical is the critical step's index, or null. */
export function useKeyboard(critical: number | null) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const command = commandFor(e);
      if (!command) return;
      e.preventDefault(); // stop the page scrolling, and Space pressing a focused button
      const player = usePlayer.getState();
      if (command.kind === "move") player.move(command.delta);
      if (command.kind === "play") player.togglePlay();
      if (command.kind === "critical" && critical !== null) player.go(critical);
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
  }, [critical]);
}
