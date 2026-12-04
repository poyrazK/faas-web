import http from 'node:http';

export function createServer() {
  return http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    const path = new URL(req.url, 'http://fixture.invalid').pathname;
    if (req.method === 'GET' && path === '/healthz') {
      res.end(JSON.stringify({ healthy: true }));
    } else if (req.method === 'GET' && path === '/api/inventory') {
      res.end(JSON.stringify({ inventory: ['fixture-catalog'], revision: 'cors-fixture-v1' }));
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'fixture_not_found' }));
    }
  });
}

if (import.meta.main) {
  createServer().listen(Number(process.env.PORT || 8080), '0.0.0.0');
}
