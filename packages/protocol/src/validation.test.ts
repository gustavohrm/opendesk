import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION } from "./version";
import { canTransitionSessionState } from "./session";
import { parseProtocolMessage, parseRemoteInputEvent, parseViewerMessage } from "./validation";

describe("validation", () => {
  it("accepts a valid viewer session request", () => {
    const result = parseViewerMessage({
      version: PROTOCOL_VERSION,
      type: "viewer.session.request",
      sessionId: "session-123",
      hostId: "host-123",
      viewerId: "viewer-123",
      sessionCode: "123456",
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.value.type).toBe("viewer.session.request");
    }
  });

  it("rejects a message with an unsupported protocol version", () => {
    const result = parseProtocolMessage({
      version: "9.9.9",
      type: "viewer.session.cancel",
      sessionId: "session-123",
      viewerId: "viewer-123",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("UNSUPPORTED_PROTOCOL_VERSION");
    }
  });

  it("rejects malformed remote input payloads", () => {
    const result = parseRemoteInputEvent({
      type: "pointer-button",
      x: 10,
      y: 20,
      button: 9,
      action: "down",
    });

    expect(result.ok).toBe(false);
  });

  it("keeps remote input gated to active-session semantics", () => {
    expect(canTransitionSessionState({ from: "approved", to: "active" })).toBe(false);
    expect(canTransitionSessionState({ from: "negotiating", to: "active" })).toBe(true);
  });
});
