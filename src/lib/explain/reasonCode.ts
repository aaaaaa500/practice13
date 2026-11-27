import type { AvailabilityResult } from "@/lib/availability";

// Reason codes derived ONLY from the deterministic checker output.
// checkAvailability remains the authoritative source of truth; this file
// only maps its result to a stable code for downstream explanation tooling.
export type ReasonCode =
  | "AVAILABLE"
  | "INVALID_TIME"
  | "TOO_LONG"
  | "BLOCKED_ROOM"
  | "OVERLAP"
  | "UNKNOWN";

export interface ExplainInput {
  roomLabel: string;
  startTime: string;
  endTime: string;
  status: AvailabilityResult["status"];
  reasonCode: ReasonCode;
}

/**
 * Maps a checkAvailability result to a reasonCode by inspecting the
 * deterministic message. The message wording is owned by checkAvailability
 * and is treated as a stable contract here (see existing tests).
 */
export function toReasonCode(result: AvailabilityResult): ReasonCode {
  if (result.status === "available") return "AVAILABLE";
  if (result.status === "invalid") return "INVALID_TIME";

  // status === "unavailable": disambiguate by the deterministic message text.
  const m = result.message;
  if (m.includes("blocked")) return "BLOCKED_ROOM";
  if (m.includes("longer than")) return "TOO_LONG";
  if (m.includes("is booked from")) return "OVERLAP";
  // Time-validity rejections from the checker (start in past, reversed interval,
  // missing times) are treated as time problems.
  if (m.includes("must be") || m.includes("Please enter both")) return "INVALID_TIME";
  return "UNKNOWN";
}
