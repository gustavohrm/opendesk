# AGENTS.md

This file is fed to coding agents on every iteration. Keep it useful, dense, and architecture-first.

## Purpose

OpenDesk is an open-source, self-hostable remote desktop application. This repository is building the MVP foundation for secure host-to-viewer remote access, not a broad collaboration platform. The system is security-sensitive by nature because any bug in session handling, approval flow, input transport, or trust boundaries can lead to unauthorized remote control of a real machine.

The current product direction is intentionally narrow:

- browser-based viewer
- native desktop host
- lightweight signaling/control plane
- shared protocol contract across boundaries
- explicit host approval for remote sessions

Agents should optimize for correctness, safety, and clear boundaries over speed or feature breadth.

## Repository Shape

```text
apps/
  host/        Tauri desktop app for the controlled machine
  viewer/      Browser app for the remote operator
  signaling/   Cloudflare Worker + Durable Object coordination layer
packages/
  protocol/    Shared protocol constants, types, and path contracts
.docs/
  PRD.md       Product and architecture intent for the MVP
```

Interpret the current state as scaffolding with some solid foundations already in place:

- `apps/viewer` has the most frontend groundwork so far, including theme/store/alert modules and unit tests.
- `apps/signaling` is a control-plane scaffold, not a complete session broker yet.
- `apps/host` is a shell that establishes the native container path but not full remote-control capabilities.
- `packages/protocol` is minimal today, but it represents an important architectural rule: cross-boundary behavior should be made explicit in shared contracts.

## Architecture Decisions Already Made

These are active design decisions already reflected in the repo and should not be casually undone.

1. The repo is a monorepo.
   Shared contracts belong in workspace packages rather than being duplicated across apps.

2. The viewer is browser-first.
   The controlling side should work from a modern browser instead of requiring a second native app.

3. The host is native.
   The controlled side needs desktop-native capabilities, which is why the host is built on Tauri.

4. Signaling and media are separate concerns.
   The signaling service coordinates session state and message exchange. It is not the primary media plane.

5. Direct transport is the target.
   WebRTC is the intended transport path for actual session communication, with signaling acting as setup/control infrastructure.

6. Contracts must be explicit.
   Protocol versions, paths, and session states belong in `packages/protocol`, not hidden inside app-specific assumptions.

7. The MVP is intentionally small.
   This project is not trying to solve every remote desktop feature immediately. It is trying to make the first secure session model understandable and reliable.

## Stack And Tools In Use

Current stack direction in the repository:

- `pnpm` workspaces for repo/package management
- `TypeScript` for web/service logic and shared contracts
- strict TypeScript compiler settings at repo level
- `Vite` for viewer and host-web frontend workflows
- `Tailwind CSS` in the viewer for design tokens and utility-driven UI styling
- `Vitest` for TypeScript unit testing
- `Prettier` for formatting consistency
- `Cloudflare Workers` for signaling HTTP/runtime surface
- `Durable Objects` for stateful coordination inside signaling
- `Tauri v2` for the native desktop host container
- `Rust` for the host-native runtime entry point

Tooling philosophy:

- prefer the existing stack over introducing new dependencies
- prefer shared contracts over duplicated literals
- prefer small focused modules over wide abstractions introduced too early
- prefer runtime validation at trust boundaries, even when types exist internally

## Responsibilities By Area

### `apps/viewer`

This is the browser-side control surface. It will own viewer UX, connection flow, session state display, WebRTC peer setup in the browser, remote desktop rendering, and remote input capture. Browser-specific edge cases matter here: focus management, modifier keys, pointer behavior, and graceful disconnect handling are core product behavior, not polish.

### `apps/host`

This is the native controlled-machine application. It will own device identity, session approval, capture lifecycle, remote input application, and local safety indicators. It should be treated as the privileged side of the system because it is the layer capable of affecting the real desktop.

### `apps/signaling`

This is the control plane. It should coordinate host/viewer presence, session attempts, approval-related transitions, offer/answer exchange, and connection lifecycle state. It should stay lightweight, explicit, and hostile to malformed or unauthorized input. It must not quietly expand into a catch-all backend.

### `packages/protocol`

This package is the contract boundary. Put versioned protocol semantics here: shared message shapes, stable enums/states, error codes, and API path constants. If viewer and signaling or host and viewer need to agree on behavior, the agreement should be visible here instead of being implied by duplicated logic.

## Security Posture

OpenDesk is not a normal CRUD app. It is remote-control software. That means nearly every real feature touches security.

Important trust boundaries:

- browser input is untrusted until validated and authorized by active session state
- signaling requests are untrusted network input by default
- host-native actions are privileged and must be gated by correct session semantics
- persistent identifiers and short-lived session credentials are sensitive
- session transitions are security-relevant, not just state-management details

Baseline security expectations:

- host identity alone must never be enough to start control
- session codes/approval material must expire and must not be silently reusable
- unauthorized peers must not be able to trigger privileged host behavior
- sensitive identifiers, secrets, or approval materials should not leak through logs or errors
- protocol/version mismatches should fail clearly rather than being guessed through

## Edge Cases Agents Must Consider

### Session lifecycle

- host offline but still referenced by stale client state
- viewer connects while a previous session is closing
- duplicate session attempts against a single host in a short time window
- approval arrives after timeout or invalidation
- disconnect events racing against approval or negotiation completion
- reused or replayed session material after a session has ended

### Signaling and coordination

- out-of-order SDP or ICE messages
- duplicate message delivery
- partial state persisted inside Durable Object coordination flow
- worker restarts or transient coordination loss mid-session setup
- inconsistent state between viewer expectation and host expectation

### Host safety

- host loses capture permission after session start
- host app minimized/hidden while an approval prompt is pending
- input channel remains open after session teardown
- malformed input payloads exceed expected bounds or sequence assumptions
- host accepts input before full approval state is active

### Viewer behavior

- stuck modifier keys after tab blur or window focus loss
- scroll or pointer drift due to browser event differences
- browser shortcuts or gestures conflicting with remote control intent
- rapid reconnect loops causing incorrect visible status
- user-visible errors that hide the real failure stage

### Protocol evolution

- mixed-version peers with partial compatibility
- new message variants ignored by older clients
- constants updated in one app but not another
- silent behavior drift because contract changes were not centralized

## Mandatory Vulnerability Audit When Logic Changes

This is a required rule.

If a change touches actual logic, the agent must perform a vulnerability audit. Cosmetic-only changes do not trigger this. Logic changes do trigger it, especially in:

- signaling handlers
- session creation/validation
- approval or authorization flow
- remote input transport or application
- persistence of identity or session material
- protocol parsing or state transitions

Minimum audit questions:

- Can malformed input break assumptions or bypass validation?
- Can an unauthorized peer trigger privileged behavior?
- Can state be replayed, reused, skipped, or raced into an invalid-but-accepted path?
- Can logs, errors, or responses leak sensitive identifiers or secrets?
- Are there injection or unsafe-rendering risks at DOM, serialization, or command boundaries?
- Does the change create obvious DoS or abuse amplification points?

Every substantial logic change summary should include a `Vulnerability audit` section describing what was checked, what protections exist, what was added, and what residual risks remain.

## Engineering Guidance For Agents

- Preserve the separation between host, viewer, signaling, and protocol.
- Do not hide shared behavior in duplicated literals across apps.
- Prefer explicit state machines and explicit error states over implicit fallthrough behavior.
- Treat "works in the happy path" as incomplete for session-critical code.
- When a feature crosses a trust boundary, think about validation and misuse before implementation detail.
- When behavior is security-relevant, make the rule obvious in code structure rather than relying on comments.
- Keep MVP scope discipline; do not casually introduce side-features that dilute session correctness.

## Final Orientation

OpenDesk should be treated as a defensive systems project with a UI, not as a UI project that happens to send messages around. The correct mental model is: remote access first, convenience second. Any change that weakens explicit contracts, weakens approval semantics, or blurs trust boundaries is probably the wrong change.
