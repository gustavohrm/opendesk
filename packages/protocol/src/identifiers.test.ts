import { describe, expect, it } from "vitest";
import { isValidActorId, isValidHostId, isValidSessionCode, isValidSessionId, isValidViewerId } from "./identifiers";

describe("identifiers", () => {
  it("accepts valid IDs", () => {
    const validId = "alpha-123._Z";

    expect(isValidSessionId(validId)).toBe(true);
    expect(isValidHostId(validId)).toBe(true);
    expect(isValidViewerId(validId)).toBe(true);
    expect(isValidActorId(validId)).toBe(true);
  });

  it("rejects invalid IDs", () => {
    expect(isValidSessionId("session id")).toBe(false);
    expect(isValidHostId("host/id")).toBe(false);
    expect(isValidViewerId("viewer:id")).toBe(false);
    expect(isValidActorId("actor@id")).toBe(false);
    expect(isValidSessionId(".")).toBe(false);
    expect(isValidHostId("..")).toBe(false);
  });

  it("rejects empty and oversized IDs", () => {
    const oversized = "a".repeat(129);

    expect(isValidSessionId("")).toBe(false);
    expect(isValidSessionId(oversized)).toBe(false);
    expect(isValidHostId("")).toBe(false);
    expect(isValidHostId(oversized)).toBe(false);
    expect(isValidViewerId("")).toBe(false);
    expect(isValidViewerId(oversized)).toBe(false);
    expect(isValidActorId("")).toBe(false);
    expect(isValidActorId(oversized)).toBe(false);
  });

  it("accepts six-digit session codes", () => {
    expect(isValidSessionCode("000000")).toBe(true);
    expect(isValidSessionCode("123456")).toBe(true);
  });

  it("rejects invalid session codes", () => {
    expect(isValidSessionCode("12345")).toBe(false);
    expect(isValidSessionCode("1234567")).toBe(false);
    expect(isValidSessionCode("12a456")).toBe(false);
    expect(isValidSessionCode("12 456")).toBe(false);
    expect(isValidSessionCode("")).toBe(false);
  });
});
