# Protocol Validation Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task.
> If the user explicitly wants delegated or parallel execution and subagents are available, `subagent-specialist` is also a valid execution path.

**Goal:** Make `packages/protocol` runtime-safe by enforcing per-message schema validation, typed parser failures, and safe path-segment handling.
**Architecture:** Keep the package dependency-free and contract-first. Add a shared identifier rules module, route all protocol parsing through discriminated per-type validators, and enforce actor-specific parser subsets without unsafe type coercion. Preserve existing protocol message names and version while intentionally rejecting malformed payloads.
**Tech Stack:** TypeScript (strict mode), Vitest, pnpm workspaces

---

## File Structure

### Create

- `packages/protocol/src/identifiers.ts`
- `packages/protocol/src/identifiers.test.ts`

### Modify

- `packages/protocol/src/index.ts`
- `packages/protocol/src/paths.ts`
- `packages/protocol/src/paths.test.ts`
- `packages/protocol/src/validation.ts`
- `packages/protocol/src/validation.test.ts`

### Responsibility Notes

- `identifiers.ts`: canonical ID/session-code validation rules and helper functions
- `paths.ts`: URL-safe path segment assembly with fail-fast ID checks
- `validation.ts`: strict parser entrypoints and discriminated message validators
- `*.test.ts`: contract tests for validation strictness and path safety

### Task 1: Add Failing Tests For Identifier And Path Safety

**Files:**

- Create: `packages/protocol/src/identifiers.test.ts`
- Modify: `packages/protocol/src/paths.test.ts`

- [ ] **Step 1: Add identifier validator tests first**

Create `packages/protocol/src/identifiers.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { isValidActorId, isValidHostId, isValidSessionCode, isValidSessionId, isValidViewerId } from "./identifiers";

describe("identifiers", () => {
  it("accepts valid host/viewer/session identifiers", () => {
    expect(isValidHostId("host-abc_123")).toBe(true);
    expect(isValidViewerId("viewer.alpha-01")).toBe(true);
    expect(isValidSessionId("session_01-02")).toBe(true);
    expect(isValidActorId("actor-9")).toBe(true);
  });

  it("rejects empty, invalid, and oversized identifiers", () => {
    expect(isValidHostId("")).toBe(false);
    expect(isValidViewerId("viewer/slash")).toBe(false);
    expect(isValidSessionId("bad space")).toBe(false);
    expect(isValidActorId("x".repeat(129))).toBe(false);
  });

  it("accepts only six-digit session codes", () => {
    expect(isValidSessionCode("123456")).toBe(true);
    expect(isValidSessionCode("12345")).toBe(false);
    expect(isValidSessionCode("12345a")).toBe(false);
  });
});
```

- [ ] **Step 2: Add path encoding and fail-fast tests**

Update `packages/protocol/src/paths.test.ts` by adding:

```ts
it("encodes reserved characters in session path segments", () => {
  expect(getSessionPath({ sessionId: "session/a?b" })).toBe("/sessions/session%2Fa%3Fb");
  expect(getSessionApprovalPath({ sessionId: "s#1" })).toBe("/sessions/s%231/approve");
});

it("encodes reserved characters in host presence paths", () => {
  expect(getHostPresencePath({ hostId: "host/alpha" })).toBe("/hosts/host%2Falpha/presence");
});

it("throws for empty dynamic route identifiers", () => {
  expect(() => getSessionPath({ sessionId: "" })).toThrowError();
  expect(() => getHostPresencePath({ hostId: "" })).toThrowError();
});
```

- [ ] **Step 3: Run tests to verify failure before implementation**

Run: `pnpm exec vitest run --config vitest.config.ts packages/protocol/src/identifiers.test.ts packages/protocol/src/paths.test.ts`
Expected: FAIL because `identifiers.ts` and path hardening logic are not implemented yet.

### Task 2: Implement Shared Identifier Rules

**Files:**

- Create: `packages/protocol/src/identifiers.ts`
- Modify: `packages/protocol/src/index.ts`

- [ ] **Step 1: Implement identifier constants and helpers**

Create `packages/protocol/src/identifiers.ts`:

```ts
const IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const SESSION_CODE_PATTERN = /^[0-9]{6}$/;

const isValidIdentifier = (value: string): boolean => IDENTIFIER_PATTERN.test(value);

export const isValidSessionId = (value: string): boolean => isValidIdentifier(value);
export const isValidHostId = (value: string): boolean => isValidIdentifier(value);
export const isValidViewerId = (value: string): boolean => isValidIdentifier(value);
export const isValidActorId = (value: string): boolean => isValidIdentifier(value);
export const isValidSessionCode = (value: string): boolean => SESSION_CODE_PATTERN.test(value);
```

- [ ] **Step 2: Export identifier helpers from package barrel**

Update `packages/protocol/src/index.ts`:

```ts
export * from "./errors";
export * from "./identifiers";
export * from "./messages";
export * from "./paths";
export * from "./session";
export * from "./validation";
export * from "./version";
```

- [ ] **Step 3: Re-run identifier tests**

Run: `pnpm exec vitest run --config vitest.config.ts packages/protocol/src/identifiers.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit identifier module**

Run:

```bash
git add packages/protocol/src/identifiers.ts packages/protocol/src/identifiers.test.ts packages/protocol/src/index.ts
git commit -m "feat: add protocol identifier validation helpers"
```

Expected: commit created with shared identifier contract.

### Task 3: Harden Path Builders

**Files:**

- Modify: `packages/protocol/src/paths.ts`
- Modify: `packages/protocol/src/paths.test.ts`

- [ ] **Step 1: Add route-segment guard and encoder**

Update `packages/protocol/src/paths.ts` with an internal helper:

```ts
const toPathSegment = ({ value, label }: { value: string; label: string }): string => {
  if (value === "") {
    throw new Error(`${label} must not be empty.`);
  }

  return encodeURIComponent(value);
};
```

- [ ] **Step 2: Use encoded segments in all parameterized routes**

Update route builders to call `toPathSegment`:

```ts
const buildSessionPath = ({ sessionId, suffix }: { sessionId: string; suffix?: string }): string => {
  const encodedSessionId = toPathSegment({ value: sessionId, label: "sessionId" });
  const basePath = `/sessions/${encodedSessionId}`;

  return suffix === undefined ? basePath : `${basePath}/${suffix}`;
};

export const getHostPresencePath = ({ hostId }: { hostId: string }): string => {
  const encodedHostId = toPathSegment({ value: hostId, label: "hostId" });
  return `/hosts/${encodedHostId}/presence`;
};
```

- [ ] **Step 3: Run path tests**

Run: `pnpm exec vitest run --config vitest.config.ts packages/protocol/src/paths.test.ts`
Expected: PASS including encoding and empty-ID failure behavior.

- [ ] **Step 4: Commit path hardening**

Run:

```bash
git add packages/protocol/src/paths.ts packages/protocol/src/paths.test.ts
git commit -m "fix: encode dynamic protocol route segments"
```

Expected: commit created with URL-safe path behavior.

### Task 4: Refactor Validation Types And Envelope Checks

**Files:**

- Modify: `packages/protocol/src/validation.ts`

- [ ] **Step 1: Type parser failure code as protocol enum**

Update `ParseFailure` in `packages/protocol/src/validation.ts`:

```ts
import type { ProtocolErrorCode } from "./errors";

interface ParseFailure {
  ok: false;
  error: {
    code: ProtocolErrorCode;
    message: string;
  };
}

const fail = (code: ProtocolErrorCode, message: string): ParseFailure => ({
  ok: false,
  error: { code, message },
});
```

- [ ] **Step 2: Validate envelope identifiers with shared rules**

In `validateEnvelope`, ensure `sessionId` passes `isValidSessionId`:

```ts
if (sessionId === null || !isValidSessionId(sessionId)) {
  return fail("INVALID_MESSAGE", "Protocol payload has an invalid sessionId.");
}
```

- [ ] **Step 3: Keep primitive getters strict**

Ensure all primitive helpers continue rejecting empty strings and non-finite numbers. Do not coerce types.

- [ ] **Step 4: Run current validation tests**

Run: `pnpm exec vitest run --config vitest.config.ts packages/protocol/src/validation.test.ts`
Expected: likely partial failures remain until per-type validators are implemented.

### Task 5: Implement Per-Type Message Validators And Strict Actor Parsers

**Files:**

- Modify: `packages/protocol/src/validation.ts`
- Modify: `packages/protocol/src/validation.test.ts`

- [ ] **Step 1: Add explicit type sets per parser scope**

In `validation.ts`, define type sets:

```ts
const VIEWER_MESSAGE_TYPE_SET = new Set<string>([
  "viewer.session.request",
  "viewer.session.cancel",
  "viewer.signal.offer",
  "viewer.signal.ice",
  "viewer.session.disconnect",
]);

const HOST_MESSAGE_TYPE_SET = new Set<string>([
  "host.presence.announce",
  "host.session.approve",
  "host.session.reject",
  "host.signal.answer",
  "host.signal.ice",
  "host.session.disconnect",
]);
```

- [ ] **Step 2: Add per-message validator functions**

Implement dedicated validators for each message type. Example skeleton:

```ts
const validateViewerSessionRequest = (value: Record<string, unknown>): ParseResult<ViewerSessionRequestMessage> => {
  const hostId = getString(value, "hostId");
  const viewerId = getString(value, "viewerId");
  const sessionCode = getString(value, "sessionCode");

  if (
    hostId === null ||
    !isValidHostId(hostId) ||
    viewerId === null ||
    !isValidViewerId(viewerId) ||
    sessionCode === null ||
    !isValidSessionCode(sessionCode)
  ) {
    return fail("INVALID_MESSAGE", "viewer.session.request payload is malformed.");
  }

  return { ok: true, value: { ...value, hostId, viewerId, sessionCode } as ViewerSessionRequestMessage };
};
```

Repeat this pattern for host and signaling variants, validating required fields and known enums (`isKnownSessionState`, `isKnownSessionRejectionReason`, `isKnownProtocolErrorCode`).

- [ ] **Step 3: Dispatch from `parseProtocolMessage` by exact type**

Replace unsafe cast path with explicit switch-based dispatch:

```ts
switch (envelope.value.type) {
  case "viewer.session.request":
    return validateViewerSessionRequest(envelope.value);
  // ...all other types
  default:
    return fail("INVALID_MESSAGE", "Protocol payload has an unknown message type.");
}
```

Do not return success without per-type validation.

- [ ] **Step 4: Make actor parsers enforce strict type subsets**

Update parser gates:

```ts
if (!VIEWER_MESSAGE_TYPE_SET.has(messageResult.value.type)) {
  return fail("INVALID_MESSAGE", "Expected a viewer message type.");
}
```

Mirror this for host and signaling sets.

- [ ] **Step 5: Expand validation tests for malformed payload rejection**

Add tests in `packages/protocol/src/validation.test.ts` for:

- invalid `sessionCode` in `viewer.session.request`
- invalid rejection reason in `host.session.reject`
- invalid session state in `session.state.changed`
- invalid error code in `error`
- viewer parser rejecting `host.session.approve`
- host parser rejecting `viewer.signal.offer`
- signaling parser rejecting `viewer.session.cancel`

- [ ] **Step 6: Run validation tests and fix failures**

Run: `pnpm exec vitest run --config vitest.config.ts packages/protocol/src/validation.test.ts`
Expected: PASS with strict runtime validation behavior.

- [ ] **Step 7: Commit validation hardening**

Run:

```bash
git add packages/protocol/src/validation.ts packages/protocol/src/validation.test.ts
git commit -m "fix: enforce strict runtime protocol message schemas"
```

Expected: commit created with parser hardening.

### Task 6: Final Verification And Audit Notes

**Files:**

- Modify: `.docs/specs/2026-03-30--protocol-validation-hardening.md` (if implementation deviates)

- [ ] **Step 1: Run package typecheck**

Run: `pnpm --filter @opendesk/protocol typecheck`
Expected: PASS.

- [ ] **Step 2: Run full repository tests**

Run: `pnpm exec vitest run --config vitest.config.ts`
Expected: PASS for protocol and app test suites.

- [ ] **Step 3: Verify no accidental contract drift**

Run:

```bash
git diff -- packages/protocol/src/messages.ts
git diff -- packages/protocol/src/version.ts
```

Expected: no unintended message-name or protocol-version changes.

- [ ] **Step 4: Record vulnerability audit in implementation summary**

Document:

- malformed payload bypass checks performed
- parser subset enforcement for viewer/host/signaling
- encoded path segment protections
- residual risk (authorization/replay/rate-limit still in signaling/host)

- [ ] **Step 5: Create final integration commit**

Run:

```bash
git add -A
git commit -m "chore: complete protocol parsing and path hardening"
```

Expected: final commit with passing checks.
