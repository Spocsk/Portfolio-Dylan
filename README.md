# Dylan Portfolio

Personal portfolio website built with Next.js App Router and TypeScript.

## Tech Stack

- Next.js
- React
- TypeScript
- CSS
- Vercel Analytics

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Start the production server:

```bash
npm run start
```

## Project Structure

```text
.
├── app/
├── components/
├── lib/
├── public/
├── style.css
├── next.config.ts
├── tsconfig.json
└── package.json
```

## Prospecting tracking

Email campaigns can record a click and an open without cookies and without storing an IP address.

| Signal | URL | Airtable `Type` |
| --- | --- | --- |
| Click | `https://www.dylan-cdo.fr/?r=<code>` | `click` |
| Open | `https://www.dylan-cdo.fr/api/o/<code>.gif` | `open` |

`<code>` matches `^[a-z0-9]{4,6}$` (for example `ab12k`). Any other value is ignored. The pixel still returns the same 43-byte transparent GIF for an unknown or invalid code, with `Content-Type: image/gif` and `Cache-Control: no-store, no-cache`.

Use the `www` host in the links. A request to the bare domain is still redirected to `www` with a 308 and the query string kept; the click is recorded once, on the request that is actually served, so the redirect is not counted twice.

Each event is one Airtable record: `Code`, `Type` (`open` or `click`), `Date` (ISO-8601), `User-Agent` (raw header), `Suspect` (checkbox). `Suspect` is checked for an empty user agent, Gmail's `GoogleImageProxy`, the Apple Mail Privacy Protection WebKit signature, and known link scanners. The write is not awaited. If Airtable is down, or `AIRTABLE_TOKEN`, `AIRTABLE_BASE_ID`, or `AIRTABLE_TRACKING_TABLE` is unset, the page and the pixel respond as usual and nothing is stored.

Create the five fields in Airtable before sending mail (`Type` may be a single line text or a single select; unknown select options are typecast). In Coolify, set the three variables on the running service. They are read at request time, so a rebuild is not required for a value change — restart the container after saving them.

### Try it locally

```bash
cp .env.example .env.local
# Fill the three variables, then:
npm run dev
```

Without those variables the routes still respond; they just do not call Airtable.

```bash
# 43-byte GIF, image/gif, not cached. Valid code logs an open when env is set.
curl -D - -o pixel.gif http://localhost:3000/api/o/ab12.gif
wc -c pixel.gif

# Invalid code: same GIF, no Airtable row.
curl -D - -o pixel-invalid.gif http://localhost:3000/api/o/NOPE.gif

# Homepage is unchanged. Valid code logs one click.
curl -o /dev/null -D - "http://localhost:3000/?r=ab12"

# Bare domain still redirects once and does not itself log the click.
curl -o /dev/null -D - -H "Host: dylan-cdo.fr" "http://localhost:3000/?r=ab12"

# Empty user agent and Gmail's image proxy are stored with Suspect checked.
curl -o /dev/null -D - -A "" "http://localhost:3000/?r=ab12"
curl -o /dev/null -D - -A "Mozilla/5.0 (via ggpht.com GoogleImageProxy)" http://localhost:3000/api/o/ab12.gif
```

## Notes

- `/` is the canonical portfolio route.
- `/portfolio.html` is redirected to `/` for backward compatibility.
- The intro loader is disabled so the portfolio loads immediately.
- Vercel Analytics is mounted in the root Next.js layout.

## License

This project is for personal portfolio use.
