FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json server.js ./
COPY lib/ ./lib/
COPY public/ ./public/
COPY classic/ ./classic/
USER node
CMD ["node", "server.js"]
