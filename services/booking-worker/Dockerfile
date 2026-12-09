# Образ booking-worker. Node.js 22.18+ запускает TypeScript напрямую (type stripping), сборка не нужна.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY worker.ts ./

USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "worker.ts"]
