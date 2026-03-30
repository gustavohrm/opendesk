# Protocol Package Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task.
> If the user explicitly wants delegated or parallel execution and subagents are available, `subagent-specialist` is also a valid execution path.

**Goal:** Build the first complete shared protocol contract in `packages/protocol`, including session lifecycle, message types, stable errors, centralized paths and version helpers, and runtime validation for untrusted payloads.
**Architecture:** Keep the package dependency-free and split by responsibility into small modules: versioning, paths, session state, errors, messages, and validation. Export the public surface from `src/index.ts`, add targeted tests under `packages/protocol/src`, and expand the root Vitest include so the shared package is tested alongside app code.
**Tech Stack:** TypeScript, Vitest, pnpm workspaces, existing monorepo tooling

---

## File Structure

### Create

- `packages/protocol/src/version.ts`
- `packages/protocol/src/paths.ts`
- `packages/protocol/src/session.ts`
- `packages/protocol/src/errors.ts`
- `packages/protocol/src/messages.ts`
- `packages/protocol/src/validation.ts`
- `packages/protocol/src/session.test.ts`
- `packages/protocol/src/version.test.ts`
- `packages/protocol/src/paths.test.ts`
- `packages/protocol/src/validation.test.ts`

### Modify

- `packages/protocol/src/index.ts`
- `vitest.config.ts`

### Responsibility Notes

- `version.ts`: protocol string constant, parsed semver metadata, compatibility helpers
- `paths.ts`: stable route constants and route-builder helpers
- `session.ts`: states, terminal-state helpers, explicit allowed transitions
- `errors.ts`: machine-readable protocol errors and host/session rejection reasons
- `messages.ts`: base message envelope, discriminated unions, remote input event types
- `validation.ts`: dependency-free parsing helpers for untrusted protocol payloads
- `*.test.ts`: contract tests for state rules, version matching, path builders, and parsing behavior

### Task 1: Create the Branch and Test Entry Point

**Files:**

- Modify: `vitest.config.ts`

- [ ] **Step 1: Create the feature branch**

Run: `git checkout -b feat/protocol-foundation`
Expected: Git reports a new branch named `feat/protocol-foundation`.

- [ ] **Step 2: Write the failing package test include change**

Update `vitest.config.ts` to include protocol package tests:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["apps/**/*.test.ts", "packages/**/*.test.ts"],
  },
});
```

- [ ] **Step 3: Add a first failing test file for version helpers**

Create `packages/protocol/src/version.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { PROTOCOL_SEMVER, PROTOCOL_VERSION, isSupportedProtocolVersion } from "./version";

describe("version", () => {
  it("returns parsed semver metadata for the current protocol version", () => {
    expect(PROTOCOL_VERSION).toBe("0.1.0");
    expect(PROTOCOL_SEMVER).toEqual({ major: 0, minor: 1, patch: 0 });
  });

  it("accepts only an exact version match in the MVP", () => {
    expect(isSupportedProtocolVersion("0.1.0")).toBe(true);
    expect(isSupportedProtocolVersion("0.1.1")).toBe(false);
    expect(isSupportedProtocolVersion("1.0.0")).toBe(false);
  });
});
```

- [ ] **Step 4: Run the new test to verify it fails**

Run: `pnpm test -- packages/protocol/src/version.test.ts`
Expected: FAIL because `packages/protocol/src/version.ts` does not exist yet.

- [ ] **Step 5: Commit the branch setup and failing test harness**

Run: `git add vitest.config.ts packages/protocol/src/version.test.ts && git commit -m "test: enable protocol package vitest coverage"`
Expected: A commit is created with the new test include and failing test scaffold.

### Task 2: Implement Versioning and Path Contracts

**Files:**

- Create: `packages/protocol/src/version.ts`
- Create: `packages/protocol/src/paths.ts`
- Create: `packages/protocol/src/paths.test.ts`
- Modify: `packages/protocol/src/index.ts`

- [ ] **Step 1: Write the failing path contract tests**

Create `packages/protocol/src/paths.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement `version.ts`**

Create `packages/protocol/src/version.ts`:

```ts
export const PROTOCOL_VERSION = "0.1.0";

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

export interface ProtocolSemver {
  major: number;
  minor: number;
  patch: number;
}

const parseProtocolSemver = (version: string): ProtocolSemver => {
  const match = VERSION_PATTERN.exec(version);

  if (match === null) {
    throw new Error(`Invalid protocol version format: ${version}`);
  }

  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
  };
};

export const PROTOCOL_SEMVER = parseProtocolSemver(PROTOCOL_VERSION);

export const isSupportedProtocolVersion = (version: string): boolean => version === PROTOCOL_VERSION;
```

- [ ] **Step 3: Implement `paths.ts`**

Create `packages/protocol/src/paths.ts`:

```ts
export const SIGNALING_PATHS = {
  health: "/health",
  version: "/version",
  requestSession: "/sessions/request",
} as const;

const buildSessionPath = ({ sessionId, suffix }: { sessionId: string; suffix?: string }): string => {
  const basePath = `/sessions/${sessionId}`;

  return suffix === undefined ? basePath : `${basePath}/${suffix}`;
};

export const getSessionPath = ({ sessionId }: { sessionId: string }): string => buildSessionPath({ sessionId });

export const getSessionApprovalPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "approve" });

export const getSessionRejectionPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "reject" });

export const getSessionSignalPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "signal" });

export const getSessionDisconnectPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "disconnect" });

export const getHostPresencePath = ({ hostId }: { hostId: string }): string => `/hosts/${hostId}/presence`;
```

- [ ] **Step 4: Re-export the new modules from `index.ts`**

Update `packages/protocol/src/index.ts` to:

```ts
export * from "./errors";
export * from "./messages";
export * from "./paths";
export * from "./session";
export * from "./validation";
export * from "./version";
```

- [ ] **Step 5: Run the version and path tests**

Run: `pnpm test -- packages/protocol/src/version.test.ts packages/protocol/src/paths.test.ts`
Expected: `version.test.ts` passes and `paths.test.ts` fails until `paths.ts` is in place, then both pass.

- [ ] **Step 6: Commit the version and path contract work**

Run: `git add packages/protocol/src/version.ts packages/protocol/src/paths.ts packages/protocol/src/paths.test.ts packages/protocol/src/index.ts && git commit -m "feat: add protocol version and path contracts"`
Expected: A commit is created for versioning and route constants.

### Task 3: Implement Session States and Error Enumerations

**Files:**

- Create: `packages/protocol/src/session.ts`
- Create: `packages/protocol/src/errors.ts`
- Create: `packages/protocol/src/session.test.ts`

- [ ] **Step 1: Write the failing session state tests**

Create `packages/protocol/src/session.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement `session.ts`**

Create `packages/protocol/src/session.ts`:

```ts
export const SESSION_STATES = [
  "idle",
  "code-issued",
  "requesting",
  "awaiting-host-approval",
  "rejected",
  "approved",
  "negotiating",
  "active",
  "disconnecting",
  "completed",
  "failed",
  "expired",
] as const;

export type SessionState = (typeof SESSION_STATES)[number];

export const TERMINAL_SESSION_STATES = ["rejected", "completed", "failed", "expired"] as const;

export type TerminalSessionState = (typeof TERMINAL_SESSION_STATES)[number];

const SESSION_STATE_SET = new Set<string>(SESSION_STATES);
const TERMINAL_STATE_SET = new Set<string>(TERMINAL_SESSION_STATES);

const ALLOWED_TRANSITIONS: Record<SessionState, readonly SessionState[]> = {
  idle: ["code-issued"],
  "code-issued": ["requesting", "expired"],
  requesting: ["awaiting-host-approval", "failed", "expired"],
  "awaiting-host-approval": ["approved", "rejected", "expired", "failed"],
  rejected: [],
  approved: ["negotiating", "failed"],
  negotiating: ["active", "failed", "disconnecting"],
  active: ["disconnecting", "failed"],
  disconnecting: ["completed", "failed"],
  completed: [],
  failed: [],
  expired: [],
};

export const isSessionState = (value: string): value is SessionState => SESSION_STATE_SET.has(value);

export const isTerminalSessionState = (value: string): value is TerminalSessionState => TERMINAL_STATE_SET.has(value);

export const canTransitionSessionState = ({ from, to }: { from: SessionState; to: SessionState }): boolean =>
  ALLOWED_TRANSITIONS[from].includes(to);
```

- [ ] **Step 3: Implement `errors.ts`**

Create `packages/protocol/src/errors.ts`:

```ts
export const PROTOCOL_ERROR_CODES = [
  "INVALID_MESSAGE",
  "UNSUPPORTED_PROTOCOL_VERSION",
  "INVALID_HOST_ID",
  "INVALID_SESSION_CODE",
  "HOST_OFFLINE",
  "SESSION_NOT_FOUND",
  "SESSION_EXPIRED",
  "SESSION_ALREADY_ACTIVE",
  "SESSION_STATE_CONFLICT",
  "UNAUTHORIZED_PEER",
  "APPROVAL_TIMEOUT",
  "NEGOTIATION_FAILED",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
] as const;

export type ProtocolErrorCode = (typeof PROTOCOL_ERROR_CODES)[number];

export const SESSION_REJECTION_REASONS = [
  "HOST_REJECTED",
  "HOST_BUSY",
  "HOST_PERMISSION_MISSING",
  "CODE_ALREADY_USED",
  "CODE_EXPIRED",
] as const;

export type SessionRejectionReason = (typeof SESSION_REJECTION_REASONS)[number];

const PROTOCOL_ERROR_CODE_SET = new Set<string>(PROTOCOL_ERROR_CODES);
const SESSION_REJECTION_REASON_SET = new Set<string>(SESSION_REJECTION_REASONS);

export const isProtocolErrorCode = (value: string): value is ProtocolErrorCode => PROTOCOL_ERROR_CODE_SET.has(value);

export const isSessionRejectionReason = (value: string): value is SessionRejectionReason =>
  SESSION_REJECTION_REASON_SET.has(value);
```

- [ ] **Step 4: Run the session tests**

Run: `pnpm test -- packages/protocol/src/session.test.ts`
Expected: PASS after `session.ts` is implemented.

- [ ] **Step 5: Commit the session and error contracts**

Run: `git add packages/protocol/src/session.ts packages/protocol/src/errors.ts packages/protocol/src/session.test.ts && git commit -m "feat: add session lifecycle and protocol error enums"`
Expected: A commit is created for shared session semantics.

### Task 4: Implement Canonical Message Types

**Files:**

- Create: `packages/protocol/src/messages.ts`

- [ ] **Step 1: Add the message type surface**

Create `packages/protocol/src/messages.ts`:

```ts
import type { ProtocolErrorCode, SessionRejectionReason } from "./errors";
import type { SessionState } from "./session";
import { PROTOCOL_VERSION } from "./version";

export const PROTOCOL_MESSAGE_TYPES = [
  "viewer.session.request",
  "viewer.session.cancel",
  "viewer.signal.offer",
  "viewer.signal.ice",
  "viewer.session.disconnect",
  "host.presence.announce",
  "host.session.approve",
  "host.session.reject",
  "host.signal.answer",
  "host.signal.ice",
  "host.session.disconnect",
  "session.state.changed",
  "session.requested",
  "session.approval.required",
  "session.approved",
  "session.rejected",
  "session.expired",
  "session.disconnected",
  "signal.offer.relay",
  "signal.answer.relay",
  "signal.ice.relay",
  "error",
] as const;

export type ProtocolMessageType = (typeof PROTOCOL_MESSAGE_TYPES)[number];

export interface ProtocolEnvelope {
  version: string;
  type: ProtocolMessageType;
  sessionId: string;
}

export interface ViewerSessionRequestMessage extends ProtocolEnvelope {
  type: "viewer.session.request";
  hostId: string;
  viewerId: string;
  sessionCode: string;
}

export interface ViewerSessionCancelMessage extends ProtocolEnvelope {
  type: "viewer.session.cancel";
  viewerId: string;
}

export interface ViewerSignalOfferMessage extends ProtocolEnvelope {
  type: "viewer.signal.offer";
  viewerId: string;
  sdp: string;
}

export interface ViewerSignalIceMessage extends ProtocolEnvelope {
  type: "viewer.signal.ice";
  viewerId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface ViewerSessionDisconnectMessage extends ProtocolEnvelope {
  type: "viewer.session.disconnect";
  viewerId: string;
  reason: string;
}

export interface HostPresenceAnnounceMessage extends ProtocolEnvelope {
  type: "host.presence.announce";
  hostId: string;
  codeIssued: boolean;
}

export interface HostSessionApproveMessage extends ProtocolEnvelope {
  type: "host.session.approve";
  hostId: string;
}

export interface HostSessionRejectMessage extends ProtocolEnvelope {
  type: "host.session.reject";
  hostId: string;
  reason: SessionRejectionReason;
}

export interface HostSignalAnswerMessage extends ProtocolEnvelope {
  type: "host.signal.answer";
  hostId: string;
  sdp: string;
}

export interface HostSignalIceMessage extends ProtocolEnvelope {
  type: "host.signal.ice";
  hostId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface HostSessionDisconnectMessage extends ProtocolEnvelope {
  type: "host.session.disconnect";
  hostId: string;
  reason: string;
}

export interface SessionStateChangedMessage extends ProtocolEnvelope {
  type: "session.state.changed";
  state: SessionState;
}

export interface SessionRequestedMessage extends ProtocolEnvelope {
  type: "session.requested";
  hostId: string;
  viewerId: string;
}

export interface SessionApprovalRequiredMessage extends ProtocolEnvelope {
  type: "session.approval.required";
  hostId: string;
  viewerId: string;
}

export interface SessionApprovedMessage extends ProtocolEnvelope {
  type: "session.approved";
  hostId: string;
  viewerId: string;
}

export interface SessionRejectedMessage extends ProtocolEnvelope {
  type: "session.rejected";
  reason: SessionRejectionReason;
}

export interface SessionExpiredMessage extends ProtocolEnvelope {
  type: "session.expired";
  reason: "timeout" | "code-expired";
}

export interface SessionDisconnectedMessage extends ProtocolEnvelope {
  type: "session.disconnected";
  reason: string;
}

export interface SignalOfferRelayMessage extends ProtocolEnvelope {
  type: "signal.offer.relay";
  viewerId: string;
  sdp: string;
}

export interface SignalAnswerRelayMessage extends ProtocolEnvelope {
  type: "signal.answer.relay";
  hostId: string;
  sdp: string;
}

export interface SignalIceRelayMessage extends ProtocolEnvelope {
  type: "signal.ice.relay";
  actorId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface ErrorMessage extends ProtocolEnvelope {
  type: "error";
  code: ProtocolErrorCode;
  message: string;
}

export type ViewerMessage =
  | ViewerSessionRequestMessage
  | ViewerSessionCancelMessage
  | ViewerSignalOfferMessage
  | ViewerSignalIceMessage
  | ViewerSessionDisconnectMessage;

export type HostMessage =
  | HostPresenceAnnounceMessage
  | HostSessionApproveMessage
  | HostSessionRejectMessage
  | HostSignalAnswerMessage
  | HostSignalIceMessage
  | HostSessionDisconnectMessage;

export type SignalingMessage =
  | SessionStateChangedMessage
  | SessionRequestedMessage
  | SessionApprovalRequiredMessage
  | SessionApprovedMessage
  | SessionRejectedMessage
  | SessionExpiredMessage
  | SessionDisconnectedMessage
  | SignalOfferRelayMessage
  | SignalAnswerRelayMessage
  | SignalIceRelayMessage
  | ErrorMessage;

export type ProtocolMessage = ViewerMessage | HostMessage | SignalingMessage;

export const createProtocolEnvelope = ({
  sessionId,
  type,
}: {
  sessionId: string;
  type: ProtocolMessageType;
}): ProtocolEnvelope => ({
  version: PROTOCOL_VERSION,
  type,
  sessionId,
});

export const REMOTE_INPUT_EVENT_TYPES = ["keyboard", "pointer-move", "pointer-button", "wheel", "input-reset"] as const;

export type RemoteInputEventType = (typeof REMOTE_INPUT_EVENT_TYPES)[number];

export interface RemoteInputEnvelope {
  type: RemoteInputEventType;
}

export interface KeyboardInputEvent extends RemoteInputEnvelope {
  type: "keyboard";
  key: string;
  code: string;
  action: "down" | "up";
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

export interface PointerMoveInputEvent extends RemoteInputEnvelope {
  type: "pointer-move";
  x: number;
  y: number;
}

export interface PointerButtonInputEvent extends RemoteInputEnvelope {
  type: "pointer-button";
  x: number;
  y: number;
  button: 0 | 1 | 2;
  action: "down" | "up";
}

export interface WheelInputEvent extends RemoteInputEnvelope {
  type: "wheel";
  deltaX: number;
  deltaY: number;
}

export interface InputResetEvent extends RemoteInputEnvelope {
  type: "input-reset";
}

export type RemoteInputEvent =
  | KeyboardInputEvent
  | PointerMoveInputEvent
  | PointerButtonInputEvent
  | WheelInputEvent
  | InputResetEvent;
```

- [ ] **Step 2: Run the package typecheck to verify the message surface**

Run: `pnpm --filter @opendesk/protocol typecheck`
Expected: PASS after all imports and exports line up.

- [ ] **Step 3: Commit the message type work**

Run: `git add packages/protocol/src/messages.ts packages/protocol/src/index.ts && git commit -m "feat: add canonical protocol message unions"`
Expected: A commit is created for message contracts.

### Task 5: Implement Runtime Validation

**Files:**

- Create: `packages/protocol/src/validation.ts`
- Create: `packages/protocol/src/validation.test.ts`

- [ ] **Step 1: Write the failing validation tests**

Create `packages/protocol/src/validation.test.ts`:

```ts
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
```

- [ ] **Step 2: Implement `validation.ts`**

Create `packages/protocol/src/validation.ts`:

```ts
import { isProtocolErrorCode, isSessionRejectionReason } from "./errors";
import {
  PROTOCOL_MESSAGE_TYPES,
  REMOTE_INPUT_EVENT_TYPES,
  type HostMessage,
  type ProtocolMessage,
  type RemoteInputEvent,
  type SignalingMessage,
  type ViewerMessage,
} from "./messages";
import { isSessionState } from "./session";
import { isSupportedProtocolVersion } from "./version";

interface ParseSuccess<TValue> {
  ok: true;
  value: TValue;
}

interface ParseFailure {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export type ParseResult<TValue> = ParseSuccess<TValue> | ParseFailure;

const PROTOCOL_MESSAGE_TYPE_SET = new Set<string>(PROTOCOL_MESSAGE_TYPES);
const REMOTE_INPUT_EVENT_TYPE_SET = new Set<string>(REMOTE_INPUT_EVENT_TYPES);

const fail = (code: string, message: string): ParseFailure => ({
  ok: false,
  error: { code, message },
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const getString = (value: Record<string, unknown>, key: string): string | null =>
  typeof value[key] === "string" && value[key] !== "" ? value[key] : null;

const getBoolean = (value: Record<string, unknown>, key: string): boolean | null =>
  typeof value[key] === "boolean" ? value[key] : null;

const getNumber = (value: Record<string, unknown>, key: string): number | null =>
  typeof value[key] === "number" && Number.isFinite(value[key]) ? value[key] : null;

const validateEnvelope = (value: unknown): ParseResult<Record<string, unknown>> => {
  if (!isRecord(value)) {
    return fail("INVALID_MESSAGE", "Protocol payload must be an object.");
  }

  const version = getString(value, "version");

  if (version === null) {
    return fail("INVALID_MESSAGE", "Protocol payload is missing a string version.");
  }

  if (!isSupportedProtocolVersion(version)) {
    return fail("UNSUPPORTED_PROTOCOL_VERSION", `Unsupported protocol version: ${version}`);
  }

  const type = getString(value, "type");

  if (type === null || !PROTOCOL_MESSAGE_TYPE_SET.has(type)) {
    return fail("INVALID_MESSAGE", "Protocol payload has an unknown message type.");
  }

  const sessionId = getString(value, "sessionId");

  if (sessionId === null) {
    return fail("INVALID_MESSAGE", "Protocol payload is missing a string sessionId.");
  }

  return { ok: true, value };
};

export const parseProtocolMessage = (value: unknown): ParseResult<ProtocolMessage> => {
  const envelopeResult = validateEnvelope(value);

  if (!envelopeResult.ok) {
    return envelopeResult;
  }

  return { ok: true, value: envelopeResult.value as ProtocolMessage };
};

export const parseViewerMessage = (value: unknown): ParseResult<ViewerMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (!messageResult.value.type.startsWith("viewer.")) {
    return fail("INVALID_MESSAGE", "Expected a viewer message type.");
  }

  return { ok: true, value: messageResult.value as ViewerMessage };
};

export const parseHostMessage = (value: unknown): ParseResult<HostMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (!messageResult.value.type.startsWith("host.")) {
    return fail("INVALID_MESSAGE", "Expected a host message type.");
  }

  return { ok: true, value: messageResult.value as HostMessage };
};

export const parseSignalingMessage = (value: unknown): ParseResult<SignalingMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (messageResult.value.type.startsWith("viewer.") || messageResult.value.type.startsWith("host.")) {
    return fail("INVALID_MESSAGE", "Expected a signaling-origin message type.");
  }

  return { ok: true, value: messageResult.value as SignalingMessage };
};

export const parseRemoteInputEvent = (value: unknown): ParseResult<RemoteInputEvent> => {
  if (!isRecord(value)) {
    return fail("INVALID_MESSAGE", "Remote input payload must be an object.");
  }

  const type = getString(value, "type");

  if (type === null || !REMOTE_INPUT_EVENT_TYPE_SET.has(type)) {
    return fail("INVALID_MESSAGE", "Remote input payload has an unknown type.");
  }

  if (type === "keyboard") {
    const key = getString(value, "key");
    const code = getString(value, "code");
    const action = getString(value, "action");
    const altKey = getBoolean(value, "altKey");
    const ctrlKey = getBoolean(value, "ctrlKey");
    const metaKey = getBoolean(value, "metaKey");
    const shiftKey = getBoolean(value, "shiftKey");

    if (
      key === null ||
      code === null ||
      (action !== "down" && action !== "up") ||
      altKey === null ||
      ctrlKey === null ||
      metaKey === null ||
      shiftKey === null
    ) {
      return fail("INVALID_MESSAGE", "Keyboard input payload is malformed.");
    }

    return { ok: true, value: { type, key, code, action, altKey, ctrlKey, metaKey, shiftKey } };
  }

  if (type === "pointer-move") {
    const x = getNumber(value, "x");
    const y = getNumber(value, "y");

    if (x === null || y === null) {
      return fail("INVALID_MESSAGE", "Pointer move payload is malformed.");
    }

    return { ok: true, value: { type, x, y } };
  }

  if (type === "pointer-button") {
    const x = getNumber(value, "x");
    const y = getNumber(value, "y");
    const button = getNumber(value, "button");
    const action = getString(value, "action");

    if (
      x === null ||
      y === null ||
      (button !== 0 && button !== 1 && button !== 2) ||
      (action !== "down" && action !== "up")
    ) {
      return fail("INVALID_MESSAGE", "Pointer button payload is malformed.");
    }

    return { ok: true, value: { type, x, y, button, action } };
  }

  if (type === "wheel") {
    const deltaX = getNumber(value, "deltaX");
    const deltaY = getNumber(value, "deltaY");

    if (deltaX === null || deltaY === null) {
      return fail("INVALID_MESSAGE", "Wheel payload is malformed.");
    }

    return { ok: true, value: { type, deltaX, deltaY } };
  }

  return { ok: true, value: { type: "input-reset" } };
};

export const isKnownProtocolErrorCode = isProtocolErrorCode;
export const isKnownSessionRejectionReason = isSessionRejectionReason;
export const isKnownSessionState = isSessionState;
```

- [ ] **Step 3: Run the validation tests and protocol package typecheck**

Run: `pnpm test -- packages/protocol/src/validation.test.ts && pnpm --filter @opendesk/protocol typecheck`
Expected: PASS after the parser and guard helpers are implemented.

- [ ] **Step 4: Commit the validation layer**

Run: `git add packages/protocol/src/validation.ts packages/protocol/src/validation.test.ts && git commit -m "feat: add protocol runtime validation helpers"`
Expected: A commit is created for runtime validation.

### Task 6: Verify Barrel Exports and Workspace Compatibility

**Files:**

- Modify: `packages/protocol/src/index.ts`

- [ ] **Step 1: Confirm the barrel exports the full public API**

Update `packages/protocol/src/index.ts` to exactly:

```ts
export * from "./errors";
export * from "./messages";
export * from "./paths";
export * from "./session";
export * from "./validation";
export * from "./version";
```

- [ ] **Step 2: Run the full protocol package test suite**

Run: `pnpm test -- packages/protocol/src/version.test.ts packages/protocol/src/paths.test.ts packages/protocol/src/session.test.ts packages/protocol/src/validation.test.ts`
Expected: PASS with all protocol tests green.

- [ ] **Step 3: Run the workspace checks that should stay green**

Run: `pnpm --filter @opendesk/protocol typecheck && pnpm test`
Expected: PASS with the protocol package typecheck clean and existing app tests still passing.

- [ ] **Step 4: Commit the integrated package surface**

Run: `git add packages/protocol/src/index.ts packages/protocol/src/*.test.ts vitest.config.ts && git commit -m "test: verify protocol package exports and contracts"`
Expected: A commit is created for the integrated contract surface and test coverage.

### Task 7: Vulnerability Audit, PR Prep, and Pull Request

**Files:**

- Modify: `.docs/specs/2026-03-30--protocol-package-foundation.md`

- [ ] **Step 1: Record the vulnerability audit in the spec or PR notes draft**

Append a short audit note covering:

```md
### Implementation Audit Notes

- Malformed payloads are rejected before typed use.
- Unsupported protocol versions fail explicitly.
- Session transition helpers do not allow approval bypass or terminal-state reuse.
- Remote input payloads require explicit shape and finite numeric values.
- The package does not expose raw session-code values in structured error helpers.
- Residual risk: authorization, replay prevention, and rate limiting still belong to signaling and host implementations.
```

- [ ] **Step 2: Review the final diff and status**

Run: `git status && git diff -- packages/protocol/src vitest.config.ts .docs/specs/2026-03-30--protocol-package-foundation.md`
Expected: Only the intended protocol-package and docs changes appear.

- [ ] **Step 3: Create the final implementation commit**

Run: `git add .docs/specs/2026-03-30--protocol-package-foundation.md packages/protocol/src vitest.config.ts && git commit -m "feat: implement protocol package foundation"`
Expected: A final commit is created for the complete feature.

- [ ] **Step 4: Push the branch**

Run: `git push -u origin feat/protocol-foundation`
Expected: The branch is pushed and tracks `origin/feat/protocol-foundation`.

- [ ] **Step 5: Open the pull request**

Run:

```bash
gh pr create --title "feat: implement protocol package foundation" --body "$(cat <<'EOF'
## Summary
- add shared protocol modules for versioning, paths, session lifecycle, errors, messages, and validation
- add protocol package tests and expand Vitest coverage to include workspace package tests
- document the protocol foundation and implementation audit for later signaling, viewer, and host work

## Testing
- pnpm --filter @opendesk/protocol typecheck
- pnpm test

## Vulnerability audit
- malformed payloads are rejected before typed use
- unsupported protocol versions fail explicitly
- session transitions prevent approval bypass and terminal-state reuse
- remote input payloads require strict shape and finite-number validation
- residual authorization and replay protections remain signaling and host responsibilities
EOF
)"
```

Expected: `gh` returns the new PR URL.
