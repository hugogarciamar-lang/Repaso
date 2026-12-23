import { expect, it } from "vitest";
import type { Step } from "./api/types";
import { clock, elapsedMs, seconds } from "./format";

it("writes times like a clock", () => {
  expect(clock(0)).toBe("0:00");
  expect(clock(1715_000)).toBe("28:35");
  expect(clock(41 * 60_000)).toBe("41:00");
  expect(clock(3723_000)).toBe("1:02:03");
});

it("leaves unknown times empty instead of guessing", () => {
  const step = { t_start_ms: null, t_end_ms: null } as Step;
  expect(elapsedMs([step], step)).toBeNull();
  expect(seconds(null)).toBe("");
});
