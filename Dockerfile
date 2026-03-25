FROM node:20-alpine

WORKDIR /app

# Install server dependencies
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

# Copy server source
COPY server/src ./server/src

EXPOSE 3000

ENV NODE_ENV=production

CMD ["node", "server/src/index.js"]
