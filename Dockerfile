# One-server Bunni (app + /wisp/) for container hosts: Northflank, Fly.io, a VPS with Docker...
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci --omit=dev
COPY . .
RUN node scripts/copy-vendor.js
ENV NODE_ENV=production PORT=8080 TRUST_PROXY=1
EXPOSE 8080
USER node
CMD ["node", "server.js"]
