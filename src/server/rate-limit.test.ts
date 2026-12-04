import { describe, expect, it } from "vitest";
import { retryAfterSeconds, windowStart } from "./rate-limit";

describe("windowStart", () => {
  it("floors a timestamp to its window boundary", () => {
    expect(windowStart(0, 1000)).toBe(0);
    expect(windowStart(1500, 1000)).toBe(1000);
    expect(windowStart(1999, 1000)).toBe(1000);
    expect(windowStart(2000, 1000)).toBe(2000);
  });
});

describe("retryAfterSeconds", () => {
  it("reports whole seconds until the window ends, never below 1", () => {
    expect(retryAfterSeconds(1000, 1000, 1000)).toBe(1);
    expect(retryAfterSeconds(1000, 1000, 1500)).toBe(1);
    expect(retryAfterSeconds(1000, 1000, 1999)).toBe(1);
    expect(retryAfterSeconds(1000, 10_000, 1500)).toBe(10);
  });
});
