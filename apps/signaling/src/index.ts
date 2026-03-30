import { PROTOCOL_VERSION, SIGNALING_PATHS } from "@opendesk/protocol";

export interface Env {
  SESSIONS: DurableObjectNamespace;
}

const createJsonResponse = (body: unknown, init: ResponseInit = {}): Response => {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");

  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers,
  });
};

export class SessionCoordinator implements DurableObject {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === SIGNALING_PATHS.health) {
      return createJsonResponse({
        ok: true,
        target: "durable-object",
        protocolVersion: PROTOCOL_VERSION,
      });
    }

    return createJsonResponse(
      {
        ok: false,
        message: "Session coordination scaffold is ready. Session logic is not implemented yet.",
      },
      { status: 501 },
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === SIGNALING_PATHS.health) {
      return createJsonResponse({
        ok: true,
        service: "opendesk-signaling",
        protocolVersion: PROTOCOL_VERSION,
      });
    }

    if (url.pathname === SIGNALING_PATHS.version) {
      return createJsonResponse({
        version: PROTOCOL_VERSION,
      });
    }

    if (url.pathname.startsWith("/sessions/") && request.method === "GET") {
      const sessionName = url.pathname.replace("/sessions/", "");
      const sessionId = env.SESSIONS.idFromName(sessionName || "local");
      const sessionStub = env.SESSIONS.get(sessionId);

      return sessionStub.fetch("https://session.opendesk.internal/health");
    }

    return createJsonResponse(
      {
        ok: false,
        message: "Signaling workspace scaffold is running. Product endpoints are not implemented yet.",
      },
      { status: 404 },
    );
  },
} satisfies ExportedHandler<Env>;
