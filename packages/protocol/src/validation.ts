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

  return { ok: true, value: envelopeResult.value as unknown as ProtocolMessage };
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
