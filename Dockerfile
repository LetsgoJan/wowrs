# Image for hosting the game (see docs/HOSTING.md): one Node process that runs the
# game server and serves the built client.
FROM node:26-slim
WORKDIR /app

# Install dependencies first, so this layer is reused when only the source changes.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm ci

COPY packages ./packages
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
CMD ["npm", "start"]
