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
