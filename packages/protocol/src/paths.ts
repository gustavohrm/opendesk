export const SIGNALING_PATHS = {
  health: "/health",
  version: "/version",
  requestSession: "/sessions/request",
} as const;

const buildSessionPath = ({ sessionId, suffix }: { sessionId: string; suffix?: string }): string => {
  const basePath = `/sessions/${sessionId}`;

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

export const getHostPresencePath = ({ hostId }: { hostId: string }): string => `/hosts/${hostId}/presence`;
