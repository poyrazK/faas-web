#!/usr/bin/env bash
# Run only on a disposable copy of this starter. Compose can now copy from shared/.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ "$(cat frontend/service.txt)" == frontend && "$(cat api/service.txt)" == api ]]
cat > compose.yaml <<'YAML'
services:
  frontend:
    build:
      context: .
      dockerfile: frontend/Dockerfile
    ports: ["8080:8080"]
    x-gregale-access: public
  api:
    build:
      context: .
      dockerfile: api/Dockerfile
    ports: ["8081:8080"]
    x-gregale-access: public
YAML
for service in frontend api; do
  cat > "$service/Dockerfile" <<DOCKER
FROM node:22-alpine
WORKDIR /app
COPY $service/server.mjs $service/service.txt $service/revision.txt ./
COPY shared/version.txt shared.txt
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
DOCKER
done
