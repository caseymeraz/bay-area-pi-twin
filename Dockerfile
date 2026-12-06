# Multi-stage production Dockerfile for full-stack BayTwin PI (Express + SQLite + React)
FROM node:22-slim AS builder

WORKDIR /app

COPY package.json ./
COPY shared ./shared
COPY server/package.json server/package-lock.json ./server/
COPY client/package.json client/package-lock.json ./client/

RUN npm --prefix server ci && npm --prefix client ci

COPY server ./server
COPY client ./client

RUN npm --prefix server run build && npm --prefix client run build

FROM node:22-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY --from=builder /app/server/package.json /app/server/package-lock.json ./server/
RUN npm --prefix server ci --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/data

EXPOSE 3001
VOLUME ["/app/server/data"]

WORKDIR /app/server
CMD ["node", "dist/server/src/index.js"]
