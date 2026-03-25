FROM node:20-alpine

WORKDIR /app

COPY server/package*.json ./server/
RUN cd server && npm install --omit=dev

COPY server/ ./server/

EXPOSE 3000

CMD ["node", "server/src/index.js"]
