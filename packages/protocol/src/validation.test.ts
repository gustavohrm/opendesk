import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION } from "./version";
import { canTransitionSessionState } from "./session";
import {
  isKnownProtocolErrorCode,
  parseHostMessage,
  parseProtocolMessage,
  parseRemoteInputEvent,
  parseSignalingMessage,
  parseViewerMessage,
} from "./validation";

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

  it("accepts a valid host message", () => {
    const result = parseHostMessage({
      version: PROTOCOL_VERSION,
      type: "host.session.approve",
      sessionId: "session-123",
      hostId: "host-123",
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.value.type).toBe("host.session.approve");
    }
  });

  it("accepts a valid signaling message", () => {
    const result = parseSignalingMessage({
      version: PROTOCOL_VERSION,
      type: "session.approved",
      sessionId: "session-123",
      hostId: "host-123",
      viewerId: "viewer-123",
    });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.value.type).toBe("session.approved");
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

  it("rejects viewer.session.request with an invalid session code", () => {
    const result = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "viewer.session.request",
      sessionId: "session-123",
      hostId: "host-123",
      viewerId: "viewer-123",
      sessionCode: "12AB56",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_MESSAGE");
    }
  });

  it("rejects host.session.reject with an invalid rejection reason", () => {
    const result = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "host.session.reject",
      sessionId: "session-123",
      hostId: "host-123",
      reason: "BAD_REASON",
    });

    expect(result.ok).toBe(false);
  });

  it("rejects session.state.changed with an invalid session state", () => {
    const result = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "session.state.changed",
      sessionId: "session-123",
      state: "totally-invalid",
    });

    expect(result.ok).toBe(false);
  });

  it("rejects error messages with an invalid protocol error code", () => {
    const result = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "error",
      sessionId: "session-123",
      code: "BOGUS_CODE",
      message: "something broke",
    });

    expect(result.ok).toBe(false);
  });

  it("viewer parser rejects host messages", () => {
    const result = parseViewerMessage({
      version: PROTOCOL_VERSION,
      type: "host.session.approve",
      sessionId: "session-123",
      hostId: "host-123",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_MESSAGE");
    }
  });

  it("host parser rejects viewer messages", () => {
    const result = parseHostMessage({
      version: PROTOCOL_VERSION,
      type: "viewer.signal.offer",
      sessionId: "session-123",
      viewerId: "viewer-123",
      sdp: "v=0",
    });

    expect(result.ok).toBe(false);
  });

  it("viewer parser rejects signaling messages", () => {
    const result = parseViewerMessage({
      version: PROTOCOL_VERSION,
      type: "session.approved",
      sessionId: "session-123",
      hostId: "host-123",
      viewerId: "viewer-123",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_MESSAGE");
    }
  });

  it("host parser rejects signaling messages", () => {
    const result = parseHostMessage({
      version: PROTOCOL_VERSION,
      type: "session.approved",
      sessionId: "session-123",
      hostId: "host-123",
      viewerId: "viewer-123",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_MESSAGE");
    }
  });

  it("signaling parser rejects viewer and host messages", () => {
    const viewerResult = parseSignalingMessage({
      version: PROTOCOL_VERSION,
      type: "viewer.session.cancel",
      sessionId: "session-123",
      viewerId: "viewer-123",
    });

    const hostResult = parseSignalingMessage({
      version: PROTOCOL_VERSION,
      type: "host.session.disconnect",
      sessionId: "session-123",
      hostId: "host-123",
      reason: "done",
    });

    expect(viewerResult.ok).toBe(false);
    expect(hostResult.ok).toBe(false);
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

  it("rejects malformed signal.ice.relay payloads", () => {
    const result = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "signal.ice.relay",
      sessionId: "session-123",
      actorId: "viewer-123",
      candidate: "candidate:1 1 UDP 2122252543 10.0.0.1 12345 typ host",
      sdpMid: "0",
      sdpMLineIndex: "0",
    });

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.error.code).toBe("INVALID_MESSAGE");
    }
  });

  it("rejects negative or fractional sdpMLineIndex values", () => {
    const negativeResult = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "signal.ice.relay",
      sessionId: "session-123",
      actorId: "viewer-123",
      candidate: "candidate:1 1 UDP 2122252543 10.0.0.1 12345 typ host",
      sdpMid: "0",
      sdpMLineIndex: -1,
    });

    const fractionalResult = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "host.signal.ice",
      sessionId: "session-123",
      hostId: "host-123",
      candidate: "candidate:1 1 UDP 2122252543 10.0.0.1 12345 typ host",
      sdpMid: "0",
      sdpMLineIndex: 1.5,
    });

    expect(negativeResult.ok).toBe(false);
    expect(fractionalResult.ok).toBe(false);
  });

  it("rejects oversized free-text fields", () => {
    const oversizedReason = "x".repeat(1025);
    const oversizedErrorMessage = "y".repeat(4097);

    const disconnectResult = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "viewer.session.disconnect",
      sessionId: "session-123",
      viewerId: "viewer-123",
      reason: oversizedReason,
    });

    const errorResult = parseProtocolMessage({
      version: PROTOCOL_VERSION,
      type: "error",
      sessionId: "session-123",
      code: "INTERNAL_ERROR",
      message: oversizedErrorMessage,
    });

    expect(disconnectResult.ok).toBe(false);
    expect(errorResult.ok).toBe(false);
  });

  it("parse failures always return known protocol error codes", () => {
    const results = [
      parseProtocolMessage(null),
      parseViewerMessage({
        version: PROTOCOL_VERSION,
        type: "session.approved",
        sessionId: "session-123",
        hostId: "host-123",
        viewerId: "viewer-123",
      }),
      parseHostMessage({
        version: PROTOCOL_VERSION,
        type: "viewer.signal.offer",
        sessionId: "session-123",
        viewerId: "viewer-123",
        sdp: "v=0",
      }),
      parseSignalingMessage({
        version: PROTOCOL_VERSION,
        type: "host.session.approve",
        sessionId: "session-123",
        hostId: "host-123",
      }),
      parseRemoteInputEvent({ type: "keyboard", key: "a" }),
    ];

    for (const result of results) {
      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(isKnownProtocolErrorCode(result.error.code)).toBe(true);
      }
    }
  });

  it("keeps remote input gated to active-session semantics", () => {
    expect(canTransitionSessionState({ from: "approved", to: "active" })).toBe(false);
    expect(canTransitionSessionState({ from: "negotiating", to: "active" })).toBe(true);
  });
});
