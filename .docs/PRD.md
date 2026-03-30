# OpenDesk PRD

## 1. Document Status

- Status: Draft for MVP
- Product: `opendesk`
- Last updated: 2026-03-30
- Purpose: define the product scope, architecture, and configuration for the first shippable MVP

## 2. Product Summary

OpenDesk is an open-source, self-hostable remote desktop application designed as a minimal alternative to AnyDesk.

The MVP focuses on one clear job:

- run a host desktop app on the machine being controlled
- open a browser-based viewer on another machine
- enter a stable host ID plus a short-lived session code
- establish a direct WebRTC session
- remotely view and control the host machine

The MVP intentionally avoids team features, account systems, and heavy collaboration features. The goal is a simple, understandable remote access stack that works well for personal use, homelab use, and small self-hosted deployments.

## 3. Product Goals

### Primary Goals

- Provide a minimal remote desktop flow with low setup overhead.
- Keep the stack open-source and self-hostable.
- Use direct WebRTC as the media and input transport path.
- Keep the signaling/control plane lightweight with Cloudflare Workers and Durable Objects.
- Ship a browser viewer that does not require a native client on the controller side.
- Keep the codebase modular enough to support later expansion without rewriting the core session model.

### MVP Success Criteria

- A host can install and launch the desktop app.
- The host app can expose a stable host ID.
- The host app can generate or display a short-lived session code for connection approval.
- A viewer can enter the host ID and session code in the web app.
- The viewer and host can establish a WebRTC session through the signaling service.
- The viewer can see the host desktop.
- The viewer can send mouse and keyboard input to the host.
- The host can approve or reject an incoming session.
- The deployment can be self-hosted with documented configuration.

## 4. Non-Goals For MVP

The following are explicitly out of scope for the first MVP:

- file transfer
- clipboard synchronization
- audio streaming
- chat or annotations
- user accounts, organizations, or team management
- unattended access with full account-based device management
- mobile clients
- multi-party viewing or collaborative sessions
- multi-monitor switching UI
- recording, audit history, or enterprise policy controls
- a custom relay media service beyond standard WebRTC interoperability needs

These are valid future roadmap items, but they are not part of the first product slice.

## 5. Product Principles

- Minimal first: prefer a narrow, reliable workflow over broad feature coverage.
- Direct by default: media and control should go peer-to-peer when possible.
- Browser friendly: the controller experience should work from a modern browser.
- Self-hostable by design: operators should be able to run the signaling layer themselves.
- Explicit trust boundaries: remote control is security-sensitive and must require clear host approval in MVP.
- Versioned protocol: shared message contracts should support future evolution without breaking compatibility silently.

## 6. Target Users

### Primary Users

- developers accessing their own machines remotely
- homelab users self-hosting remote access tools
- small technical teams that want a lightweight open alternative to proprietary remote desktop tools

### Likely Use Cases

- remote troubleshooting on a trusted machine
- personal workstation access from another device
- lightweight support sessions where the host intentionally grants temporary access

## 7. MVP User Experience

### Host Flow

1. The user installs and opens the Tauri host app.
2. The app generates or loads a persistent host identity.
3. The app shows the host ID in the main UI.
4. When the user wants to allow a session, the app generates or reveals a short-lived session code.
5. The app connects to the signaling service and advertises session availability.
6. When a viewer attempts to connect, the host sees a clear approval prompt.
7. If approved, the host begins screen capture and accepts remote input for that session.
8. When the session ends or times out, the code expires and the app returns to an idle state.

### Viewer Flow

1. The user opens the viewer web app.
2. The user enters the host ID and short-lived session code.
3. The viewer calls the signaling API to request a session.
4. The viewer and host exchange SDP and ICE details through the signaling layer.
5. Once connected, the viewer renders the remote desktop.
6. User mouse and keyboard events are translated into protocol messages and sent to the host.
7. The viewer shows connection state, approval pending state, and clear disconnect/error messages.

## 8. High-Level Architecture

The product is composed of four main pieces:

- `apps/host`: Tauri desktop application installed on the controlled machine
- `apps/viewer`: vanilla HTML and TypeScript web application used by the controller/viewer
- `apps/signaling`: Cloudflare Worker that exposes signaling APIs and coordinates sessions with Durable Objects
- `packages/protocol`: shared TypeScript protocol definitions used by viewer and signaling, and mirrored as needed by the host boundary

### Architecture Decisions

- WebRTC is the transport for screen media and remote control messages.
- Cloudflare Workers are used for signaling, session coordination, and lightweight API endpoints.
- Durable Objects own per-session or per-host coordination state.
- The signaling layer is not the media plane.
- Direct peer connection is the default target.
- STUN and TURN configuration must be supported because some networks will require ICE fallback, but building and operating a custom relay service is not an MVP requirement.

## 9. Repository Shape

The monorepo should be structured as follows:

```text
apps/
  host/         Tauri desktop app for the controlled machine
  viewer/       Browser UI for the controller
  signaling/    Cloudflare Worker and Durable Objects
packages/
  protocol/     Shared contracts, message types, enums, validation helpers
.docs/
  PRD.md
  specs/
  plans/
```

### Package Responsibilities

#### `apps/host`

- host identity generation and persistence
- session code generation and expiration handling
- signaling client
- screen capture start and stop
- remote keyboard and mouse input injection
- host approval and disconnect UI
- local configuration management

#### `apps/viewer`

- connection form and session states
- WebRTC peer setup in the browser
- remote desktop rendering
- keyboard and mouse capture
- user-facing errors and reconnect guidance

#### `apps/signaling`

- create and validate session attempts
- coordinate host and viewer presence
- relay signaling messages only
- maintain session lifecycle state in Durable Objects
- expose health and version endpoints useful for operations

#### `packages/protocol`

- versioned signaling message schema
- session states and error codes
- host and viewer payload types
- validation helpers for runtime boundary checks where useful

## 10. Functional Requirements

### 10.1 Host Application

The host app must:

- run as a native desktop application built with Tauri
- persist a stable host ID across restarts
- display the host ID clearly in the UI
- generate or expose a short-lived session code for a new session
- connect to the configured signaling backend
- receive incoming connection requests bound to the host ID and session code
- require explicit host approval before enabling remote control
- capture the primary display for MVP
- send screen media over WebRTC to the viewer
- accept keyboard and mouse events from the active session only
- end the session cleanly on disconnect, rejection, timeout, or local cancellation

The host app should also:

- show connection state such as idle, waiting, approval pending, connected, and disconnected
- prevent more than one active remote control session in MVP
- make it clear when remote control is active

### 10.2 Viewer Application

The viewer app must:

- be implemented as a simple web application with vanilla HTML, CSS, and TypeScript
- provide a form for host ID and session code entry
- validate basic input before sending requests
- request a session from the signaling service
- participate in SDP and ICE exchange via signaling
- render the remote video stream with low-friction controls
- capture mouse movement, clicks, scroll, and keyboard input
- send normalized remote input messages to the host
- display approval pending, connecting, connected, disconnected, and failed states

The viewer app should:

- handle browser focus and input-capture edge cases cleanly
- expose a manual disconnect control
- show actionable error messages rather than generic failures

### 10.3 Signaling Service

The signaling service must:

- run on Cloudflare Workers
- use Durable Objects for stateful session coordination
- validate host ID and session code combinations
- support host registration or presence announcement for active sessions
- allow a viewer to request a connection to a host
- relay offer, answer, and ICE candidate messages between peers
- manage session expiry and invalidation
- enforce single active session semantics for MVP
- return stable error codes for known failure states

The signaling service should:

- expose a lightweight health endpoint
- expose a version endpoint matching protocol versions
- log enough operational events for debugging without storing sensitive session contents

## 11. Session Model

### Host Identity

- Every installed host has a persistent host ID.
- The host ID is not sufficient on its own to start a session.
- The host ID should be stable unless the user explicitly resets the host identity.

### Session Code

- A session code is short-lived and tied to a single host.
- A session code is required along with the host ID for session initiation.
- A session code expires automatically after a short time window or after session completion.
- A used or expired code cannot be reused.

### Session Constraints

- Only one active remote control session per host is supported in MVP.
- The host must explicitly approve a session before control begins.
- Session state is transient and stored in the signaling layer only as long as needed for coordination.

## 12. Session Lifecycle

The expected lifecycle is:

1. Host launches and loads persistent host identity.
2. Host requests or creates a new connectable session state from signaling.
3. Host displays host ID and session code.
4. Viewer submits host ID and session code.
5. Signaling validates the attempt and creates a pending session in the relevant Durable Object.
6. Host is notified of an incoming session request.
7. Host approves or rejects the request.
8. If approved, offer, answer, and ICE messages are exchanged.
9. WebRTC connection is established.
10. Screen stream and input channel become active.
11. Session ends due to local disconnect, remote disconnect, timeout, approval rejection, or transport failure.
12. Durable Object clears the transient session state and the code becomes invalid.

## 13. Protocol Boundaries

The shared protocol should be versioned from the start.

### Message Categories

- host presence and readiness
- viewer session request
- approval response
- SDP offer and answer
- ICE candidate exchange
- session state changes
- disconnect and termination reasons
- remote input events
- error responses

### Protocol Requirements

- Every message should include a protocol version.
- Session and peer identifiers should be explicit.
- Error codes should be machine-readable.
- Runtime validation should be applied at trust boundaries.
- Unknown protocol versions should fail clearly.

## 14. Security And Trust Model

Remote control software has a high security bar even in MVP.

### Security Requirements

- Host approval is mandatory for every session in MVP.
- Host ID alone must not grant access.
- Session codes must expire and must not be reusable.
- Signaling endpoints must validate message ownership and session association.
- The host must ignore remote input unless the session is approved and active.
- The system must avoid logging secrets, raw session codes, or sensitive host information where possible.
- Transport should use HTTPS and secure WebSocket or equivalent secure Worker transport where applicable.

### Deferred Security Features

These are important, but deferred past MVP:

- account-based device ownership
- long-lived unattended access permissions
- end-to-end identity management across devices
- audit logs and compliance controls
- role-based access policies

## 15. Network And Connectivity Assumptions

- The product targets modern desktop environments and modern browsers.
- The preferred path is direct peer-to-peer WebRTC.
- STUN servers are expected as part of normal WebRTC configuration.
- TURN support must be configurable because some real-world networks will require relay fallback.
- The MVP does not include building or tightly coupling a proprietary relay infrastructure into the product scope.

This means the product architecture must leave room for TURN configuration without making the signaling service responsible for transporting media.

## 16. Configuration Model

### Host Configuration

The host app should support configuration for:

- signaling service base URL
- protocol version compatibility
- ICE server list
- local display and input permissions
- optional host identity reset

### Viewer Configuration

The viewer app should support configuration for:

- signaling service base URL
- protocol version compatibility
- ICE server list passed to browser WebRTC setup
- environment-specific API endpoints for local development and production

### Signaling Configuration

The signaling service should support configuration for:

- Durable Object bindings
- allowed origins for viewer app access as needed
- protocol version exposure
- session expiration windows
- optional rate limiting or abuse controls
- operational logging level

### Configuration Principles

- Configuration should be explicit and environment-driven where possible.
- Environment-specific values must not be hardcoded into shared protocol packages.
- Sensible defaults are acceptable for local development, but production configuration must be explicit.

## 17. Deployment Topology

### Self-Hosted Deployment Shape

- Host app installed on the controlled device
- Viewer app hosted as a static web application
- Signaling API deployed to Cloudflare Workers
- Durable Objects used for session coordination
- Optional external STUN and TURN services configured per deployment

### Operational Expectations

- A single operator should be able to deploy the viewer and signaling services with a small amount of environment configuration.
- The system should support local development with separate host, viewer, and signaling processes.
- Production deployment should keep the browser app and signaling API version-compatible.

## 18. Error Handling Expectations

The MVP should prefer explicit, understandable failures.

### User-Facing Errors

- invalid host ID
- invalid or expired session code
- host offline or unavailable
- host rejected the session
- session timed out before approval
- WebRTC negotiation failed
- permissions missing on host
- active session already exists

### System Behavior

- Known failure cases should map to stable error codes.
- Timeouts should be enforced for pending sessions.
- Disconnect reasons should be surfaced to both sides when practical.
- Stale session state should be cleaned automatically.

## 19. UX Expectations

### Host UX

- simple dashboard with host ID and session code
- clear session approval prompt
- obvious connected state indicator
- obvious disconnect control

### Viewer UX

- minimal connection form
- clear states for idle, connecting, approval pending, connected, and error
- full focus on remote desktop once connected
- basic session controls kept sparse and readable

The MVP should feel lightweight rather than feature-dense.

## 20. Observability And Diagnostics

The first release does not need deep analytics, but it does need enough visibility to debug failures.

### Required Signals

- host online or offline presence events
- session request created
- approval granted or rejected
- negotiation started and completed
- disconnect reason
- signaling errors by code

### Constraints

- avoid storing sensitive session contents
- avoid logging raw session codes when possible
- keep diagnostics operational rather than behavioral

## 21. Quality Requirements

### Functional Quality

- one documented happy path from host startup to remote control must work reliably
- invalid and expired session codes must fail predictably
- duplicate or concurrent session attempts must fail predictably
- session teardown must release resources cleanly

### Performance Quality

- the product should feel responsive enough for ordinary desktop interaction
- the MVP is optimized for correctness and simplicity over aggressive latency optimization

### Maintainability Quality

- shared protocol definitions should be centralized in `packages/protocol`
- package boundaries should stay narrow and understandable
- feature growth should not require collapsing signaling and media responsibilities into one service

## 22. Testing Strategy

### Unit Tests

- protocol message validation and error mapping
- viewer input normalization logic
- signaling session state transitions
- host-side session code lifecycle logic where testable

### Integration Tests

- viewer to signaling session creation
- host approval and rejection flows
- signaling exchange for offer, answer, and ICE messages
- session expiry and cleanup behavior

### Manual End-To-End Validation

- start host locally
- open viewer in browser
- connect using host ID and valid session code
- approve session on host
- verify remote screen rendering
- verify keyboard and mouse control
- verify disconnect and cleanup

Full automated end-to-end remote desktop validation can evolve later, but the MVP should have enough coverage to make protocol and signaling regressions obvious.

## 23. Recommended Implementation Order

1. Define `packages/protocol` contracts and versioning.
2. Implement signaling Worker APIs and Durable Object session model.
3. Build the host app shell with identity, session code, and approval flow.
4. Build the viewer app connection flow and session UI states.
5. Integrate WebRTC negotiation and direct media path.
6. Add remote input transport and host-side input injection.
7. Add testing, diagnostics, and deployment documentation.

## 24. Milestones

### Milestone 1: Shared Foundations

- monorepo package boundaries finalized
- protocol package defined
- basic local development configuration documented

### Milestone 2: Signaling Core

- Worker endpoints in place
- Durable Object session coordination working
- session validation and expiry implemented

### Milestone 3: Host MVP

- Tauri host app created
- persistent host ID implemented
- session code generation and approval UI implemented

### Milestone 4: Viewer MVP

- web viewer form and states implemented
- signaling integration complete
- remote desktop container implemented

### Milestone 5: Remote Session End-To-End

- WebRTC media path established
- remote input control working
- disconnect and error flows stabilized

### Milestone 6: Self-Hosting Readiness

- deployment configuration documented
- observability basics in place
- MVP acceptance flow validated

## 25. Future Expansion Areas

The architecture should leave room for later work such as:

- unattended access and device ownership
- richer permission models
- clipboard and file transfer
- multi-monitor support
- mobile-friendly viewer experiences
- relay-assisted connectivity improvements
- account systems and multi-device management

These should build on the same core session and protocol foundations rather than requiring a new product model.

## 26. Final MVP Definition

OpenDesk MVP is complete when a user can:

1. install and run a Tauri host app on a desktop machine
2. obtain a stable host ID and short-lived session code
3. open a browser viewer
4. connect with that host ID and session code through a self-hosted signaling backend
5. receive host approval
6. view the host screen and control it with keyboard and mouse
7. disconnect cleanly with predictable session cleanup

If the product does those steps reliably in a self-hosted setup, the MVP has succeeded.
