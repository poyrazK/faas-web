import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const bodies = {
  before: '{"fixture":"stale-cache","revision":"catalog-v1","items":["notebook"]}',
  failure: '{"fixture":"stale-cache","error":"synthetic_origin_503"}',
  after: '{"fixture":"stale-cache","revision":"catalog-v2","items":["notebook","pen"]}',
};

export function catalogServer(now = Date.now) {
  return createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    function send(status, body, eligible = false) {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        // Disable the outer CDN; let the exact Gregale rule decide eligibility.
        'CDN-Cache-Control': 'no-store',
        ...(eligible ? {} : { 'Cache-Control': 'no-store' }),
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, '{}');
    if (url.pathname === '/healthz') return send(200, '{"ok":true}');
    if (url.pathname !== '/catalog') return send(404, '{}');

    const run = url.searchParams.get('run');
    const down = Number(url.searchParams.get('down'));
    const recovery = Number(url.searchParams.get('recover'));
    if (!run || !/^[\w-]{1,60}$/.test(run) ||
        !Number.isSafeInteger(down) || down <= 0 ||
        !Number.isSafeInteger(recovery) || recovery <= down || recovery - down > 300) {
      return send(400, '{"error":"pass run, down and recover (Unix seconds)"}');
    }
    const seconds = Math.floor(now() / 1000);
    if (seconds < down) return send(200, bodies.before, true);
    if (seconds < recovery) return send(503, bodies.failure);
    return send(200, bodies.after, true);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  catalogServer().listen(Number(process.env.PORT || 8080), '0.0.0.0');
}
