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
});
