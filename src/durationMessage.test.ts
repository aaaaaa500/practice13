import { describe, expect, it, vi } from "vitest";
import { rooms, CURRENT_TIME } from "@/data/rooms";
import { checkAvailability } from "@/lib/availability";
import { getRoomBookings } from "@/lib/roomBookings";

// Keep the real getRoomBookings, but let us replace its answer in one test.
// Оставляем настоящую getRoomBookings, но в одном тесте можем подменить ее ответ.
vi.mock("@/lib/roomBookings", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/roomBookings")>();
  return { ...actual, getRoomBookings: vi.fn(actual.getRoomBookings) };
});

// Any room that is not blocked (a blocked room would hide the duration result).
// Любая комната, которая не заблокирована (иначе заблокированная скроет результат).
const room = rooms.find((r) => r.status !== "blocked")!;

// Start = current time + 30 min, so the start is always in the future.
// Начало = текущее время + 30 минут, поэтому начало всегда в будущем.
// (If the current time is after 21:00 the end could pass midnight.)
// (Если сейчас позже 21:00, конец может уйти за полночь.)
const START_MIN =
  CURRENT_TIME.getHours() * 60 + CURRENT_TIME.getMinutes() + 30;

// Turns minutes from midnight into "HH:MM", for example 570 -> "09:30".
// Превращает минуты от полуночи в "HH:MM", например 570 -> "09:30".
function toHHMM(totalMinutes: number): string {
  const h = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const m = String(totalMinutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

// Runs the check for a booking that lasts `minutes` minutes.
// Запускает проверку для брони длиной `minutes` минут.
function check(minutes: number) {
  return checkAvailability(room, toHHMM(START_MIN), toHHMM(START_MIN + minutes));
}

describe("Issue #2 - duration boundary 0 / 120 / 121 minutes", () => {
  it("D1: 0 min is rejected", () => {
    // start = end, so the duration is 0 (rule: duration must be > 0).
    // начало = конец, значит длительность 0 (правило: длительность > 0).
    const result = check(0);
    expect(result.status).toBe("unavailable");
    expect(result.message).toBe("Duration must be greater than 0.");
  });

  it("D2: 120 min is still available", () => {
    // 120 is the maximum, so it must pass. We replace the bookings with an
    // empty list, so no existing booking can block this time.
    // 120 это максимум, значит должно пройти. Подменяем брони пустым списком,
    // чтобы существующая бронь не мешала.
    vi.mocked(getRoomBookings).mockReturnValueOnce([]);
    const result = check(120);
    expect(result.status).toBe("available");
    expect(result.message).toContain("(120 min)");
  });

  it("D3: 121 min is rejected with the new clear message", () => {
    const result = check(121);
    expect(result.status).toBe("unavailable");
    expect(result.message).toBe(
      "Bookings cannot be longer than 120 minutes. Your request is 121 minutes. Please shorten it to 120 minutes or less.",
    );
  });

  it("D4: the 121-min message gives the limit and a next step", () => {
    // Soft check: still works if the wording changes a little later.
    // Мягкая проверка: работает, даже если слова чуть поменяют.
    const result = check(121);
    expect(result.message).toContain("120");
    expect(result.message).toContain("Please shorten");
  });

  it("D5: a 121-min check does not change room or bookings (AC5)", () => {
    const roomBefore = JSON.stringify(room);
    const bookingsBefore = JSON.stringify(getRoomBookings(room.id));

    check(121);

    // The data is the same as before the check.
    // Данные такие же, как до проверки.
    expect(JSON.stringify(room)).toBe(roomBefore);
    expect(JSON.stringify(getRoomBookings(room.id))).toBe(bookingsBefore);
  });
});