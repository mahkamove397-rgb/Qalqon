FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY mobile/package.json mobile/package.json
RUN npm ci --workspace backend
COPY backend backend
WORKDIR /app/backend
RUN npx prisma generate && npm run build
WORKDIR /app
RUN npm prune --omit=dev --workspace backend
WORKDIR /app/backend
ENV NODE_ENV=production
USER node
EXPOSE 4000
CMD ["node", "dist/src/server.js"]
