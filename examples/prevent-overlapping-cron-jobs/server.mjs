import { createServer } from 'node:http';

createServer((req, res) => {
  const ok = req.method === 'GET' && req.url === '/ready';
  res.writeHead(ok ? 200 : 404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ready: ok }));
}).listen(8080, '0.0.0.0');
