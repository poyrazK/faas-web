import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function serve(jwks) {
  return createServer((req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' });
    const path = new URL(req.url, 'http://fixture.invalid').pathname;
    if (path === '/healthz' || path === '/') return send(200, { sample: 'jwt-edge-demo' });
    if (path === '/.well-known/jwks.json') return send(200, jwks);
    // This returns only synthetic data. Never expose real data in this fixture.
    if (path === '/api/report') return send(200, { source: 'demo-origin', sample: 'weekly-report' });
    return send(404, { error: 'not_found' });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const jwks = JSON.parse(readFileSync(new URL('./jwks.json', import.meta.url), 'utf8'));
  serve(jwks).listen(Number(process.env.PORT || 8080), '0.0.0.0');
}
