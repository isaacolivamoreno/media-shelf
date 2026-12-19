#!/bin/sh
set -u

cd /app

update_repo() {
  git fetch --depth 1 origin main >/dev/null 2>&1 || return 1
  LOCAL=$(git rev-parse HEAD 2>/dev/null || echo "")
  REMOTE=$(git rev-parse origin/main 2>/dev/null || echo "")
  [ -z "$REMOTE" ] && return 1
  [ "$LOCAL" = "$REMOTE" ] && return 1

  echo "[auto-update] New commit $REMOTE (was $LOCAL), rebuilding..."
  OLD_LOCK=$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}')
  git reset --hard origin/main || return 1
  NEW_LOCK=$(sha256sum package-lock.json 2>/dev/null | awk '{print $1}')

  if [ "$OLD_LOCK" != "$NEW_LOCK" ]; then
    npm ci || return 1
  fi
  npm run build || return 1
  chmod +x /app/entrypoint.sh 2>/dev/null || true
  return 0
}

# Always pull latest on container start / deploy
update_repo || true

trap 'kill "$APP_PID" 2>/dev/null || true; exit 0' TERM INT

while true; do
  node server/dist/index.cjs &
  APP_PID=$!

  while kill -0 "$APP_PID" 2>/dev/null; do
    sleep 300 &
    SLEEP_PID=$!
    wait "$SLEEP_PID" 2>/dev/null || true
    kill -0 "$APP_PID" 2>/dev/null || break

    if update_repo; then
      echo "[auto-update] Restarting server with new build..."
      kill "$APP_PID" 2>/dev/null || true
      wait "$APP_PID" 2>/dev/null || true
      break
    fi
  done

  sleep 2
done
