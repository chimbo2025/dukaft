import { describe, expect, it } from "vitest";
import { addDays, businessDate, isIsoDate, validateBusinessDate, weekdayShort } from "./dates";

describe("businessDate", () => {
  it("uses Zanzibar time, which is UTC+3", () => {
    expect(businessDate(new Date("2026-12-07T12:00:00Z"))).toBe("2026-12-07");
  });

  it.each([
    ["00:00 local", "2026-12-07T21:00:00Z"],
    ["01:30 local", "2026-12-07T22:30:00Z"],
    ["02:59 local", "2026-12-07T23:59:00Z"],
  ])("is already the next day between midnight and 3 a.m. (%s)", (_label, utc) => {
    expect(businessDate(new Date(utc))).toBe("2026-12-08");
  });

  it("is still the same day just before local midnight", () => {
    expect(businessDate(new Date("2026-12-07T20:59:59Z"))).toBe("2026-12-07");
  });

  it("crosses the year correctly", () => {
    expect(businessDate(new Date("2026-12-31T21:30:00Z"))).toBe("2027-01-01");
  });
});

describe("isIsoDate", () => {
  it.each(["2026-12-07", "2028-02-29"])("accepts %s", (d) => expect(isIsoDate(d)).toBe(true));
  it.each(["", "2026-13-01", "2026-02-30", "2027-02-29", "07/12/2026", "2026-12-7"])(
    "rejects %j",
    (d) => expect(isIsoDate(d)).toBe(false),
  );
});

describe("addDays", () => {
  it("moves across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("refuses an invalid date", () => {
    expect(() => addDays("2026-02-30", 1)).toThrow();
  });
});

describe("weekdayShort", () => {
  it("names the weekday of the date itself", () => {
    expect(weekdayShort("2026-12-07")).toBe("Mon");
  });
});

describe("validateBusinessDate", () => {
  const today = "2026-12-07";

  it("accepts today and past dates", () => {
    expect(validateBusinessDate(today, today)).toEqual({ ok: true, value: today });
    expect(validateBusinessDate("2026-11-30", today)).toEqual({ ok: true, value: "2026-11-30" });
  });

  it("rejects an empty date", () => {
    expect(validateBusinessDate("  ", today)).toEqual({ ok: false, error: "required" });
  });

  it("rejects an impossible date", () => {
    expect(validateBusinessDate("2026-02-30", today)).toEqual({ ok: false, error: "invalid" });
  });

  it("rejects a future date", () => {
    expect(validateBusinessDate("2026-12-08", today)).toEqual({ ok: false, error: "future" });
  });

  it("uses the shop's today when none is given", () => {
    expect(validateBusinessDate(businessDate()).ok).toBe(true);
  });
});
