# Media Shelf context

## Goal

Media Shelf is Isaac's self-hosted collection for vinyl, CDs, cassettes, movies, and the audio gear he owns. The site opens inside the 3D bedroom listening room, not on the dark shelf. The walnut desk holds two Roland 909 turntables and a Pioneer DJM-600. The HYLLIS shelf holds the Marantz DV4400 and Marantz PM6006. Music can play from NAS files, a short iTunes preview, or a built-in demo loop.

## Layout

- `client/` is the React and Three.js interface. Vite builds it into `client/dist`.
- `server/` is the Express API, SQLite catalog, image handling, and NAS scanner.
- `shared/` holds types and the owned-gear seed used by both sides.

Important client modules:

- `client/src/App.tsx` lands in the room, keeps the room mounted, and opens station panels.
- `client/src/scene/ShelfScene.tsx` owns the shelf camera and the room OrbitControls, including WASD movement and station glides.
- `client/src/scene/vinylBooth.tsx` renders the listening room and handles desk controls.
- `client/src/scene/devices/listening-room.js` builds the bedroom: floor, walls, desk wall, HYLLIS shelf, bay, and bed.
- `client/src/scene/devices/booth.ts` plants the desk gear, Marantz stack, cables, and room props.
- `client/src/audio/mixer.ts` runs Deck A, Deck B, the crossfader, and fallback playback.
- `client/src/ui/MixerHud.tsx` is the Play, Pause, and mixer panel.

## Coordinates

Room units use 1 unit = 0.889 m = 35 in. Millimetre models convert with `ROOM_PER_MM = 1/889`. Models already authored in room units must not go through `toRoom`.

The desk sits at the origin. The desk top is about y = 0.857. The back wall is z = -0.62. The HYLLIS shelf stands on the left wall at x = -2.35 and faces +X into the room. Marantz models use +Z as the front, so the shelf yaw is `Math.PI / 2`.

## Audio and Safari

NAS tracks stream from `/api/music/stream/:id` and movies from `/api/movies/stream/:id`. Both honor HTTP Range requests with `Accept-Ranges: bytes`, status 206, `Content-Range`, `Content-Length`, and a content type chosen from the file extension. Safari needs that partial response to start playback.

Play calls `AudioContext.resume()` during the click. Vinyl and CDs both show the mixer panel. If a record or CD has no local file, the server looks up an iTunes 30-second preview and proxies the audio. If the preview is missing or the network is offline, the mixer starts a Web Audio demo loop with vinyl crackle. The HUD labels that source Preview or Demo loop. The loop follows play, pause, volume, trim, and the crossfader. Room movement uses damped OrbitControls, trackpad pinch, right-drag or Shift-drag pan, and WASD or arrow keys. The Room, Desk, Vinyl, CD Rack, HYLLIS, and Bed pills glide the camera to each station. Clicking a station does the same. Esc or Room returns to the full room overview. The camera stays inside the walls and above the floor.

## Catalog and scanner

`DATA_DIR` holds `shelf.sqlite` and uploaded covers. The first empty boot seeds four sample items and ten owned gear pieces. Tests expect 14 media items and 10 gear items.

`MUSIC_DIR` and `MOVIES_DIR` are optional folders. Rescan NAS Music reads audio tags and movie filenames. Albums become vinyl. Movies become movies. A title edited by hand stays unchanged on the next scan.

## NAS deploy

On the UGREEN DXP2800, `docker compose up -d --build` publishes host port 8090 and keeps the process on 8080 inside the container. Compose mounts `./data` at `/app/data`, the music share at `/music`, and the movie share at `/movies`. A Cloudflare Tunnel hostname such as `shelf.isaacoliva.io` should point at `http://localhost:8090`. See `NAS-DEPLOY.md`.

## Standing constraints

- Do not use em dashes or en dashes in UI copy, comments, commit messages, or docs.
- Call the turntables Roland 909 in every visible label.
- Keep catalog counts at 14 media items and 10 gear pieces unless the seed itself changes.
- Commits for this project belong under Isaac's GitHub login.

## Open polish

- Tighten desk spacing after the Korg, flat headphones, and left Klipsch share the walnut top.
- Match the three desk-wall shelves more closely to the reference photos.
- Keep the room camera clear of the floor at close orbit angles.
