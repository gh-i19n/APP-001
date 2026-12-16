import { proxyEventStream } from "@/infrastructure/server/sse-proxy";
import { NextResponse } from "next/server";

type Context = { params: Promise<{ eventId: string }> };

const EVENT_ID = /^[a-zA-Z0-9-]{1,100}$/;

/** Validates the event route and proxies its stream through the session cookie. */
export async function GET(
  request: Request,
  context: Context,
): Promise<Response> {
  const { eventId } = await context.params;
  if (!EVENT_ID.test(eventId)) {
    return NextResponse.json({ message: "Invalid event." }, { status: 400 });
  }
  return proxyEventStream(
    request,
    `/api/v1/events/${encodeURIComponent(eventId)}/collaboration/stream`,
  );
}
