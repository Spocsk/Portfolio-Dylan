// Prospecting events for email clicks (?r=) and the open pixel.
// Failures are swallowed: a tracking outage must never affect the response.

const TRACKING_CODE = /^[a-z0-9]{4,6}$/;

// 1×1 transparent GIF89a (43 bytes).
export const TRANSPARENT_GIF = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff, 0x00, 0x00,
  0x00, 0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
  0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b,
]);

export type TrackingType = "open" | "click";

export type TrackingEvent = {
  type: TrackingType;
  code: string;
  userAgent: string;
};

// Apple Mail Privacy Protection fetches images with a WebKit UA that stops
// after "Gecko" — real Safari always continues with Version/ and Safari/.
const APPLE_MPP =
  /^Mozilla\/5\.0 \((?:Macintosh; Intel Mac OS X [\d_.]+|iPhone; CPU iPhone OS [\d_]+ like Mac OS X|iPad; CPU OS [\d_]+ like Mac OS X)\) AppleWebKit\/[\d.]+ \(KHTML, like Gecko\)$/;

// Email image proxies, link scanners, and obvious non-browser clients.
// A normal browser UA (Chrome, Firefox, Safari, mobile Safari) does not match.
const SUSPECT_UA = [
  /googleimageproxy/i,
  /ggpht\.com/i,
  /yahoomailproxy/i,
  /googlebot/i,
  /bingbot/i,
  /bingpreview/i,
  /applebot/i,
  /duckduckbot/i,
  /baiduspider/i,
  /yandexbot/i,
  /facebookexternalhit/i,
  /twitterbot/i,
  /linkedinbot/i,
  /slackbot/i,
  /slack-imgproxy/i,
  /discordbot/i,
  /telegrambot/i,
  /embedly/i,
  /pinterestbot/i,
  /skypeuripreview/i,
  /vkshare/i,
  /bitlybot/i,
  /redditbot/i,
  /semrush/i,
  /ahrefs/i,
  /mj12bot/i,
  /dotbot/i,
  /petalbot/i,
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /python-urllib/i,
  /go-http-client/i,
  /java\/\d/i,
  /libwww-perl/i,
  /headlesschrome/i,
  /phantomjs/i,
  /selenium/i,
  /puppeteer/i,
  /playwright/i,
  /scrapy/i,
  /httpx\//i,
  /proofpoint/i,
  /mimecast/i,
  /barracuda/i,
  /fireeye/i,
  /trellix/i,
  /symantec/i,
  /messagelabs/i,
  /fortimail/i,
  /fortiguard/i,
  /trend ?micro/i,
  /ironport/i,
  /safelinks/i,
  /microsoft office existence discovery/i,
  /microsoft office protocol discovery/i,
  /msoffice/i,
  /sophos/i,
  /avanan/i,
  /urlscan/i,
  /zscaler/i,
  /forcepoint/i,
  /cloudmark/i,
  /spamtitan/i,
  /hornetsecurity/i,
  /vadesecure/i,
  /darktrace/i,
  /perceptionpoint/i,
  // Office 365 / Defender Safe Links fingerprint (Edge 12 / Chrome 42).
  /edge\/12\.246/i,
  /chrome\/42\.0\.2311\.135/i,
  /preview/i,
  /spider/i,
  /crawler/i,
  /bot\b/i,
];

export function isTrackingCode(value: string | null | undefined): value is string {
  return typeof value === "string" && TRACKING_CODE.test(value);
}

export function isSuspectUserAgent(userAgent: string): boolean {
  const ua = userAgent.trim();
  if (ua.length === 0 || ua === "-" || ua === "Mozilla/5.0") return true;
  if (APPLE_MPP.test(ua)) return true;
  return SUSPECT_UA.some((pattern) => pattern.test(ua));
}

// Dynamic lookup so Coolify can inject these at container start.
// A static `process.env.NAME` read can be frozen at `next build`.
function readEnv(name: string): string | undefined {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

export async function recordTrackingEvent(event: TrackingEvent): Promise<void> {
  try {
    if (!isTrackingCode(event.code)) return;

    const token = readEnv("AIRTABLE_TOKEN");
    const baseId = readEnv("AIRTABLE_BASE_ID");
    const table = readEnv("AIRTABLE_TRACKING_TABLE");
    if (!token || !baseId || !table) return;

    const url = `https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${encodeURIComponent(table)}`;
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        typecast: true,
        records: [
          {
            fields: {
              Code: event.code,
              Type: event.type,
              Date: new Date().toISOString(),
              "User-Agent": event.userAgent,
              Suspect: isSuspectUserAgent(event.userAgent),
            },
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });
    await response.arrayBuffer().catch(() => undefined);
  } catch {
    // Never surface tracking failures to the caller.
  }
}

// Starts the write immediately and, when possible, hands the promise to
// Next.js so a shutdown can drain it. Neither path is awaited by the caller.
export function scheduleTrackingEvent(event: TrackingEvent, register?: (work: Promise<void>) => void): void {
  let work: Promise<void>;
  try {
    work = recordTrackingEvent(event);
  } catch {
    return;
  }

  if (!register) return;

  try {
    register(work);
  } catch {
    // The POST is already running on its own.
  }
}
