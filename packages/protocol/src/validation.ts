import { type ProtocolErrorCode, isProtocolErrorCode, isSessionRejectionReason } from "./errors";
import { isValidActorId, isValidHostId, isValidSessionCode, isValidSessionId, isValidViewerId } from "./identifiers";
import {
  PROTOCOL_MESSAGE_TYPES,
  REMOTE_INPUT_EVENT_TYPES,
  type ErrorMessage,
  type HostMessage,
  type HostPresenceAnnounceMessage,
  type HostSessionApproveMessage,
  type HostSessionDisconnectMessage,
  type HostSessionRejectMessage,
  type HostSignalAnswerMessage,
  type HostSignalIceMessage,
  type ProtocolMessage,
  type ProtocolMessageType,
  type SessionApprovalRequiredMessage,
  type SessionApprovedMessage,
  type SessionDisconnectedMessage,
  type SessionExpiredMessage,
  type SessionRejectedMessage,
  type SessionRequestedMessage,
  type SessionStateChangedMessage,
  type SignalAnswerRelayMessage,
  type SignalIceRelayMessage,
  type SignalOfferRelayMessage,
  type SignalingMessage,
  type ViewerMessage,
  type ViewerSessionCancelMessage,
  type ViewerSessionDisconnectMessage,
  type ViewerSessionRequestMessage,
  type ViewerSignalIceMessage,
  type ViewerSignalOfferMessage,
  type RemoteInputEvent,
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
    code: ProtocolErrorCode;
    message: string;
  };
}

export type ParseResult<TValue> = ParseSuccess<TValue> | ParseFailure;

const PROTOCOL_MESSAGE_TYPE_SET = new Set<string>(PROTOCOL_MESSAGE_TYPES);
const REMOTE_INPUT_EVENT_TYPE_SET = new Set<string>(REMOTE_INPUT_EVENT_TYPES);

const MAX_SDP_LENGTH = 512 * 1024;
const MAX_ICE_CANDIDATE_LENGTH = 8 * 1024;
const MAX_ERROR_MESSAGE_LENGTH = 4 * 1024;
const MAX_REASON_LENGTH = 1024;

const VIEWER_MESSAGE_TYPE_SET = new Set<ProtocolMessageType>([
  "viewer.session.request",
  "viewer.session.cancel",
  "viewer.signal.offer",
  "viewer.signal.ice",
  "viewer.session.disconnect",
]);

const HOST_MESSAGE_TYPE_SET = new Set<ProtocolMessageType>([
  "host.presence.announce",
  "host.session.approve",
  "host.session.reject",
  "host.signal.answer",
  "host.signal.ice",
  "host.session.disconnect",
]);

const SIGNALING_MESSAGE_TYPE_SET = new Set<ProtocolMessageType>([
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
]);

const fail = (code: ProtocolErrorCode, message: string): ParseFailure => ({
  ok: false,
  error: { code, message },
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const hasOwn = (value: Record<string, unknown>, key: string): boolean => Object.hasOwn(value, key);

const assertNever = (value: never): never => {
  throw new Error(`Unhandled protocol message type: ${String(value)}`);
};

const isProtocolMessageType = (value: string): value is ProtocolMessageType => PROTOCOL_MESSAGE_TYPE_SET.has(value);

const getString = (value: Record<string, unknown>, key: string): string | null => {
  if (!hasOwn(value, key)) {
    return null;
  }

  const fieldValue = value[key];
  return typeof fieldValue === "string" && fieldValue !== "" ? fieldValue : null;
};

const getBoundedString = ({
  value,
  key,
  maxLength,
}: {
  value: Record<string, unknown>;
  key: string;
  maxLength: number;
}): string | null => {
  const fieldValue = getString(value, key);

  if (fieldValue === null || fieldValue.length > maxLength) {
    return null;
  }

  return fieldValue;
};

const getBoolean = (value: Record<string, unknown>, key: string): boolean | null => {
  if (!hasOwn(value, key)) {
    return null;
  }

  return typeof value[key] === "boolean" ? value[key] : null;
};

const getNumber = (value: Record<string, unknown>, key: string): number | null => {
  if (!hasOwn(value, key)) {
    return null;
  }

  return typeof value[key] === "number" && Number.isFinite(value[key]) ? value[key] : null;
};

const getNullableString = (value: Record<string, unknown>, key: string): string | null | undefined => {
  if (!hasOwn(value, key)) {
    return undefined;
  }

  const fieldValue = value[key];
  return typeof fieldValue === "string" || fieldValue === null ? fieldValue : undefined;
};

const getNullableNumber = (value: Record<string, unknown>, key: string): number | null | undefined => {
  if (!hasOwn(value, key)) {
    return undefined;
  }

  const fieldValue = value[key];

  if (fieldValue === null) {
    return null;
  }

  return typeof fieldValue === "number" && Number.isFinite(fieldValue) ? fieldValue : undefined;
};

const isNullableSdpMLineIndex = (value: number | null | undefined): value is number | null => {
  if (value === null) {
    return true;
  }

  return value !== undefined && Number.isInteger(value) && value >= 0;
};

interface EnvelopeValue {
  version: string;
  type: ProtocolMessageType;
  sessionId: string;
  payload: Record<string, unknown>;
}

const toProtocolEnvelope = (envelope: EnvelopeValue) => ({
  version: envelope.version,
  sessionId: envelope.sessionId,
});

const isViewerMessageType = (type: ProtocolMessageType): type is ViewerMessage["type"] =>
  VIEWER_MESSAGE_TYPE_SET.has(type);

const isHostMessageType = (type: ProtocolMessageType): type is HostMessage["type"] => HOST_MESSAGE_TYPE_SET.has(type);

const isSignalingMessageType = (type: ProtocolMessageType): type is SignalingMessage["type"] =>
  SIGNALING_MESSAGE_TYPE_SET.has(type);

const isViewerMessage = (message: ProtocolMessage): message is ViewerMessage => isViewerMessageType(message.type);

const isHostMessage = (message: ProtocolMessage): message is HostMessage => isHostMessageType(message.type);

const isSignalingMessage = (message: ProtocolMessage): message is SignalingMessage =>
  isSignalingMessageType(message.type);

const validateEnvelope = (value: unknown): ParseResult<EnvelopeValue> => {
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

  if (type === null || !isProtocolMessageType(type)) {
    return fail("INVALID_MESSAGE", "Protocol payload has an unknown message type.");
  }

  const sessionId = getString(value, "sessionId");

  if (sessionId === null || !isValidSessionId(sessionId)) {
    return fail("INVALID_MESSAGE", "Protocol payload has an invalid sessionId.");
  }

  return { ok: true, value: { version, type, sessionId, payload: value } };
};

const validateViewerSessionRequest = (envelope: EnvelopeValue): ParseResult<ViewerSessionRequestMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const viewerId = getString(envelope.payload, "viewerId");
  const sessionCode = getString(envelope.payload, "sessionCode");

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

  return {
    ok: true,
    value: { ...toProtocolEnvelope(envelope), type: "viewer.session.request", hostId, viewerId, sessionCode },
  };
};

const validateViewerSessionCancel = (envelope: EnvelopeValue): ParseResult<ViewerSessionCancelMessage> => {
  const viewerId = getString(envelope.payload, "viewerId");

  if (viewerId === null || !isValidViewerId(viewerId)) {
    return fail("INVALID_MESSAGE", "viewer.session.cancel payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "viewer.session.cancel", viewerId } };
};

const validateViewerSignalOffer = (envelope: EnvelopeValue): ParseResult<ViewerSignalOfferMessage> => {
  const viewerId = getString(envelope.payload, "viewerId");
  const sdp = getBoundedString({ value: envelope.payload, key: "sdp", maxLength: MAX_SDP_LENGTH });

  if (viewerId === null || !isValidViewerId(viewerId) || sdp === null) {
    return fail("INVALID_MESSAGE", "viewer.signal.offer payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "viewer.signal.offer", viewerId, sdp } };
};

const validateViewerSignalIce = (envelope: EnvelopeValue): ParseResult<ViewerSignalIceMessage> => {
  const viewerId = getString(envelope.payload, "viewerId");
  const candidate = getBoundedString({
    value: envelope.payload,
    key: "candidate",
    maxLength: MAX_ICE_CANDIDATE_LENGTH,
  });
  const sdpMid = getNullableString(envelope.payload, "sdpMid");
  const sdpMLineIndex = getNullableNumber(envelope.payload, "sdpMLineIndex");

  if (
    viewerId === null ||
    !isValidViewerId(viewerId) ||
    candidate === null ||
    sdpMid === undefined ||
    !isNullableSdpMLineIndex(sdpMLineIndex)
  ) {
    return fail("INVALID_MESSAGE", "viewer.signal.ice payload is malformed.");
  }

  return {
    ok: true,
    value: { ...toProtocolEnvelope(envelope), type: "viewer.signal.ice", viewerId, candidate, sdpMid, sdpMLineIndex },
  };
};

const validateViewerSessionDisconnect = (envelope: EnvelopeValue): ParseResult<ViewerSessionDisconnectMessage> => {
  const viewerId = getString(envelope.payload, "viewerId");
  const reason = getBoundedString({ value: envelope.payload, key: "reason", maxLength: MAX_REASON_LENGTH });

  if (viewerId === null || !isValidViewerId(viewerId) || reason === null) {
    return fail("INVALID_MESSAGE", "viewer.session.disconnect payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "viewer.session.disconnect", viewerId, reason } };
};

const validateHostPresenceAnnounce = (envelope: EnvelopeValue): ParseResult<HostPresenceAnnounceMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const codeIssued = getBoolean(envelope.payload, "codeIssued");

  if (hostId === null || !isValidHostId(hostId) || codeIssued === null) {
    return fail("INVALID_MESSAGE", "host.presence.announce payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "host.presence.announce", hostId, codeIssued } };
};

const validateHostSessionApprove = (envelope: EnvelopeValue): ParseResult<HostSessionApproveMessage> => {
  const hostId = getString(envelope.payload, "hostId");

  if (hostId === null || !isValidHostId(hostId)) {
    return fail("INVALID_MESSAGE", "host.session.approve payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "host.session.approve", hostId } };
};

const validateHostSessionReject = (envelope: EnvelopeValue): ParseResult<HostSessionRejectMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const reason = getString(envelope.payload, "reason");

  if (hostId === null || !isValidHostId(hostId) || reason === null || !isKnownSessionRejectionReason(reason)) {
    return fail("INVALID_MESSAGE", "host.session.reject payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "host.session.reject", hostId, reason } };
};

const validateHostSignalAnswer = (envelope: EnvelopeValue): ParseResult<HostSignalAnswerMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const sdp = getBoundedString({ value: envelope.payload, key: "sdp", maxLength: MAX_SDP_LENGTH });

  if (hostId === null || !isValidHostId(hostId) || sdp === null) {
    return fail("INVALID_MESSAGE", "host.signal.answer payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "host.signal.answer", hostId, sdp } };
};

const validateHostSignalIce = (envelope: EnvelopeValue): ParseResult<HostSignalIceMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const candidate = getBoundedString({
    value: envelope.payload,
    key: "candidate",
    maxLength: MAX_ICE_CANDIDATE_LENGTH,
  });
  const sdpMid = getNullableString(envelope.payload, "sdpMid");
  const sdpMLineIndex = getNullableNumber(envelope.payload, "sdpMLineIndex");

  if (
    hostId === null ||
    !isValidHostId(hostId) ||
    candidate === null ||
    sdpMid === undefined ||
    !isNullableSdpMLineIndex(sdpMLineIndex)
  ) {
    return fail("INVALID_MESSAGE", "host.signal.ice payload is malformed.");
  }

  return {
    ok: true,
    value: { ...toProtocolEnvelope(envelope), type: "host.signal.ice", hostId, candidate, sdpMid, sdpMLineIndex },
  };
};

const validateHostSessionDisconnect = (envelope: EnvelopeValue): ParseResult<HostSessionDisconnectMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const reason = getBoundedString({ value: envelope.payload, key: "reason", maxLength: MAX_REASON_LENGTH });

  if (hostId === null || !isValidHostId(hostId) || reason === null) {
    return fail("INVALID_MESSAGE", "host.session.disconnect payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "host.session.disconnect", hostId, reason } };
};

const validateSessionStateChanged = (envelope: EnvelopeValue): ParseResult<SessionStateChangedMessage> => {
  const state = getString(envelope.payload, "state");

  if (state === null || !isKnownSessionState(state)) {
    return fail("INVALID_MESSAGE", "session.state.changed payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.state.changed", state } };
};

const validateSessionRequested = (envelope: EnvelopeValue): ParseResult<SessionRequestedMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const viewerId = getString(envelope.payload, "viewerId");

  if (hostId === null || !isValidHostId(hostId) || viewerId === null || !isValidViewerId(viewerId)) {
    return fail("INVALID_MESSAGE", "session.requested payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.requested", hostId, viewerId } };
};

const validateSessionApprovalRequired = (envelope: EnvelopeValue): ParseResult<SessionApprovalRequiredMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const viewerId = getString(envelope.payload, "viewerId");

  if (hostId === null || !isValidHostId(hostId) || viewerId === null || !isValidViewerId(viewerId)) {
    return fail("INVALID_MESSAGE", "session.approval.required payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.approval.required", hostId, viewerId } };
};

const validateSessionApproved = (envelope: EnvelopeValue): ParseResult<SessionApprovedMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const viewerId = getString(envelope.payload, "viewerId");

  if (hostId === null || !isValidHostId(hostId) || viewerId === null || !isValidViewerId(viewerId)) {
    return fail("INVALID_MESSAGE", "session.approved payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.approved", hostId, viewerId } };
};

const validateSessionRejected = (envelope: EnvelopeValue): ParseResult<SessionRejectedMessage> => {
  const reason = getString(envelope.payload, "reason");

  if (reason === null || !isKnownSessionRejectionReason(reason)) {
    return fail("INVALID_MESSAGE", "session.rejected payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.rejected", reason } };
};

const validateSessionExpired = (envelope: EnvelopeValue): ParseResult<SessionExpiredMessage> => {
  const reason = getString(envelope.payload, "reason");

  if (reason !== "timeout" && reason !== "code-expired") {
    return fail("INVALID_MESSAGE", "session.expired payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.expired", reason } };
};

const validateSessionDisconnected = (envelope: EnvelopeValue): ParseResult<SessionDisconnectedMessage> => {
  const reason = getBoundedString({ value: envelope.payload, key: "reason", maxLength: MAX_REASON_LENGTH });

  if (reason === null) {
    return fail("INVALID_MESSAGE", "session.disconnected payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "session.disconnected", reason } };
};

const validateSignalOfferRelay = (envelope: EnvelopeValue): ParseResult<SignalOfferRelayMessage> => {
  const viewerId = getString(envelope.payload, "viewerId");
  const sdp = getBoundedString({ value: envelope.payload, key: "sdp", maxLength: MAX_SDP_LENGTH });

  if (viewerId === null || !isValidViewerId(viewerId) || sdp === null) {
    return fail("INVALID_MESSAGE", "signal.offer.relay payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "signal.offer.relay", viewerId, sdp } };
};

const validateSignalAnswerRelay = (envelope: EnvelopeValue): ParseResult<SignalAnswerRelayMessage> => {
  const hostId = getString(envelope.payload, "hostId");
  const sdp = getBoundedString({ value: envelope.payload, key: "sdp", maxLength: MAX_SDP_LENGTH });

  if (hostId === null || !isValidHostId(hostId) || sdp === null) {
    return fail("INVALID_MESSAGE", "signal.answer.relay payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "signal.answer.relay", hostId, sdp } };
};

const validateSignalIceRelay = (envelope: EnvelopeValue): ParseResult<SignalIceRelayMessage> => {
  const actorId = getString(envelope.payload, "actorId");
  const candidate = getBoundedString({
    value: envelope.payload,
    key: "candidate",
    maxLength: MAX_ICE_CANDIDATE_LENGTH,
  });
  const sdpMid = getNullableString(envelope.payload, "sdpMid");
  const sdpMLineIndex = getNullableNumber(envelope.payload, "sdpMLineIndex");

  if (
    actorId === null ||
    !isValidActorId(actorId) ||
    candidate === null ||
    sdpMid === undefined ||
    !isNullableSdpMLineIndex(sdpMLineIndex)
  ) {
    return fail("INVALID_MESSAGE", "signal.ice.relay payload is malformed.");
  }

  return {
    ok: true,
    value: { ...toProtocolEnvelope(envelope), type: "signal.ice.relay", actorId, candidate, sdpMid, sdpMLineIndex },
  };
};

const validateErrorMessage = (envelope: EnvelopeValue): ParseResult<ErrorMessage> => {
  const code = getString(envelope.payload, "code");
  const message = getBoundedString({ value: envelope.payload, key: "message", maxLength: MAX_ERROR_MESSAGE_LENGTH });

  if (code === null || !isKnownProtocolErrorCode(code) || message === null) {
    return fail("INVALID_MESSAGE", "error payload is malformed.");
  }

  return { ok: true, value: { ...toProtocolEnvelope(envelope), type: "error", code, message } };
};

export const parseProtocolMessage = (value: unknown): ParseResult<ProtocolMessage> => {
  const envelopeResult = validateEnvelope(value);

  if (!envelopeResult.ok) {
    return envelopeResult;
  }

  switch (envelopeResult.value.type) {
    case "viewer.session.request":
      return validateViewerSessionRequest(envelopeResult.value);
    case "viewer.session.cancel":
      return validateViewerSessionCancel(envelopeResult.value);
    case "viewer.signal.offer":
      return validateViewerSignalOffer(envelopeResult.value);
    case "viewer.signal.ice":
      return validateViewerSignalIce(envelopeResult.value);
    case "viewer.session.disconnect":
      return validateViewerSessionDisconnect(envelopeResult.value);
    case "host.presence.announce":
      return validateHostPresenceAnnounce(envelopeResult.value);
    case "host.session.approve":
      return validateHostSessionApprove(envelopeResult.value);
    case "host.session.reject":
      return validateHostSessionReject(envelopeResult.value);
    case "host.signal.answer":
      return validateHostSignalAnswer(envelopeResult.value);
    case "host.signal.ice":
      return validateHostSignalIce(envelopeResult.value);
    case "host.session.disconnect":
      return validateHostSessionDisconnect(envelopeResult.value);
    case "session.state.changed":
      return validateSessionStateChanged(envelopeResult.value);
    case "session.requested":
      return validateSessionRequested(envelopeResult.value);
    case "session.approval.required":
      return validateSessionApprovalRequired(envelopeResult.value);
    case "session.approved":
      return validateSessionApproved(envelopeResult.value);
    case "session.rejected":
      return validateSessionRejected(envelopeResult.value);
    case "session.expired":
      return validateSessionExpired(envelopeResult.value);
    case "session.disconnected":
      return validateSessionDisconnected(envelopeResult.value);
    case "signal.offer.relay":
      return validateSignalOfferRelay(envelopeResult.value);
    case "signal.answer.relay":
      return validateSignalAnswerRelay(envelopeResult.value);
    case "signal.ice.relay":
      return validateSignalIceRelay(envelopeResult.value);
    case "error":
      return validateErrorMessage(envelopeResult.value);
  }

  return assertNever(envelopeResult.value.type);
};

export const parseViewerMessage = (value: unknown): ParseResult<ViewerMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (!isViewerMessage(messageResult.value)) {
    return fail("INVALID_MESSAGE", "Expected a viewer message type.");
  }

  return { ok: true, value: messageResult.value };
};

export const parseHostMessage = (value: unknown): ParseResult<HostMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (!isHostMessage(messageResult.value)) {
    return fail("INVALID_MESSAGE", "Expected a host message type.");
  }

  return { ok: true, value: messageResult.value };
};

export const parseSignalingMessage = (value: unknown): ParseResult<SignalingMessage> => {
  const messageResult = parseProtocolMessage(value);

  if (!messageResult.ok) {
    return messageResult;
  }

  if (!isSignalingMessage(messageResult.value)) {
    return fail("INVALID_MESSAGE", "Expected a signaling-origin message type.");
  }

  return { ok: true, value: messageResult.value };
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
