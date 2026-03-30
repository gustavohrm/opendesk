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
