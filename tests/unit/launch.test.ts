import { describe, expect, it } from "vitest";
import { LAUNCH, STEAM_EVENTS, addDays, taskDate, toIcs } from "@/lib/engine/launch";

const fest = LAUNCH.steam.tasks.find((t) => t.id === "st-next")!;

describe("launch plan", () => {
  it("puts Next Fest on Valve's dates, not a fixed number of weeks before release", () => {
    expect(taskDate(fest, "2027-09-10")).toBe("2027-06-14");
    expect(taskDate(fest, "2027-06-26")).toBe("2027-06-14");
  });
  it("falls back to weeks when no known edition fits", () => {
    expect(taskDate(fest, "2027-06-10")).toBe(addDays("2027-06-10", -56));
    expect(taskDate(fest, "2029-01-01")).toBe(addDays("2029-01-01", -56));
  });
  it("has every event the right way round", () => {
    for (const e of STEAM_EVENTS) expect(e.start <= e.end).toBe(true);
  });
  it("writes a calendar whose lines cannot be broken out of", () => {
    const ics = toIcs("x", [{ id: "a", date: "2027-01-02", title: "One, two;\r\nBEGIN:VEVENT", notes: "n" }], new Date("2027-01-01"));
    expect(ics.match(/^BEGIN:VEVENT/gm)).toHaveLength(1);
    expect(ics).toContain("One\\, two\\;");
  });
});
