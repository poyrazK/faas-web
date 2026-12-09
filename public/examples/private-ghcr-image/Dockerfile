FROM node:24-alpine
WORKDIR /app
ARG REVISION
RUN case "$REVISION" in v1|v2) ;; *) exit 1 ;; esac
ENV REVISION=$REVISION
COPY --chown=node:node server.mjs .
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
