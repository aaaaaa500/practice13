import { describe, it, expect } from "vitest";
import {
  mockLlmExplain,
  validateExplainInput,
  validateLlmOutput,
  LlmAdapterError,
} from "./mockLlmAdapter";
import type { ExplainInput } from "./reasonCode";

const baseInput: ExplainInput = {
  roomLabel: "Athena Hall",
  startTime: "11:00",
  endTime: "12:00",
  status: "available",
  reasonCode: "AVAILABLE",
};

describe("mockLlmExplain", () => {
  it("returns a templated explanation with no invented booking details", () => {
    const { explanation } = mockLlmExplain(baseInput);
    expect(explanation).toContain("Athena Hall");
    expect(explanation).toContain("11:00 to 12:00");
    // Must include the "not a confirmed booking" disclaimer for AVAILABLE.
    expect(explanation).toContain("not a confirmed booking");
  });

  it("produces at most 2 sentences", () => {
    const { explanation } = mockLlmExplain(baseInput);
    const sentences = explanation.trim().split(/[.!?]+/).filter((s) => s.trim() !== "");
    expect(sentences.length).toBeLessThanOrEqual(2);
  });

  it("does not mention other rooms or bookedBy names not in the input", () => {
    const { explanation } = mockLlmExplain({
      roomLabel: "Tesla Lab",
      startTime: "11:30",
      endTime: "12:30",
      status: "unavailable",
      reasonCode: "OVERLAP",
    });
    // Input has no bookedBy info, so the explanation must not invent one.
    expect(explanation).not.toContain("Robotics Lab");
  });
});

describe("validateExplainInput", () => {
  it("rejects empty roomLabel", () => {
    expect(() =>
      validateExplainInput({ ...baseInput, roomLabel: "" }),
    ).toThrow(LlmAdapterError);
  });

  it("rejects non-string startTime", () => {
    expect(() =>
      validateExplainInput({ ...baseInput, startTime: 123 as unknown as string }),
    ).toThrow(LlmAdapterError);
  });

  it("rejects overly long input", () => {
    const long = "x".repeat(201);
    expect(() =>
      validateExplainInput({ ...baseInput, roomLabel: long }),
    ).toThrow(LlmAdapterError);
  });

  it("rejects unknown status", () => {
    expect(() =>
      validateExplainInput({ ...baseInput, status: "maybe" as never }),
    ).toThrow(LlmAdapterError);
  });

  it("rejects unknown reasonCode", () => {
    expect(() =>
      validateExplainInput({ ...baseInput, reasonCode: "BOGUS" as never }),
    ).toThrow(LlmAdapterError);
  });
});

describe("validateLlmOutput", () => {
  it("rejects non-string explanation", () => {
    expect(() => validateLlmOutput({ explanation: 42 })).toThrow(LlmAdapterError);
  });

  it("rejects empty explanation", () => {
    expect(() => validateLlmOutput({ explanation: "   " })).toThrow(LlmAdapterError);
  });

  it("rejects too-long explanation", () => {
    expect(() =>
      validateLlmOutput({ explanation: "x".repeat(241) + "." }),
    ).toThrow(LlmAdapterError);
  });
});
