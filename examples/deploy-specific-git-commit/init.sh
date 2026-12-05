#!/usr/bin/env bash
# Make two synthetic commits in a fresh local directory. This never pushes.
set -euo pipefail
root="${1:?Pass a new directory for the example Git repository}"
mkdir -- "$root"
cd "$root"
git init -b main --quiet
git config user.name 'Gregale fixture'
git config user.email 'fixture@example.invalid'
cat > Dockerfile <<'DOCKER'
FROM node:22-alpine
WORKDIR /app
COPY server.mjs version.txt ./
EXPOSE 8080
CMD ["node","server.mjs"]
DOCKER
cat > server.mjs <<'NODE'
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const version=readFileSync(new URL('./version.txt',import.meta.url),'utf8').trim();
createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({version}));}).listen(8080,'0.0.0.0');
NODE
printf 'older\n' > version.txt
git add .
git commit --quiet -m 'Older version, never deployed'
printf 'main\n' > version.txt
git add version.txt
git commit --quiet -m 'Current main'
