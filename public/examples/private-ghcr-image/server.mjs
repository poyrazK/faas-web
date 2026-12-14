import { createServer } from 'node:http';

const revision = process.env.REVISION;
if (!['v1', 'v2'].includes(revision)) throw new Error('REVISION must be v1 or v2');

const port = Number(process.env.PORT ?? 8080);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const names = [
  'GHCR_READ_TOKEN',
  'GHCR_WRITE_TOKEN',
  'REGISTRY_TOKEN',
  'GITHUB_TOKEN',
  'GREGALE_TOKEN',
];
const credentialPresent = names.some((name) => Boolean(process.env[name]));

createServer((req, res) => {
  const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  const isVersion = req.method === 'GET' && (pathname === '/' || pathname === '/version');
  res.writeHead(isVersion ? 200 : 404, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(
    JSON.stringify(
      isVersion ? { revision, credential_present: credentialPresent } : { error: 'not found' }
    )
  );
}).listen(port, '0.0.0.0');
