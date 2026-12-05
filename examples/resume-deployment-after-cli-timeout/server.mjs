import { createServer } from 'node:http';

createServer((req, res) => {
  const matched = req.method === 'GET' && (req.url === '/ready' || req.url === '/version');
  res.writeHead(matched ? 200 : 404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(matched ? { fixture: 'resume-original-deploy' } : { error: 'not_found' }));
}).listen(8080, '0.0.0.0');
