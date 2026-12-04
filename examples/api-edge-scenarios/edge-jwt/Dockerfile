FROM node:24-alpine
WORKDIR /app
COPY server.mjs jwks.json ./
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
