## Protocol Package Foundation

### Status

- Status: Draft
- Date: 2026-03-30
- Scope: `packages/protocol`

### Goal

Establish the first complete shared protocol contract for the OpenDesk MVP. The package must define explicit session lifecycle semantics, shared message types across host, viewer, and signaling, stable error and rejection codes, centralized signaling path constants and protocol version helpers, and runtime validation for untrusted payloads.

This work creates the canonical contract boundary for the rest of the system. It is intentionally limited to protocol definition and validation; it does not implement signaling behavior, WebRTC negotiation logic, or host-side input application.

### Why

OpenDesk is a security-sensitive remote access system. Viewer, host, and signaling must not rely on duplicated string literals or implicit assumptions for session state, message semantics, or error handling. A shared protocol package reduces contract drift, makes trust boundaries visible, and gives each app a safe basis for later implementation.

### Architecture

The package will be organized as small focused modules with a barrel export from `src/index.ts`.

#### `src/version.ts`

Defines protocol version constants and helpers.

Responsibilities:

- export `PROTOCOL_VERSION`
- export parsed semantic version metadata for the current version
- export `isSupportedProtocolVersion(version: string): boolean`
- enforce exact-version compatibility for the MVP

#### `src/paths.ts`

Defines stable signaling HTTP path constants and path builders.

Responsibilities:

- expose static path constants for health and version endpoints
- expose path constants for session request, approval, rejection, signaling relay, disconnect, and host presence endpoints
- expose helper functions for parameterized paths so apps do not reconstruct route strings independently

#### `src/session.ts`

Defines the canonical session state machine.

Responsibilities:

- declare all session states as a shared literal set
- define allowed transitions explicitly
- export helpers such as `isSessionState` and `canTransitionSessionState`
- make terminal states explicit and machine-readable

#### `src/errors.ts`

Defines stable machine-readable failures and host rejection reasons.

Responsibilities:

- export protocol error codes for validation, authorization, lifecycle, negotiation, and internal failure cases
- export separate host/session rejection reasons for explicit denials and invalid session-code conditions
- avoid mixing system errors with intentional host-driven rejection outcomes

#### `src/messages.ts`

Defines canonical protocol message envelopes and discriminated unions.

Responsibilities:

- define a shared base envelope containing protocol version, message type, and session identity
- define viewer-to-signaling message types
- define host-to-signaling message types
- define signaling-to-peer message types
- define remote input payload contracts shared between viewer and host

#### `src/validation.ts`

Defines dependency-free runtime validation and parsing helpers for untrusted payloads.

Responsibilities:

- validate top-level message envelopes
- validate actor-specific payloads after discriminant checks
- validate remote input payloads with explicit type and bounds checks
- return typed parse results instead of coercing invalid input

### Session State Machine

The session state machine will use the following states:

- `idle`
- `code-issued`
- `requesting`
- `awaiting-host-approval`
- `rejected`
- `approved`
- `negotiating`
- `active`
- `disconnecting`
- `completed`
- `failed`
- `expired`

#### State Semantics

- `idle`: no active connectable code or pending session exists
- `code-issued`: the host has a valid short-lived session code ready for a viewer
- `requesting`: the viewer has submitted a session request and signaling is validating it
- `awaiting-host-approval`: signaling has accepted the request and the host must approve or reject it
- `rejected`: the session was intentionally denied and cannot continue
- `approved`: the host approved the session and negotiation may begin
- `negotiating`: SDP and ICE exchange is in progress
- `active`: media and remote input are allowed for the session
- `disconnecting`: teardown is underway after one side initiated termination
- `completed`: the session ended normally and cleanup finished
- `failed`: the session ended due to a system or negotiation failure
- `expired`: the session code or pending session timed out and is no longer usable

#### Transition Rules

Allowed transitions:

- `idle -> code-issued`
- `code-issued -> requesting`
- `code-issued -> expired`
- `requesting -> awaiting-host-approval`
- `requesting -> failed`
- `requesting -> expired`
- `awaiting-host-approval -> approved`
- `awaiting-host-approval -> rejected`
- `awaiting-host-approval -> expired`
- `awaiting-host-approval -> failed`
- `approved -> negotiating`
- `approved -> failed`
- `negotiating -> active`
- `negotiating -> failed`
- `negotiating -> disconnecting`
- `active -> disconnecting`
- `active -> failed`
- `disconnecting -> completed`
- `disconnecting -> failed`

Terminal states:

- `rejected`
- `completed`
- `failed`
- `expired`

#### Security Rules

- `approved` is required before `negotiating` or `active`
- remote input is valid only while the session is `active`
- a session code becomes invalid once any terminal state is reached
- the state helper layer must not permit transitions that skip approval or bypass teardown semantics

### Message Model

All top-level messages must include protocol versioning and explicit session identity.

#### Common Envelope

Each protocol message will include:

- `version: string`
- `type: ProtocolMessageType`
- `sessionId: string`

Some message categories will also require actor-specific fields such as `hostId`, `viewerId`, timestamp metadata, or reason fields.

#### Viewer To Signaling Messages

- `viewer.session.request`
  Creates a session attempt using `hostId` and `sessionCode`.
- `viewer.session.cancel`
  Cancels a request before the session becomes active.
- `viewer.signal.offer`
  Sends the viewer SDP offer.
- `viewer.signal.ice`
  Sends a viewer ICE candidate.
- `viewer.session.disconnect`
  Ends an approved, negotiating, or active session.

#### Host To Signaling Messages

- `host.presence.announce`
  Advertises host availability for a given `hostId` and connectable code state.
- `host.session.approve`
  Explicitly approves a pending request.
- `host.session.reject`
  Explicitly rejects a pending request with a rejection reason.
- `host.signal.answer`
  Sends the host SDP answer.
- `host.signal.ice`
  Sends a host ICE candidate.
- `host.session.disconnect`
  Ends a negotiating or active session.

#### Signaling To Host Or Viewer Messages

- `session.state.changed`
  Broadcasts a canonical state update.
- `session.requested`
  Notifies the host that a viewer session request exists.
- `session.approval.required`
  Signals that the host must make an approval decision.
- `session.approved`
  Confirms approval was accepted and negotiation may proceed.
- `session.rejected`
  Signals that the session was rejected with a stable reason.
- `session.expired`
  Signals code or session expiry.
- `session.disconnected`
  Signals teardown completion or disconnect reason.
- `signal.offer.relay`
  Relays a viewer offer to the host.
- `signal.answer.relay`
  Relays a host answer to the viewer.
- `signal.ice.relay`
  Relays ICE candidates between peers.
- `error`
  Returns a machine-readable protocol error.

### Remote Input Payloads

The package will define canonical payloads for remote input messages, even though they are expected to travel over the peer transport rather than the signaling layer.

Input payload categories:

- keyboard events
- pointer movement events
- pointer button events
- wheel events
- blur or input-reset events

The remote input validators must enforce explicit event shape checks and reject malformed payloads. The protocol package will not define host-specific key injection behavior or browser event translation logic; it will only define the shared payload contract.

### Error Codes And Rejection Reasons

The package will define two distinct enumerations.

#### `ProtocolErrorCode`

The first version will include at least:

- `INVALID_MESSAGE`
- `UNSUPPORTED_PROTOCOL_VERSION`
- `INVALID_HOST_ID`
- `INVALID_SESSION_CODE`
- `HOST_OFFLINE`
- `SESSION_NOT_FOUND`
- `SESSION_EXPIRED`
- `SESSION_ALREADY_ACTIVE`
- `SESSION_STATE_CONFLICT`
- `UNAUTHORIZED_PEER`
- `APPROVAL_TIMEOUT`
- `NEGOTIATION_FAILED`
- `RATE_LIMITED`
- `INTERNAL_ERROR`

These represent system, validation, authorization, lifecycle, and operational failures.

#### `SessionRejectionReason`

The first version will include at least:

- `HOST_REJECTED`
- `HOST_BUSY`
- `HOST_PERMISSION_MISSING`
- `CODE_ALREADY_USED`
- `CODE_EXPIRED`

These represent explicit denials or invalidation outcomes tied to a specific session attempt rather than a general transport or server failure.

### Path Constants

The shared path surface for MVP will include:

- `/health`
- `/version`
- `/sessions/request`
- `/sessions/:sessionId`
- `/sessions/:sessionId/approve`
- `/sessions/:sessionId/reject`
- `/sessions/:sessionId/signal`
- `/sessions/:sessionId/disconnect`
- `/hosts/:hostId/presence`

Parameterized routes will be exported via helper functions so apps do not duplicate interpolation logic.

### Versioning

- `PROTOCOL_VERSION` remains `0.1.0` for this pass
- the package will export parsed semver metadata for the current version
- `isSupportedProtocolVersion(version)` will require an exact match in MVP
- unknown or mismatched versions must fail explicitly through validation helpers

This exact-match rule is intentional. It reduces ambiguity while the system is still establishing core contracts.

### Runtime Validation

Validation helpers must treat all external payloads as untrusted.

#### Validation Principles

- validate message discriminants before payload-specific fields
- validate required identifiers such as `sessionId`, `hostId`, and `viewerId` before accepting payloads
- validate protocol version compatibility before returning typed success values
- reject malformed or unexpected payload shapes rather than coercing them
- apply stricter field-level checks to safety-sensitive payloads such as remote input events

#### Validation API Shape

The package should expose typed parser-style helpers, such as:

- `parseProtocolMessage(value)`
- `parseViewerMessage(value)`
- `parseHostMessage(value)`
- `parseSignalingMessage(value)`
- `parseRemoteInputEvent(value)`

Parsers should return a typed success or failure result, with stable error information that callers can map to protocol error responses.

### Testing Requirements

The implementation must include unit coverage for:

- valid and invalid session state transitions
- terminal state detection
- protocol version acceptance and rejection
- path builder output
- each top-level message family happy path
- malformed message envelopes
- wrong discriminants or missing required fields
- invalid rejection reasons and error codes
- malformed remote input payloads
- remote input acceptance only in the `active` session state helper layer

Tests should focus on observable contract behavior rather than implementation details.

### Vulnerability Considerations

Because this package defines trust-boundary contracts, the implementation must explicitly guard against:

- malformed payloads bypassing type assumptions
- protocol version mismatch being silently accepted
- invalid state transitions skipping host approval
- terminal session states being reused or replayed as if active
- remote input payloads carrying unexpected structure or invalid numeric values
- error structures leaking sensitive session materials such as raw session codes

Residual risk remains outside this package because later signaling and host implementations must still enforce ownership, authorization, replay resistance, timeout policy, and transport-level protections. This package only establishes the shared contract and validation baseline.

### Implementation Audit Notes

- Malformed payloads are rejected before typed use.
- Unsupported protocol versions fail explicitly.
- Session transition helpers do not allow approval bypass or terminal-state reuse.
- Remote input payloads require explicit shape and finite numeric values.
- The package does not expose raw session-code values in structured error helpers.
- Residual risk: authorization, replay prevention, and rate limiting still belong to signaling and host implementations.
