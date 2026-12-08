import { createServer } from 'node:http';
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'GET' && req.url === '/healthz') return res.end('{"ok":true}');
  if (req.method === 'GET' && req.url === '/rotation-proof') {
    return res.end('{"fixture":"consumer-rotation-v1","records":[]}');
  }
  res.statusCode = 404;
  res.end('{"error":"not_found"}');
});
server.listen(Number(process.env.PORT ?? 8080), '0.0.0.0');
