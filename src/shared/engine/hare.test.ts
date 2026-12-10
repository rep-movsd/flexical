import { describe, expect, it } from "vitest";
import { HARE_GRACE_MS, HARE_MS, hareBoundary } from "./hare";

describe("hareBoundary", () => {
  it("records nothing when there is no timed run", () => {
    const r = hareBoundary({
      raw: null,
      total: 10,
      prevCount: 0,
      prevPlayed: 0,
      prevStartedAt: 0,
      now: 1000,
    });
    expect(r).toEqual({ count: 0, played: 0, startedAt: 0 });
  });

  it("starts the window on the first timed save and accepts the boundary", () => {
    const r = hareBoundary({
      raw: 3,
      total: 10,
      prevCount: 0,
      prevPlayed: 0,
      prevStartedAt: 0,
      now: 1000,
    });
    expect(r).toEqual({ count: 3, played: 1, startedAt: 1000 });
  });

  it("lets the boundary grow while the window is open", () => {
    const r = hareBoundary({
      raw: 8,
      total: 10,
      prevCount: 3,
      prevPlayed: 1,
      prevStartedAt: 1000,
      now: 1000 + HARE_MS,
    });
    expect(r.count).toBe(8);
  });

  it("never exceeds the number of known words", () => {
    const r = hareBoundary({
      raw: 999,
      total: 4,
      prevCount: 0,
      prevPlayed: 0,
      prevStartedAt: 0,
      now: 0,
    });
    expect(r.count).toBe(4);
  });

  it("freezes the boundary once the window has closed", () => {
    const r = hareBoundary({
      raw: 10,
      total: 10,
      prevCount: 4,
      prevPlayed: 1,
      prevStartedAt: 1000,
      now: 1000 + HARE_MS + HARE_GRACE_MS + 1,
    });
    expect(r.count).toBe(4);
    expect(r.played).toBe(1);
  });

  it("keeps a recorded run when a later save omits the boundary", () => {
    const r = hareBoundary({
      raw: null,
      total: 10,
      prevCount: 6,
      prevPlayed: 1,
      prevStartedAt: 1000,
      now: 2000,
    });
    expect(r.count).toBe(6);
    expect(r.played).toBe(1);
  });
});
