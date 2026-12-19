# Media Shelf on a UGREEN NAS

Use this when the shelf runs in Docker on a UGREEN DXP2800 (or a similar NAS) that already has a Cloudflare Tunnel. The container listens on port 8080. Compose publishes that as host port 8090, so it does not take the port another app already uses.

## Start it

On the NAS, open a shell in this project directory and run:

```bash
docker compose up -d --build
```

The first start creates a `data` folder next to `docker-compose.yml`. That folder is the whole catalog: `shelf.sqlite` plus an `uploads` directory of cover images. Compose mounts `./data` at `/app/data` inside the container. Rebuilding the image or recreating the container leaves that folder in place, so every item and cover comes back.

To require a passcode for adds, edits, and deletes, put one line in a `.env` file beside the compose file. Do not commit that file.

```bash
ADMIN_PASSCODE=choose-a-long-passcode
```

Browsing stays open either way. Run `docker compose up -d --build` again after you add the line.

Check the shelf from the NAS:

```bash
curl -fsS http://127.0.0.1:8090/api/health
```

A healthy process answers with `"ok":true`.

## Cloudflare Tunnel

In the tunnel that already runs on this NAS, add a public hostname such as `shelf.isaacoliva.io`. Set its service URL to:

```text
http://localhost:8090
```

That is the host port, not the port inside the container. The tunnel keeps its own credentials on the NAS. Do not put a tunnel token in this repository, the Dockerfile, or the compose file.

After Cloudflare saves the hostname, open `https://shelf.isaacoliva.io`.

Cover search calls the public iTunes Search API and Cover Art Archive, so the NAS needs outbound HTTPS for that button. Uploaded covers stay in `./data` either way.

## Music and movies

Compose mounts two read-only folders:

- `NAS_MUSIC_PATH` (default `./music`) at `/music`, exposed to the app as `MUSIC_DIR`
- `NAS_MOVIES_PATH` (default `./movies`) at `/movies`, exposed to the app as `MOVIES_DIR`

Point those variables at the real library shares in the `.env` file beside the compose file, then run `docker compose up -d --build` again. Example:

```bash
NAS_MUSIC_PATH=/volume1/music
NAS_MOVIES_PATH=/volume1/movies
```

On the shelf, open More and choose Rescan NAS Music. That one action scans both folders. Audio files (`.mp3`, `.flac`, `.m4a`, `.wav`, `.ogg`, `.aac`, `.opus`) become vinyl albums. Video files (`.mp4`, `.m4v`, `.webm`, `.mov`, `.mkv`) become movies. A name like `Blade Runner (1982).mp4` becomes the title Blade Runner and the year 1982. Folder art named `cover`, `folder`, `front`, `album`, or `poster` is used as the sleeve. Browsers play `.mp4` and `.webm` reliably. `.mkv` and `.mov` are shelved, and playback depends on the browser.

Rescan needs the passcode when `ADMIN_PASSCODE` is set. Playback does not. A title you edit by hand is left alone on the next rescan.

## Updating after a change

Copy the new files into this project directory, then rebuild the image and recreate the container:

```bash
docker compose up -d --build --force-recreate
```

`--build` makes Docker build a fresh image from the files on disk. Without it, Compose can restart the old image, and the site looks unchanged. Check which version is running:

```bash
docker compose ps
curl -fsS http://127.0.0.1:8090/api/health
```

The health answer includes `"database":"ok"` and a `library` block that says whether the music and movie folders are `ok`, `missing`, `unreadable`, or `unset`.

If the container is new but the browser still shows the old site, the browser is holding an old copy. The server sends `index.html` with `Cache-Control: no-cache`, so a normal reload picks up the new build. The files under `/assets/` have hashed names and are cached for a year, which is safe because a new build gives them new names. A request for an `/assets/` file that no longer exists returns 404 instead of the HTML page. If an old page still appears, do a hard reload, or clear the site data for the hostname. If Cloudflare caches HTML for the hostname, purge that cache too.

The catalog in `./data` is kept across rebuilds. Do not delete that folder when you update.

## If a share is not mounted

When a bind mount source is missing, Docker creates an empty folder in its place. A rescan that finds no audio or video files in a library that already has scanned items keeps those items and returns a `warning` for that side instead of removing them. A folder that is missing or unreadable is treated the same way. The server log prints the warning, and `/api/health` shows the folder state.

## Discogs vinyl auto-sync

Media Shelf can automatically sync your Discogs vinyl collection (with locally cached cover photos) and display it inside the Amoeba crate at `https://shelf.isaacoliva.io/vinyls`.

1. Sign in to Discogs and open **Settings -> Developers**.
2. Click **Generate new token** to create a free Personal Access Token.
3. Add these lines to your UGOS Docker environment (or the `.env` file beside `docker-compose.yml`). Never commit the token to git:

```bash
DISCOGS_USERNAME=isaacoliva
DISCOGS_TOKEN=your-personal-access-token
DISCOGS_SYNC_INTERVAL_MINUTES=360
```

4. Rebuild and restart the Docker project in UGOS (or run `docker compose up -d --build`).

The server syncs your vinyl collection automatically on startup and every 6 hours by default. Cover images are cached locally under `/app/data/uploads` so the 3D crate loads fast without hotlinking. You can also trigger an immediate sync from the **Sync Discogs** button inside `/vinyls` (protected by `ADMIN_PASSCODE`).

