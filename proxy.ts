import type { NextFetchEvent, NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { isTrackingCode, scheduleTrackingEvent } from "./lib/tracking";

// Send the bare domain to www so every page has a single canonical host.
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const host = request.headers.get("host");

  if (host === "dylan-cdo.fr" || host === "dylan-cdo.fr:3000") {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.hostname = "www.dylan-cdo.fr";
    url.port = "";
    // The follow-up request on www carries the same query and is the one we log.
    // Recording here as well would count every bare-domain hit twice.
    return NextResponse.redirect(url, 308);
  }

  trackClick(request, event);
  return NextResponse.next();
}

function trackClick(request: NextRequest, event: NextFetchEvent) {
  try {
    const purpose = `${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`.toLowerCase();
    if (purpose.includes("prefetch") || request.headers.get("next-router-prefetch") === "1") return;

    const code = request.nextUrl.searchParams.get("r");
    if (!isTrackingCode(code)) return;

    const userAgent = request.headers.get("user-agent") ?? "";
    scheduleTrackingEvent({ type: "click", code, userAgent }, (work) => {
      event.waitUntil(work);
    });
  } catch {
    // A tracking failure must not change the page or the redirect.
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|favicon.svg|favicon-16x16.png|favicon-32x32.png|apple-touch-icon.png|robots.txt|sitemap.xml|llms.txt|assets/|fonts/).*)",
  ],
};
