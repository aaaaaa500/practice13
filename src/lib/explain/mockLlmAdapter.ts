import type { ExplainInput, ReasonCode } from "./reasonCode";

// ============================================================================
// MOCK LLM adapter — does NOT call any real API.
// Builds a short templated explanation strictly from the supplied facts.
// ============================================================================

export interface LlmExplanation {
  explanation: string;
}

const MAX_INPUT_LEN = 200;
const MAX_EXPLANATION_LEN = 240;
const MAX_SENTENCES = 2;

export class LlmAdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmAdapterError";
  }
}

export function validateExplainInput(input: unknown): asserts input is ExplainInput {
  if (!input || typeof input !== "object") {
    throw new LlmAdapterError("Invalid input: expected an object.");
  }
  const obj = input as Record<string, unknown>;
  for (const key of ["roomLabel", "startTime", "endTime"] as const) {
    const v = obj[key];
    if (typeof v !== "string" || v.trim() === "") {
      throw new LlmAdapterError(`Invalid input: ${key} must be a non-empty string.`);
    }
    if (v.length > MAX_INPUT_LEN) {
      throw new LlmAdapterError(`Invalid input: ${key} exceeds ${MAX_INPUT_LEN} characters.`);
    }
  }
  if (
    obj.status !== "available" &&
    obj.status !== "unavailable" &&
    obj.status !== "invalid"
  ) {
    throw new LlmAdapterError("Invalid input: status must be a known availability status.");
  }
  const rc = obj.reasonCode as ReasonCode;
  const known: ReasonCode[] = [
    "AVAILABLE",
    "INVALID_TIME",
    "TOO_LONG",
    "BLOCKED_ROOM",
    "OVERLAP",
    "UNKNOWN",
  ];
  if (typeof rc !== "string" || !known.includes(rc)) {
    throw new LlmAdapterError("Invalid input: reasonCode must be a known code.");
  }
}

function countSentences(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/[.!?]+/).filter((s) => s.trim() !== "").length;
}

export function validateLlmOutput(out: unknown): asserts out is LlmExplanation {
  if (!out || typeof out !== "object") {
    throw new LlmAdapterError("Invalid output: expected an object.");
  }
  const explanation = (out as Record<string, unknown>).explanation;
  if (typeof explanation !== "string" || explanation.trim() === "") {
    throw new LlmAdapterError("Invalid output: explanation must be a non-empty string.");
  }
  if (explanation.length > MAX_EXPLANATION_LEN) {
    throw new LlmAdapterError(
      `Invalid output: explanation exceeds ${MAX_EXPLANATION_LEN} characters.`,
    );
  }
  if (countSentences(explanation) > MAX_SENTENCES) {
    throw new LlmAdapterError(`Invalid output: explanation must be at most ${MAX_SENTENCES} sentences.`);
  }
}

function templateFor(input: ExplainInput): string {
  const { roomLabel, startTime, endTime, status, reasonCode } = input;
  const window = `${startTime} to ${endTime}`;
  switch (reasonCode) {
    case "AVAILABLE":
      return `${roomLabel} is available from ${window} based on the current schedule. This is not a confirmed booking.`;
    case "INVALID_TIME":
      return `The requested time for ${roomLabel} was not valid. Please check the ${window} values and try again.`;
    case "TOO_LONG":
      return `The requested window ${window} for ${roomLabel} exceeds the maximum booking length. Shorten the window to 120 minutes or less.`;
    case "BLOCKED_ROOM":
      return `${roomLabel} is blocked and cannot be booked for ${window}. Choose another room.`;
    case "OVERLAP":
      return `${roomLabel} is already booked during part of ${window}. Pick a different time that does not overlap.`;
    case "UNKNOWN":
    default:
      return `Availability for ${roomLabel} from ${window} could not be determined (status: ${status}).`;
  }
}

/**
 * MOCK adapter. Returns a templated explanation built only from `input`.
 * No network calls, no invented booking details, no external data.
 */
export function mockLlmExplain(input: ExplainInput): LlmExplanation {
  validateExplainInput(input);
  const explanation = templateFor(input);
  const out: LlmExplanation = { explanation };
  validateLlmOutput(out);
  return out;
}
