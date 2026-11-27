import { describe, it, expect, vi, afterEach } from "vitest";
import { explainAvailability } from "./getExplanation";
import { checkAvailability } from "@/lib/availability";
import { rooms } from "@/data/rooms";
import { mockLlmExplain, LlmAdapterError } from "./mockLlmAdapter";

// Replace the adapter at the module boundary so individual tests can make it
// throw or behave slowly. The default delegates to the real implementation,
// so the existing tests are unaffected.
// Заменяем адаптер на границе модуля, чтобы отдельные тесты могли заставить
// его выбрасывать исключение или работать медленно. По умолчанию делегируется
// к настоящей реализации, поэтому существующие тесты не затрагиваются.
vi.mock("./mockLlmAdapter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./mockLlmAdapter")>();
  return { ...actual, mockLlmExplain: vi.fn(actual.mockLlmExplain) };
});

const getRoom = (id: string) => rooms.find((r) => r.id === id)!;

afterEach(() => {
  vi.mocked(mockLlmExplain).mockReset();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("explainAvailability", () => {
  it("returns an explanation for an available result without changing the decision", async () => {
    const result = checkAvailability(getRoom("r5"), "11:00", "11:30");
    const outcome = await explainAvailability(result, "Da Vinci Studio", "11:00", "11:30");
    expect(outcome.ok).toBe(true);
    expect(outcome.fallback).toBe(false);
    expect(outcome.explanation).toContain("Da Vinci Studio");
  });

  it("returns a fallback when given an invalid room label", async () => {
    const result = checkAvailability(getRoom("r5"), "11:00", "11:30");
    const outcome = await explainAvailability(result, "", "11:00", "11:30");
    expect(outcome.ok).toBe(false);
    expect(outcome.fallback).toBe(true);
    expect(outcome.explanation.length).toBeGreaterThan(0);
  });

  it("never alters the underlying availability status", async () => {
    const result = checkAvailability(getRoom("r2"), "11:30", "12:30");
    const before = result.status;
    await explainAvailability(result, "Tesla Lab", "11:30", "12:30");
    expect(result.status).toBe(before);
  });

  it("returns a deterministic fallback and does not change the decision when the adapter throws", async () => {
    vi.mocked(mockLlmExplain).mockImplementation(() => {
      throw new LlmAdapterError("Simulated API failure.");
    });

    const result = checkAvailability(getRoom("r5"), "11:00", "11:30");
    const statusBefore = result.status;
    const outcome = await explainAvailability(result, "Da Vinci Studio", "11:00", "11:30");

    // Fallback is deterministic and flagged.
    // Запасной ответ детерминирован и помечен.
    expect(outcome.ok).toBe(false);
    expect(outcome.fallback).toBe(true);
    expect(outcome.explanation).toMatch(/could not be generated/i);

    // Availability decision is untouched.
    // Решение о доступности не изменено.
    expect(result.status).toBe(statusBefore);
  });

  it("returns the fallback when the adapter exceeds the time budget", async () => {
    // Use fake timers so we control setTimeout without real wall-clock waiting.
    // The slow adapter resolves after a delay longer than the 800ms budget.
    // Используем фейковые таймеры, чтобы управлять setTimeout без реального
    // ожидания. Медленный адаптер разрешается после задержки дольше 800мс.
    vi.useFakeTimers();

    vi.mocked(mockLlmExplain).mockImplementation(() => {
      // Return a promise that resolves only after the timeout would fire.
      // Возвращаем промис, который разрешится только после срабатывания тайм-аута.
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({ explanation: "Da Vinci Studio is available from 11:00 to 11:30." });
        }, 2000);
      }) as unknown as ReturnType<typeof mockLlmExplain>;
    });

    const result = checkAvailability(getRoom("r5"), "11:00", "11:30");
    const outcomePromise = explainAvailability(result, "Da Vinci Studio", "11:00", "11:30");

    // Advance fake time past the 800ms budget so the timeout wins the race.
    // Продвигаем фейковое время за пределы 800мс бюджета, чтобы тайм-аут победил.
    await vi.advanceTimersByTimeAsync(1000);

    const outcome = await outcomePromise;

    expect(outcome.ok).toBe(false);
    expect(outcome.fallback).toBe(true);
    expect(outcome.explanation).toMatch(/could not be generated/i);
  });
});
