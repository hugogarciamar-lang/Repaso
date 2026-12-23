// A handle over the 2px gap between panels. Drag it, or focus it and use the
// arrow keys, to resize. Double-click puts the size back to where it started.
import { useRef } from "react";
import { SIZES, useWorkspace, type Size } from "./store";

const KEY_STEP = 16;
const NAMES: Record<Size, string> = {
  left: "Resize the left panels",
  right: "Resize the step details",
  lower: "Resize the lower panels",
};

/** Which way a pointer move grows the size: the right column and the lower row
 *  grow as the pointer moves left or up. */
function growth(which: Size, dx: number, dy: number): number {
  if (which === "left") return dx;
  if (which === "right") return -dx;
  return -dy;
}

export function Divider({ which }: { which: Size }) {
  const size = useWorkspace((s) => s[which]);
  const resize = useWorkspace((s) => s.resize);
  const start = useRef<{ x: number; y: number; size: number } | null>(null);
  const vertical = which !== "lower"; // a line from top to bottom

  return (
    <div className={`divider divider-${which}`} role="separator" tabIndex={0}
      aria-label={NAMES[which]} aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={size} aria-valuemin={SIZES[which].min} aria-valuemax={SIZES[which].max}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY, size };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (s) resize(which, s.size + growth(which, e.clientX - s.x, e.clientY - s.y));
      }}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
      onDoubleClick={() => resize(which, SIZES[which].start)}
      onKeyDown={(e) => {
        const keys = vertical ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
        const at = keys.indexOf(e.key);
        if (at < 0) return;
        e.preventDefault();
        e.stopPropagation(); // the arrows move the player everywhere else
        const d = at === 0 ? -KEY_STEP : KEY_STEP;
        resize(which, size + growth(which, d, d));
      }} />
  );
}
