export const PROTOCOL_VERSION = "0.1.0";

export const SIGNALING_PATHS = {
  health: "/health",
  version: "/version",
} as const;

export const SESSION_STATES = ["idle", "pending", "active", "closed"] as const;

export type SessionState = (typeof SESSION_STATES)[number];
