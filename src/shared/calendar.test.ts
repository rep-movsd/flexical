import { describe, expect, it } from "vitest";
import { addMonths, dayAfter, monthGrid, monthOf, weekdayIndex } from "./calendar";

describe("monthOf / addMonths", () => {
  it("extracts the month of a date", () => {
    expect(monthOf("2026-12-07")).toBe("2026-12");
  });

  it("adds months across year boundaries", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-06", 0)).toBe("2026-06");
  });
});

describe("dayAfter", () => {
  it("advances a day across month/year ends", () => {
    expect(dayAfter("2026-12-31")).toBe("2027-01-01");
    expect(dayAfter("2026-02-28")).toBe("2026-03-01");
    expect(dayAfter("2026-06-15")).toBe("2026-06-16");
  });
});

describe("weekdayIndex", () => {
  it("is Monday-first", () => {
    // 2026-12-07 is a Monday.
    expect(weekdayIndex("2026-12-07")).toBe(0);
    expect(weekdayIndex("2026-12-13")).toBe(6);
  });
});

describe("monthGrid", () => {
  it("pads to whole weeks with the 1st in the right column", () => {
    const grid = monthGrid("2026-12"); // 1 Dec 2026 is a Tuesday → one leading null
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe("2026-12-01");
    expect(grid.length % 7).toBe(0);
    expect(grid).toContain("2026-12-31");
  });

  it("produces a length that is a multiple of 7 for a Monday-start month", () => {
    const grid = monthGrid("2026-06"); // 1 Jun 2026 is a Monday
    expect(grid[0]).toBe("2026-06-01");
    expect(grid.length % 7).toBe(0);
  });
});
