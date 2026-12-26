import { describe, expect, it } from "vitest";
import { LAUNCH, STEAM_EVENTS, missedFest, schedule, toIcs } from "@/lib/engine/launch";

const at = (launch: string) => Object.fromEntries(schedule("steam", launch).map((x) => [x.task.id, x.date]));

describe("launch plan", () => {
  it("puts Next Fest on Valve's dates, not a fixed number of weeks before release", () => {
    expect(at("2027-09-10")["st-next"]).toBe("2027-06-14");
    expect(at("2027-06-26")["st-next"]).toBe("2027-06-14");
  });
  it("never invents an edition", () => {
    for (const launch of ["2027-05-04", "2027-06-10", "2027-06-21", "2029-01-01"]) {
      expect(at(launch)["st-next"], launch).toBeUndefined();
      expect(missedFest(launch), launch).toContain("not on this plan");
      expect(schedule("steam", launch)).toHaveLength(LAUNCH.steam.tasks.length - 1);
    }
    expect(missedFest("2027-09-10")).toBeNull();
  });
  it("has the demo out before Next Fest, whatever the release date", () => {
    for (const launch of ["2027-06-22", "2027-07-20", "2027-09-10", "2027-11-30", "2027-12-30"]) {
      const d = at(launch);
      for (const id of ["st-page", "st-list", "st-creators", "st-demo", "st-keys"]) expect(d[id] < d["st-next"], `${launch} ${id}`).toBe(true);
      expect(d["st-page"] <= d["st-demo"] && d["st-demo"] <= d["st-keys"], launch).toBe(true);
      // In time for Valve's review deadline.
      expect(d["st-demo"] <= "2027-05-10", launch).toBe(true);
    }
  });
  it("keeps other models on plain weeks, in order", () => {
    for (const model of ["leads", "store", "saas", "mobile"] as const) {
      const rows = schedule(model, "2027-09-10");
      expect(rows).toHaveLength(LAUNCH[model].tasks.length);
      expect([...rows].sort((x, y) => x.date.localeCompare(y.date))).toEqual(rows);
    }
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
