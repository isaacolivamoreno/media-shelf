#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/app}"
UPDATE_BRANCH="${UPDATE_BRANCH:-main}"
UPDATE_INTERVAL="${UPDATE_INTERVAL:-300}"
AUTO_UPDATE="${AUTO_UPDATE:-true}"
SERVER_CMD="${SERVER_CMD:-node server/dist/index.cjs}"

cd "$APP_DIR"

SERVER_PID=""
UPDATER_PID=""
STOPPING="0"

start_server() {
  echo "[entrypoint] Starting Media Shelf server: $SERVER_CMD"
  $SERVER_CMD &
  SERVER_PID=$!
}

stop_server() {
  if [ -n "${SERVER_PID:-}" ] && kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "[entrypoint] Stopping server (pid $SERVER_PID)..."
    kill -TERM "$SERVER_PID" 2>/dev/null || true
    for _ in $(seq 1 20); do
      if ! kill -0 "$SERVER_PID" 2>/dev/null; then
        break
      fi
      sleep 0.5
    done
    if kill -0 "$SERVER_PID" 2>/dev/null; then
      kill -KILL "$SERVER_PID" 2>/dev/null || true
    fi
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  SERVER_PID=""
}

shutdown() {
  STOPPING="1"
  echo "[entrypoint] Caught signal, shutting down cleanly..."
  if [ -n "${UPDATER_PID:-}" ] && kill -0 "$UPDATER_PID" 2>/dev/null; then
    kill -TERM "$UPDATER_PID" 2>/dev/null || true
    wait "$UPDATER_PID" 2>/dev/null || true
  fi
  stop_server
  exit 0
}

trap shutdown SIGTERM SIGINT

check_and_update() {
  if ! [ -d "$APP_DIR/.git" ]; then
    return 1
  fi
  if ! git fetch --depth 1 origin "$UPDATE_BRANCH" >/dev/null 2>&1; then
    echo "[entrypoint] git fetch failed, will retry later"
    return 1
  fi
  local cur_head fetch_head prev_lock new_lock
  cur_head="$(git rev-parse HEAD)"
  fetch_head="$(git rev-parse FETCH_HEAD)"
  if [ "$cur_head" = "$fetch_head" ]; then
    return 1
  fi

  echo "[entrypoint] Update detected: $cur_head -> $fetch_head"
  prev_lock="$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}' || true)"

  if ! git reset --hard "$fetch_head"; then
    echo "[entrypoint] git reset failed, keeping current version"
    return 1
  fi

  new_lock="$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}' || true)"
  if [ "$prev_lock" != "$new_lock" ]; then
    echo "[entrypoint] package-lock.json changed, running npm ci..."
    if ! npm ci --no-audit --no-fund; then
      echo "[entrypoint] npm ci failed, rolling back to $cur_head"
      git reset --hard "$cur_head" || true
      npm ci --no-audit --no-fund || true
      npm run build || true
      return 1
    fi
  fi

  echo "[entrypoint] Building updated app..."
  if ! npm run build; then
    echo "[entrypoint] Build failed for $fetch_head, rolling back to $cur_head"
    git reset --hard "$cur_head" || true
    npm run build || true
    return 1
  fi

  if [ -f "$APP_DIR/entrypoint.sh" ]; then
    chmod +x "$APP_DIR/entrypoint.sh" || true
  fi

  echo "[entrypoint] Build succeeded for $fetch_head, restarting server"
  return 0
}

start_server

if [ "$AUTO_UPDATE" = "true" ]; then
  echo "[entrypoint] Auto-update enabled (branch=$UPDATE_BRANCH, interval=${UPDATE_INTERVAL}s)"
  while [ "$STOPPING" = "0" ]; do
    sleep "$UPDATE_INTERVAL" &
    UPDATER_PID=$!
    wait "$UPDATER_PID" 2>/dev/null || true
    UPDATER_PID=""
    if [ "$STOPPING" = "1" ]; then
      break
    fi
    if ! kill -0 "$SERVER_PID" 2>/dev/null; then
      echo "[entrypoint] Server exited unexpectedly, restarting..."
      start_server
    fi
    if check_and_update; then
      stop_server
      start_server
    fi
  done
else
  wait "$SERVER_PID"
fi
