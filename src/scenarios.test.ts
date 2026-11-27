import { describe, it, expect } from "vitest";
import { checkAvailability } from "@/lib/availability";
import { rooms, bookings } from "@/data/rooms";

const getRoom = (id: string) => rooms.find((room) => room.id === id)!;

// CURRENT_TIME is 2026-10-07T10:00:00 (fixed fixture).
// Fixture bookings used below:
//   r1 Athena Hall (open): 09:00-10:30, 13:00-14:00
//   r2 Tesla Lab  (open): 11:00-12:00
//   r4 Newton Study (blocked): 14:00-15:00
//   r5 Da Vinci Studio (open): 15:30-16:30

describe("availability scenarios", () => {
  it("1. future free slot is available", () => {
    const result = checkAvailability(getRoom("r1"), "11:00", "12:00");
    expect(result.status).toBe("available");
  });

  it("2. booking overlap is unavailable", () => {
    const result = checkAvailability(getRoom("r2"), "11:30", "12:30");
    expect(result.status).toBe("unavailable");
  });

  it("3. blocked room is unavailable", () => {
    const result = checkAvailability(getRoom("r4"), "12:00", "13:00");
    expect(result.status).toBe("unavailable");
  });

  it("4. duration 0 is unavailable", () => {
    const result = checkAvailability(getRoom("r5"), "11:00", "11:00");
    expect(result.status).toBe("unavailable");
  });

  it("5. duration 121 min is unavailable", () => {
    const result = checkAvailability(getRoom("r5"), "11:00", "13:01");
    expect(result.status).toBe("unavailable");
  });

  it("6. past start time is unavailable", () => {
    const result = checkAvailability(getRoom("r5"), "09:00", "09:30");
    expect(result.status).toBe("unavailable");
  });

  it("7. adjacent non-overlapping booking is available", () => {
    // r2 is booked 11:00-12:00; a request ending exactly at 11:00 touches but does not overlap.
    const result = checkAvailability(getRoom("r2"), "10:30", "11:00");
    expect(result.status).toBe("available");
  });

  it("8. booking data is unchanged after a check", () => {
    const before = JSON.stringify(bookings);
    checkAvailability(getRoom("r1"), "11:00", "12:00");
    expect(JSON.stringify(bookings)).toBe(before);
  });
});
