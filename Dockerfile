
# Build the React client and bundle the Express server.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
# Only the build tools are needed here (Vite, TypeScript, esbuild), so skip the
# native install scripts for better-sqlite3 and sharp. They are installed in the
# runtime stage instead.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build

# Runtime image with production dependencies only.
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
# better-sqlite3 downloads a prebuilt binary for linux x64 and arm64. The
# compiler toolchain is installed only when no prebuild is available, and it is
# removed again afterwards so the final image stays small.
RUN \
  apt-get update \
  && apt-get install -y --no-install-recommends fonts-dejavu-core ca-certificates \
  && if ! npm ci --omit=dev -w server --no-audit --no-fund; then \
       echo "Prebuilt native modules unavailable, building from source" \
       && apt-get install -y --no-install-recommends python3 make g++ \
       && npm ci --omit=dev -w server --no-audit --no-fund; \
     fi \
  && node -e "const db = require('better-sqlite3')(':memory:'); db.prepare('select 1').get(); require('sharp'); require('music-metadata'); console.log('native modules ok')" \
  && apt-get purge -y python3 make g++ \
  && apt-get autoremove -y \
  && rm -rf /var/lib/apt/lists/* /root/.npm
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
RUN mkdir -p /app/data
ENV PORT=8080
ENV DATA_DIR=/app/data
EXPOSE 8080
VOLUME /app/data
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/dist/index.cjs"]
