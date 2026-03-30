export const SIGNALING_PATHS = {
  health: "/health",
  version: "/version",
  requestSession: "/sessions/request",
} as const;

const isDotSegment = (value: string): boolean => value === "." || value === "..";

const encodePathSegment = ({ value, name }: { value: string; name: string }): string => {
  if (value === "") {
    throw new Error(`${name} must not be empty.`);
  }

  if (isDotSegment(value)) {
    throw new Error(`${name} must not be a dot-segment.`);
  }

  return encodeURIComponent(value);
};

const buildSessionPath = ({ sessionId, suffix }: { sessionId: string; suffix?: string }): string => {
  const encodedSessionId = encodePathSegment({ value: sessionId, name: "sessionId" });
  const basePath = `/sessions/${encodedSessionId}`;

  return suffix === undefined ? basePath : `${basePath}/${suffix}`;
};

export const getSessionPath = ({ sessionId }: { sessionId: string }): string => buildSessionPath({ sessionId });

export const getSessionApprovalPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "approve" });

export const getSessionRejectionPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "reject" });

export const getSessionSignalPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "signal" });

export const getSessionDisconnectPath = ({ sessionId }: { sessionId: string }): string =>
  buildSessionPath({ sessionId, suffix: "disconnect" });

export const getHostPresencePath = ({ hostId }: { hostId: string }): string => {
  const encodedHostId = encodePathSegment({ value: hostId, name: "hostId" });

  return `/hosts/${encodedHostId}/presence`;
};
