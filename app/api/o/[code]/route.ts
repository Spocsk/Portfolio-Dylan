import { after } from "next/server";

import { isTrackingCode, scheduleTrackingEvent, TRANSPARENT_GIF } from "../../../../lib/tracking";

export const dynamic = "force-dynamic";

const GIF_SUFFIX = /\.gif$/i;

const PIXEL_HEADERS = {
  "Content-Type": "image/gif",
  "Content-Length": String(TRANSPARENT_GIF.byteLength),
  "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
  "X-Content-Type-Options": "nosniff",
};

function pixelResponse(): Response {
  return new Response(TRANSPARENT_GIF.slice(), {
    status: 200,
    headers: PIXEL_HEADERS,
  });
}

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  try {
    const { code: segment } = await context.params;
    if (!GIF_SUFFIX.test(segment)) {
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const code = segment.slice(0, -4);
    if (isTrackingCode(code)) {
      const userAgent = request.headers.get("user-agent") ?? "";
      scheduleTrackingEvent({ type: "open", code, userAgent }, (work) => {
        after(() => work);
      });
    }
  } catch {
    // Invalid params or a failed schedule still return the pixel below.
  }

  return pixelResponse();
}
