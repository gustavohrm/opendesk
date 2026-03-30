## Protocol Validation Hardening

### Status

- Status: Draft
- Date: 2026-03-30
- Scope: `packages/protocol`

### Goal

Harden the protocol package so runtime parsing is truly schema-safe at trust boundaries. The package must reject malformed payloads per message type (not only envelope fields), tighten parser typing, and make path builders safe for untrusted identifier values.

This is a contract-hardening pass, not a feature expansion. Existing message names and high-level session lifecycle semantics remain unchanged.

### Why

`packages/protocol` is the trust-boundary contract between viewer, signaling, and host. Today, parsing accepts any payload with a valid envelope and then casts to TypeScript unions. That allows malformed data to be treated as valid protocol messages at runtime, which is unsafe for a remote-control system.

The objective is to ensure protocol parsing behavior matches protocol types, and to remove path construction ambiguity when IDs contain reserved URL characters.

### Current Gaps

1. `parseProtocolMessage` validates only `version`, `type`, and `sessionId`, then force-casts to `ProtocolMessage`.
2. `parseViewerMessage` and `parseHostMessage` check only `type` prefix and not per-type required fields.
3. `parseSignalingMessage` accepts any allowlisted non-viewer/non-host type without payload shape validation.
4. `paths.ts` interpolates raw path parameters without encoding.
5. Validation error codes are typed as `string` instead of `ProtocolErrorCode`.

### Design Overview

The hardening pass introduces explicit runtime schemas per protocol message variant, shared identifier validation rules, and encoded path segments.

#### 1) Message Parsing Moves To Discriminated Runtime Validation

`parseProtocolMessage` will:

- validate envelope primitives (`version`, `type`, `sessionId`)
- verify `sessionId` against protocol identifier rules
- dispatch by `type` to a dedicated validator for that exact message kind
- return typed success only if the full payload schema is valid

No `as unknown as ProtocolMessage` coercion is allowed in success paths.

#### 2) Actor Parsers Become Strict Subset Parsers

- `parseViewerMessage` accepts only viewer message types and runs the same per-type validators.
- `parseHostMessage` accepts only host message types and runs the same per-type validators.
- `parseSignalingMessage` accepts only signaling-origin message types and runs the same per-type validators.

This removes prefix-only checks and guarantees typed output is runtime-valid.

#### 3) Explicit Identifier Rules

A new shared identifier module will define reusable boundary rules:

- host, viewer, actor, and session IDs: `^[A-Za-z0-9._-]{1,128}$`, with dot-segments `.` and `..` rejected
- session code: `^[0-9]{6}$` for MVP

Exported helpers:

- `isValidSessionId`
- `isValidHostId`
- `isValidViewerId`
- `isValidActorId`
- `isValidSessionCode`

These rules are applied by message validators.

Path helpers use path-segment safety guards (non-empty, no dot-segment) and then encode dynamic segments. This keeps URL construction safe while preserving explicit encoding behavior for reserved characters.

#### 4) Path Builders Encode Dynamic Segments

`paths.ts` route builders will validate non-empty identifiers and apply `encodeURIComponent` to each dynamic segment before interpolation.

Expected behavior:

- reserved characters (`/`, `?`, `#`, `%`) are encoded
- invalid empty IDs fail fast with clear errors
- generated paths are deterministic and unambiguous

#### 5) Parse Error Typing Is Upgraded

`ParseFailure.error.code` will be typed as `ProtocolErrorCode`.

The failure helper only accepts known protocol error codes. This prevents drift between parser failures and protocol error enum semantics.

### Module Changes

#### New

- `packages/protocol/src/identifiers.ts`
- `packages/protocol/src/identifiers.test.ts`

#### Modified

- `packages/protocol/src/validation.ts`
- `packages/protocol/src/validation.test.ts`
- `packages/protocol/src/paths.ts`
- `packages/protocol/src/paths.test.ts`
- `packages/protocol/src/index.ts`

### Detailed Validation Contract

For each `ProtocolMessageType`, runtime validation must enforce all required fields.

Examples:

- `viewer.session.request`: requires valid `hostId`, `viewerId`, and `sessionCode`.
- `viewer.signal.ice`: requires valid `viewerId`, non-empty `candidate`, and nullable `sdpMid` / finite nullable `sdpMLineIndex`.
- `host.session.reject`: requires valid `hostId` and known `SessionRejectionReason`.
- `session.state.changed`: requires known `SessionState`.
- `error`: requires known `ProtocolErrorCode` plus non-empty human-readable message.

Unknown extra fields may remain allowed in MVP, but missing or invalid required fields must fail.

### Backward Compatibility

- Protocol version remains `0.1.0`.
- Message names and exported union types remain stable.
- Behavior changes are intentionally stricter: previously accepted malformed payloads will now be rejected.

### Testing Requirements

#### Validation tests

- Add positive and negative cases for each message family (viewer, host, signaling).
- Include at least one malformed-case test per high-risk message:
  - `viewer.session.request`
  - `host.session.reject`
  - `signal.ice.relay`
  - `error`
- Verify actor parser subset guarantees:
  - viewer parser rejects host and signaling types
  - host parser rejects viewer and signaling types
  - signaling parser rejects viewer and host types
- Verify failure codes are known protocol error codes.

#### Identifier tests

- Accept valid IDs and 6-digit session code.
- Reject empty strings, invalid characters, and over-length values.

#### Path tests

- Preserve existing route outputs for normal IDs.
- Encode reserved characters in dynamic segments.
- Throw on empty or dot-segment dynamic IDs.

### Non-Goals

- No protocol version negotiation changes.
- No new message types.
- No signaling workflow/state machine changes.
- No host input-application behavior changes.

### Vulnerability Audit

Checked risks:

- malformed payload acceptance through unsafe type casts
- unauthorized or malformed message variants entering trusted code paths
- path confusion or route smuggling via unencoded identifiers
- protocol error drift due to untyped parser failure codes

Protections added by this design:

- full discriminated runtime validation before returning typed protocol messages
- actor-specific parser strictness by explicit message-type sets
- shared identifier constraints at parser boundaries
- encoded dynamic route segments and fail-fast empty ID checks
- parser failures constrained to known protocol error codes

Residual risks after this change:

- replay, authorization, and rate-limiting enforcement still belong to signaling and host runtime logic
- parser strictness depends on consumers using parse helpers consistently at boundaries
