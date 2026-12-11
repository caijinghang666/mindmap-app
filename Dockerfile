FROM node:20-alpine

WORKDIR /app
COPY package.json ./
RUN npm config set registry https://registry.npmmirror.com && npm install --omit=dev

COPY server.js ./
COPY public ./public

ENV PORT=3000
ENV DB_PATH=/app/data/mindmap.db

EXPOSE 3000
CMD ["node", "server.js"]
