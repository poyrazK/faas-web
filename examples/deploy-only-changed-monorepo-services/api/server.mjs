import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8').trim();
const service = read('service.txt');
const revision = read('revision.txt');
let shared = null;
try {
  shared = read('shared.txt');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const server = createServer((req, res) => {
  const known = req.method === 'GET' && ['/', '/ready'].includes(req.url);
  res.writeHead(known ? 200 : 404, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(known ? { service, revision, shared } : { error: 'not_found' }));
});
server.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
