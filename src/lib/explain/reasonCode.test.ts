import { describe, it, expect } from "vitest";
import { toReasonCode } from "./reasonCode";
import { checkAvailability } from "@/lib/availability";
import { rooms } from "@/data/rooms";

const getRoom = (id: string) => rooms.find((r) => r.id === id)!;

describe("toReasonCode", () => {
  it("available -> AVAILABLE", () => {
    const r = checkAvailability(getRoom("r5"), "11:00", "11:30");
    expect(toReasonCode(r)).toBe("AVAILABLE");
  });

  it("malformed time -> INVALID_TIME", () => {
    const r = checkAvailability(getRoom("r5"), "abc", "23:00");
    expect(toReasonCode(r)).toBe("INVALID_TIME");
  });

  it("too long -> TOO_LONG", () => {
    const r = checkAvailability(getRoom("r5"), "11:00", "13:01");
    expect(toReasonCode(r)).toBe("TOO_LONG");
  });

  it("blocked room -> BLOCKED_ROOM", () => {
    const r = checkAvailability(getRoom("r4"), "12:00", "13:00");
    expect(toReasonCode(r)).toBe("BLOCKED_ROOM");
  });

  it("overlap -> OVERLAP", () => {
    const r = checkAvailability(getRoom("r2"), "11:30", "12:30");
    expect(toReasonCode(r)).toBe("OVERLAP");
  });

  it("start before end in past -> unavailable maps to a known code (not UNKNOWN)", () => {
    const r = checkAvailability(getRoom("r5"), "09:00", "09:30");
    const code = toReasonCode(r);
    expect(code).not.toBe("UNKNOWN");
  });

  // ---- Guard tests: exercise the REAL checkAvailability for each reasonCode
  // and assert the exact code. None of these may return UNKNOWN.
  // ---- Защитные тесты: вызывают настоящую checkAvailability для каждого
  // reasonCode и проверяют точный код. Ни один не должен вернуть UNKNOWN.

  describe("guard tests with real checkAvailability", () => {
    // available -> AVAILABLE
    // доступно -> AVAILABLE
    it("available -> AVAILABLE (guard)", () => {
      const r = checkAvailability(getRoom("r5"), "11:00", "11:30");
      expect(r.status).toBe("available");
      expect(toReasonCode(r)).toBe("AVAILABLE");
    });

    // blocked room -> BLOCKED_ROOM
    // заблокированная аудитория -> BLOCKED_ROOM
    it("blocked room -> BLOCKED_ROOM (guard)", () => {
      const r = checkAvailability(getRoom("r4"), "12:00", "13:00");
      expect(r.status).toBe("unavailable");
      expect(toReasonCode(r)).toBe("BLOCKED_ROOM");
    });

    // real overlap -> OVERLAP
    // реальное наложение -> OVERLAP
    it("real overlap -> OVERLAP (guard)", () => {
      const r = checkAvailability(getRoom("r2"), "11:30", "12:30");
      expect(r.status).toBe("unavailable");
      expect(toReasonCode(r)).toBe("OVERLAP");
    });

    // longer than 120 min -> TOO_LONG
    // длиннее 120 минут -> TOO_LONG
    it("longer than 120 min -> TOO_LONG (guard)", () => {
      const r = checkAvailability(getRoom("r5"), "11:00", "13:01");
      expect(r.status).toBe("unavailable");
      expect(toReasonCode(r)).toBe("TOO_LONG");
    });

    // start in the past -> INVALID_TIME
    // начало в прошлом -> INVALID_TIME
    it("start in the past -> INVALID_TIME (guard)", () => {
      const r = checkAvailability(getRoom("r5"), "09:00", "09:30");
      expect(r.status).toBe("unavailable");
      expect(toReasonCode(r)).toBe("INVALID_TIME");
    });

    // start after end -> INVALID_TIME
    // начало позже конца -> INVALID_TIME
    it("start after end -> INVALID_TIME (guard)", () => {
      const r = checkAvailability(getRoom("r5"), "14:00", "12:00");
      expect(r.status).toBe("unavailable");
      expect(toReasonCode(r)).toBe("INVALID_TIME");
    });

    // None of the guard cases above may return UNKNOWN.
    // Ни один из защитных случаев выше не должен вернуть UNKNOWN.
    it("none of the guard cases return UNKNOWN", () => {
      const cases = [
        checkAvailability(getRoom("r5"), "11:00", "11:30"),
        checkAvailability(getRoom("r4"), "12:00", "13:00"),
        checkAvailability(getRoom("r2"), "11:30", "12:30"),
        checkAvailability(getRoom("r5"), "11:00", "13:01"),
        checkAvailability(getRoom("r5"), "09:00", "09:30"),
        checkAvailability(getRoom("r5"), "14:00", "12:00"),
      ];
      for (const r of cases) {
        expect(toReasonCode(r)).not.toBe("UNKNOWN");
      }
    });
  });
});
