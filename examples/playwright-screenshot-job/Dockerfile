FROM mcr.microsoft.com/playwright:v1.64.1-noble@sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0
WORKDIR /work
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 OUTPUT_FILE=/tmp/screenshot.png
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY render.mjs ./
USER pwuser
CMD ["node", "render.mjs"]
