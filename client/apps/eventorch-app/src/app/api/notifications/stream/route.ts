import { proxyEventStream } from "@/infrastructure/server/sse-proxy";

/** Proxies notification events through the authenticated same-origin session. */
export function GET(request: Request): Promise<Response> {
  return proxyEventStream(request, "/api/v1/notifications/stream");
}
