import { createServer } from 'node:http';

const html = `<!doctype html><meta charset="utf-8"><title>Shared CORS fixture</title>
<h1>Shared CORS fixture</h1><p>Enter two disposable HTTPS API origins. This sends no credentials.</p>
<form><label>API A <input type="url" name="first" required></label>
<label>API B <input type="url" name="second" required></label><button>Check both</button></form>
<pre></pre><script>
document.querySelector('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const checks = await Promise.all([...new FormData(event.target)].map(async ([label, value]) => {
    try {
      const url = new URL('/api/inventory', value);
      if (url.protocol !== 'https:') throw Error('Use a disposable HTTPS app URL');
      const res = await fetch(url, {credentials:'omit', headers:{'X-Fixture-Client':'browser'}});
      const body = await res.json();
      if (!res.ok || body.revision !== 'cors-fixture-v1' || body.inventory?.[0] !== 'fixture-catalog')
        return [label, {http:res.status, result:'unexpected'}];
      return [label, {http:res.status, result:'fixture JSON read'}];
    } catch (error) {
      return [label, {result:'browser could not read response', details:error.message}];
    }
  }));
  document.querySelector('pre').textContent = JSON.stringify({ origin:location.origin, checks }, null, 2);
});
</script>`;
for (const port of [4173, 4174, 4175]) {
  createServer((_req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(html);
  }).listen(port, 'localhost', () => console.log('http://localhost:' + port));
}
