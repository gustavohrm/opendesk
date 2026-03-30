import type { ProtocolErrorCode, SessionRejectionReason } from "./errors";
import type { SessionState } from "./session";
import { PROTOCOL_VERSION } from "./version";

export const PROTOCOL_MESSAGE_TYPES = [
  "viewer.session.request",
  "viewer.session.cancel",
  "viewer.signal.offer",
  "viewer.signal.ice",
  "viewer.session.disconnect",
  "host.presence.announce",
  "host.session.approve",
  "host.session.reject",
  "host.signal.answer",
  "host.signal.ice",
  "host.session.disconnect",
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
] as const;

export type ProtocolMessageType = (typeof PROTOCOL_MESSAGE_TYPES)[number];

export interface ProtocolEnvelope {
  version: string;
  type: ProtocolMessageType;
  sessionId: string;
}

export interface ViewerSessionRequestMessage extends ProtocolEnvelope {
  type: "viewer.session.request";
  hostId: string;
  viewerId: string;
  sessionCode: string;
}

export interface ViewerSessionCancelMessage extends ProtocolEnvelope {
  type: "viewer.session.cancel";
  viewerId: string;
}

export interface ViewerSignalOfferMessage extends ProtocolEnvelope {
  type: "viewer.signal.offer";
  viewerId: string;
  sdp: string;
}

export interface ViewerSignalIceMessage extends ProtocolEnvelope {
  type: "viewer.signal.ice";
  viewerId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface ViewerSessionDisconnectMessage extends ProtocolEnvelope {
  type: "viewer.session.disconnect";
  viewerId: string;
  reason: string;
}

export interface HostPresenceAnnounceMessage extends ProtocolEnvelope {
  type: "host.presence.announce";
  hostId: string;
  codeIssued: boolean;
}

export interface HostSessionApproveMessage extends ProtocolEnvelope {
  type: "host.session.approve";
  hostId: string;
}

export interface HostSessionRejectMessage extends ProtocolEnvelope {
  type: "host.session.reject";
  hostId: string;
  reason: SessionRejectionReason;
}

export interface HostSignalAnswerMessage extends ProtocolEnvelope {
  type: "host.signal.answer";
  hostId: string;
  sdp: string;
}

export interface HostSignalIceMessage extends ProtocolEnvelope {
  type: "host.signal.ice";
  hostId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface HostSessionDisconnectMessage extends ProtocolEnvelope {
  type: "host.session.disconnect";
  hostId: string;
  reason: string;
}

export interface SessionStateChangedMessage extends ProtocolEnvelope {
  type: "session.state.changed";
  state: SessionState;
}

export interface SessionRequestedMessage extends ProtocolEnvelope {
  type: "session.requested";
  hostId: string;
  viewerId: string;
}

export interface SessionApprovalRequiredMessage extends ProtocolEnvelope {
  type: "session.approval.required";
  hostId: string;
  viewerId: string;
}

export interface SessionApprovedMessage extends ProtocolEnvelope {
  type: "session.approved";
  hostId: string;
  viewerId: string;
}

export interface SessionRejectedMessage extends ProtocolEnvelope {
  type: "session.rejected";
  reason: SessionRejectionReason;
}

export interface SessionExpiredMessage extends ProtocolEnvelope {
  type: "session.expired";
  reason: "timeout" | "code-expired";
}

export interface SessionDisconnectedMessage extends ProtocolEnvelope {
  type: "session.disconnected";
  reason: string;
}

export interface SignalOfferRelayMessage extends ProtocolEnvelope {
  type: "signal.offer.relay";
  viewerId: string;
  sdp: string;
}

export interface SignalAnswerRelayMessage extends ProtocolEnvelope {
  type: "signal.answer.relay";
  hostId: string;
  sdp: string;
}

export interface SignalIceRelayMessage extends ProtocolEnvelope {
  type: "signal.ice.relay";
  actorId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

export interface ErrorMessage extends ProtocolEnvelope {
  type: "error";
  code: ProtocolErrorCode;
  message: string;
}

export type ViewerMessage =
  | ViewerSessionRequestMessage
  | ViewerSessionCancelMessage
  | ViewerSignalOfferMessage
  | ViewerSignalIceMessage
  | ViewerSessionDisconnectMessage;

export type HostMessage =
  | HostPresenceAnnounceMessage
  | HostSessionApproveMessage
  | HostSessionRejectMessage
  | HostSignalAnswerMessage
  | HostSignalIceMessage
  | HostSessionDisconnectMessage;

export type SignalingMessage =
  | SessionStateChangedMessage
  | SessionRequestedMessage
  | SessionApprovalRequiredMessage
  | SessionApprovedMessage
  | SessionRejectedMessage
  | SessionExpiredMessage
  | SessionDisconnectedMessage
  | SignalOfferRelayMessage
  | SignalAnswerRelayMessage
  | SignalIceRelayMessage
  | ErrorMessage;

export type ProtocolMessage = ViewerMessage | HostMessage | SignalingMessage;

export const createProtocolEnvelope = ({
  sessionId,
  type,
}: {
  sessionId: string;
  type: ProtocolMessageType;
}): ProtocolEnvelope => ({
  version: PROTOCOL_VERSION,
  type,
  sessionId,
});

export const REMOTE_INPUT_EVENT_TYPES = ["keyboard", "pointer-move", "pointer-button", "wheel", "input-reset"] as const;

export type RemoteInputEventType = (typeof REMOTE_INPUT_EVENT_TYPES)[number];

export interface RemoteInputEnvelope {
  type: RemoteInputEventType;
}

export interface KeyboardInputEvent extends RemoteInputEnvelope {
  type: "keyboard";
  key: string;
  code: string;
  action: "down" | "up";
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

export interface PointerMoveInputEvent extends RemoteInputEnvelope {
  type: "pointer-move";
  x: number;
  y: number;
}

export interface PointerButtonInputEvent extends RemoteInputEnvelope {
  type: "pointer-button";
  x: number;
  y: number;
  button: 0 | 1 | 2;
  action: "down" | "up";
}

export interface WheelInputEvent extends RemoteInputEnvelope {
  type: "wheel";
  deltaX: number;
  deltaY: number;
}

export interface InputResetEvent extends RemoteInputEnvelope {
  type: "input-reset";
}

export type RemoteInputEvent =
  | KeyboardInputEvent
  | PointerMoveInputEvent
  | PointerButtonInputEvent
  | WheelInputEvent
  | InputResetEvent;
