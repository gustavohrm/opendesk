import { describe, expect, it } from "vitest";
import {
  SESSION_STATES,
  TERMINAL_SESSION_STATES,
  canTransitionSessionState,
  isSessionState,
  isTerminalSessionState,
} from "./session";

describe("session", () => {
  it("recognizes valid session states", () => {
    expect(SESSION_STATES).toContain("active");
    expect(isSessionState("approved")).toBe(true);
    expect(isSessionState("unknown")).toBe(false);
  });

  it("recognizes terminal session states", () => {
    expect(TERMINAL_SESSION_STATES).toEqual(["rejected", "completed", "failed", "expired"]);
    expect(isTerminalSessionState("completed")).toBe(true);
    expect(isTerminalSessionState("active")).toBe(false);
  });

  it("allows only approved transitions", () => {
    expect(canTransitionSessionState({ from: "idle", to: "code-issued" })).toBe(true);
    expect(canTransitionSessionState({ from: "awaiting-host-approval", to: "approved" })).toBe(true);
    expect(canTransitionSessionState({ from: "approved", to: "active" })).toBe(false);
    expect(canTransitionSessionState({ from: "active", to: "completed" })).toBe(false);
    expect(canTransitionSessionState({ from: "active", to: "disconnecting" })).toBe(true);
  });
});
