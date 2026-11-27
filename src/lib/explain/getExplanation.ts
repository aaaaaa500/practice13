import type { AvailabilityResult } from "@/lib/availability";
import { toReasonCode, type ExplainInput } from "./reasonCode";
import {
  mockLlmExplain,
  LlmAdapterError,
  validateExplainInput,
} from "./mockLlmAdapter";

// Deterministic fallback shown when the adapter fails, times out, or throws.
// Детерминированный запасной текст, когда адаптер не работает, истекает по тайм-ауту или выбрасывает ошибку.
const FALLBACK_TEXT =
  "An explanation could not be generated right now. See the confirmed status above for the authoritative availability result.";

// Time budget for the adapter. If it does not resolve within this window we
// abandon it and return the fallback. A real (async) adapter can be stopped.
// Временной бюджет для адаптера. Если он не завершается за это время —
// отказываемся от него и возвращаем запасной ответ. Реальный адаптер можно остановить.
const ADAPTER_TIMEOUT_MS = 800;

export interface ExplainOutcome {
  explanation: string;
  ok: boolean;
  fallback: boolean;
}

function buildInput(
  result: AvailabilityResult,
  roomLabel: string,
  startTime: string,
  endTime: string,
): ExplainInput {
  const reasonCode = toReasonCode(result);
  return {
    roomLabel,
    startTime,
    endTime,
    status: result.status,
    reasonCode,
  };
}

/**
 * Races the adapter promise against a timer. If the adapter does not resolve
 * within `ms`, the timer wins and we return a timeout error. The timer is
 * always cleared so we never leak a pending setTimeout.
 *
 * Соревнует промис адаптера с таймером. Если адаптер не завершается за `ms`,
 * побеждает таймер и мы возвращаем ошибку тайм-аута. Таймер всегда
 * очищается, чтобы не допустить утечку setTimeout.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new LlmAdapterError("Adapter exceeded time budget.")),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  }) as Promise<T>;
}

/**
 * Orchestration: builds the input from the deterministic result, calls the
 * (async) MOCK adapter with a real timeout, and always returns a usable
 * explanation. If the adapter fails, times out or throws, a deterministic
 * fallback is returned and `fallback` is true. The availability decision is
 * never changed.
 *
 * Оркестрация: строит вход из детерминированного результата, вызывает
 * (асинхронный) MOCK-адаптер с настоящим тайм-аутом и всегда возвращает
 * пригодный к использованию ответ. При ошибке, тайм-ауте или выбросе
 * исключения возвращается детерминированный запасной ответ, а `fallback`
 * равен true. Решение о доступности никогда не изменяется.
 */
export async function explainAvailability(
  result: AvailabilityResult,
  roomLabel: string,
  startTime: string,
  endTime: string,
): Promise<ExplainOutcome> {
  try {
    const input = buildInput(result, roomLabel, startTime, endTime);
    validateExplainInput(input);
    const { explanation } = await withTimeout(
      Promise.resolve(mockLlmExplain(input)),
      ADAPTER_TIMEOUT_MS,
    );
    return { explanation, ok: true, fallback: false };
  } catch {
    return { explanation: FALLBACK_TEXT, ok: false, fallback: true };
  }
}
