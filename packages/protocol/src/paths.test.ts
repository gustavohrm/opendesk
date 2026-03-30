import { describe, expect, it } from "vitest";
import {
  SIGNALING_PATHS,
  getHostPresencePath,
  getSessionApprovalPath,
  getSessionDisconnectPath,
  getSessionPath,
  getSessionRejectionPath,
  getSessionSignalPath,
} from "./paths";

describe("paths", () => {
  it("exports the static signaling endpoints", () => {
    expect(SIGNALING_PATHS.health).toBe("/health");
    expect(SIGNALING_PATHS.version).toBe("/version");
    expect(SIGNALING_PATHS.requestSession).toBe("/sessions/request");
  });

  it("builds parameterized session endpoints", () => {
    expect(getSessionPath({ sessionId: "session-123" })).toBe("/sessions/session-123");
    expect(getSessionApprovalPath({ sessionId: "session-123" })).toBe("/sessions/session-123/approve");
    expect(getSessionRejectionPath({ sessionId: "session-123" })).toBe("/sessions/session-123/reject");
    expect(getSessionSignalPath({ sessionId: "session-123" })).toBe("/sessions/session-123/signal");
    expect(getSessionDisconnectPath({ sessionId: "session-123" })).toBe("/sessions/session-123/disconnect");
  });

  it("builds the host presence endpoint", () => {
    expect(getHostPresencePath({ hostId: "host-123" })).toBe("/hosts/host-123/presence");
  });

  it("encodes reserved characters in dynamic path segments", () => {
    expect(getSessionPath({ sessionId: "session/123" })).toBe("/sessions/session%2F123");
    expect(getSessionApprovalPath({ sessionId: "session?123" })).toBe("/sessions/session%3F123/approve");
    expect(getSessionRejectionPath({ sessionId: "session#123" })).toBe("/sessions/session%23123/reject");
    expect(getSessionSignalPath({ sessionId: "session%123" })).toBe("/sessions/session%25123/signal");
    expect(getSessionDisconnectPath({ sessionId: "session&123" })).toBe("/sessions/session%26123/disconnect");
    expect(getHostPresencePath({ hostId: "host/123" })).toBe("/hosts/host%2F123/presence");
  });

  it("throws when dynamic IDs are empty", () => {
    expect(() => getSessionPath({ sessionId: "" })).toThrowError("sessionId must not be empty.");
    expect(() => getSessionApprovalPath({ sessionId: "" })).toThrowError("sessionId must not be empty.");
    expect(() => getSessionRejectionPath({ sessionId: "" })).toThrowError("sessionId must not be empty.");
    expect(() => getSessionSignalPath({ sessionId: "" })).toThrowError("sessionId must not be empty.");
    expect(() => getSessionDisconnectPath({ sessionId: "" })).toThrowError("sessionId must not be empty.");
    expect(() => getHostPresencePath({ hostId: "" })).toThrowError("hostId must not be empty.");
  });

  it("keeps dot-segment IDs invalid", () => {
    expect(() => getSessionPath({ sessionId: "." })).toThrowError("sessionId must not be a dot-segment.");
    expect(() => getSessionPath({ sessionId: ".." })).toThrowError("sessionId must not be a dot-segment.");
    expect(() => getHostPresencePath({ hostId: "." })).toThrowError("hostId must not be a dot-segment.");
    expect(() => getHostPresencePath({ hostId: ".." })).toThrowError("hostId must not be a dot-segment.");
  });
});
