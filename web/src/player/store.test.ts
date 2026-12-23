import { beforeEach, describe, expect, it } from "vitest";
import { usePlayer } from "./store";

const player = () => usePlayer.getState();

describe("the player", () => {
  beforeEach(() => player().reset(318));

  it("goes from the first step to the last, one at a time", () => {
    for (let i = 0; i < 400; i++) player().move(1);
    expect(player().index).toBe(317);
  });

  it("never leaves the run", () => {
    player().move(-10);
    expect(player().index).toBe(0);
    player().go(9999);
    expect(player().index).toBe(317);
  });

  it("jumps ten steps", () => {
    player().go(200);
    player().move(10);
    expect(player().index).toBe(210);
  });

  it("stops playing at the last step, and plays again from the start", () => {
    player().go(316);
    player().togglePlay();
    player().move(1);
    expect(player().playing).toBe(false);
    player().togglePlay();
    expect([player().index, player().playing]).toEqual([0, true]);
  });

  it("starts a new run at the step it is given", () => {
    player().reset(318, 217);
    expect(player().index).toBe(217);
  });
});
