# Media Shelf

A small self-hosted shelf for vinyl, CDs, cassettes, movies, and the audio gear you actually own. The collection lives in a 3D studio shelf. Click a piece to spin it and read the notes.

## Run it locally

```bash
npm install
npm run dev
```

The site is at http://localhost:5173. The API listens on port 8080 and the dev server proxies `/api` and `/media` to it.

For a single process, closer to production:

```bash
npm run build
npm start
```

Open http://localhost:8080.

## Environment

Copy `.env.example` to `.env` if you want local overrides. The server reads that file without replacing variables you already exported.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | Port the server binds on `0.0.0.0` |
| `DATA_DIR` | `./data` | SQLite file and uploaded images |
| `ADMIN_PASSCODE` | empty | When set, browsing stays public and writes need the passcode |

Leave `ADMIN_PASSCODE` empty while you are the only person on the machine. The shelf then saves immediately, and the interface says editing is open. Set a long passcode before you put the site on a network or a tunnel. Visitors can still browse. Add, edit, delete, cover search, and cover import ask for the passcode and keep an HTTP-only session cookie for 30 days.

## Docker

```bash
docker compose up -d --build
```

Compose publishes host port 8090 and mounts `./data` at `/app/data` inside the container. The process inside the container still listens on 8080. `ADMIN_PASSCODE` comes from the environment and is not baked into the image. For a UGREEN NAS behind an existing Cloudflare Tunnel, follow `NAS-DEPLOY.md`.

## Share it

Any host that can reach the server is enough. A Cloudflare quick tunnel:

```bash
cloudflared tunnel --url http://localhost:8080
```

Cover search calls the public iTunes Search API and Cover Art Archive, so the server needs outbound HTTPS for that button. Uploads, pasted images, and pasted image URLs stay on disk either way. Pasted URLs are fetched by the server and saved locally, so the shelf never asks the browser to load them into WebGL.

## What gets seeded

The first boot of an empty database adds four labeled sample items (one vinyl, one CD, one cassette, one movie) and Isaac's audio gear:

- Pioneer DJM-600, Roland 909, and Klipsch ProMedia Heritage 2.1, grouped as DJ Setup
- A featured DJ Setup (Full Booth): Isaac's bedroom, with two Roland 909 turntables and the DJM-600 on the walnut desk, the Klipsch satellites on the floating shelves, and a gold Pioneer DDJ-SB3-N on the bed
- Korg Electribe SX, Marantz DV4400, Marantz PM6006, Stanton M.203, and Sony WH-1000XM4, grouped as Audio Devices

Use More, then Remove sample items, to clear only the four samples. Restore sample items puts those four back. Owned gear is not a sample, so it stays. The shelf records that it has already seeded. Emptying the shelf yourself does not bring the samples or the gear back on the next boot.

## Data

`DATA_DIR` holds `shelf.sqlite` and an `uploads` folder of WebP images. The database uses delete journal mode so it can sit on a network volume. Covers are cropped to the frame for the type: square for vinyl and CD, wide for cassettes and audio gear, portrait for movies and other.

Accepted uploads are JPEG, PNG, and WebP. HEIC and AVIF are accepted when the installed image library can read them. If you skip a front cover, the server draws a typographic sleeve.

## Filters

All, Vinyl, CD, Cassette, Movie, Audio Gear, and Other. Search looks at title, artist or brand, year, tags, format, and notes.

Gear with a built-in model renders that model on the shelf and on the inspect stage. Drag to spin. While a piece is open, its animation runs: platters, meters, woofers, and tubes.

Opening a vinyl record drops you inside Isaac's bedroom. Two Roland 909 turntables flank the Pioneer DJM-600 on the walnut desk, the Klipsch satellites sit on the black floating shelves, and the sub is under the right side of the desk. An IKEA FORSÅ lamp, the Marantz remote, the desk keys, and the Sony headphones stay on the desk. Drag to orbit the whole room. Bay Window frames the chrome CD rack, and Bed frames the plaid duvet, the posters, and the gold Pioneer DDJ-SB3-N. The Amoeba crate opens a digging list, and the CD rack opens the discs. The record sits on the platter with its cover on the label, and the jacket stands beside Deck A. Play spins that deck at 33 1/3 RPM and walks the tonearm across the grooves. The DJM-600 crossfader and the channel trims for Deck A (CH-1) and Deck B (CH-4) can be dragged in the scene or set from the mixer panel. Meters follow the audio, and the woofers pulse with the bass.

`MUSIC_DIR` and `MOVIES_DIR` are optional folders. More, then Rescan NAS Music, reads audio tags (or the folder and file name) and movie filenames such as `Blade Runner (1982).mp4`. Albums land on the shelf as vinyl. Movies land as movies. Insert & Play drops the disc into the Marantz DV4400, pans up to the wall TV, and opens a fullscreen player. Eject / Back to Room returns to the shelf. mp4 and webm are the formats browsers play reliably.

## Scripts

- `npm run dev` starts the API and the Vite client
- `npm run build` typechecks the client, builds the site, and bundles the server
- `npm start` serves the built site and the API
- `npm test` runs the API tests
- `npm run typecheck` checks the server and the client
