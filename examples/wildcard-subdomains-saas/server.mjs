import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const dnsName = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizeHost(value) {
  if (typeof value !== 'string') return null;
  const parts = value.toLowerCase().split(':');
  if (parts.length > 2) return null;
  const [input, port] = parts;
  if (port !== undefined && (!/^[0-9]{1,5}$/.test(port) || +port < 1 || +port > 65535)) {
    return null;
  }
  const host = input.endsWith('.') ? input.slice(0, -1) : input;
  return host.length <= 253 && dnsName.test(host) ? host : null;
}

export function createTenantServer(baseDomain) {
  const zone = normalizeHost(baseDomain);
  if (!zone || zone !== baseDomain || zone.length > 246) {
    throw new Error(
      'TENANT_BASE_DOMAIN must be a lowercase DNS name without a port or trailing dot'
    );
  }

  const publicSites = new Map([
    [`alpha.${zone}`, { demo: 'gregale-wildcard-v1', site: 'alpha', heading: 'Alpha demo site' }],
    [`beta.${zone}`, { demo: 'gregale-wildcard-v1', site: 'beta', heading: 'Beta demo site' }],
  ]);

  return createServer((req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };

    if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' });

    // Platform health probes don't need a tenant hostname or return any tenant data.
    if (req.url === '/healthz') return send(200, { ready: true });

    const hosts = req.headersDistinct.host ?? [];
    if (hosts.length !== 1) return send(400, { error: 'invalid_host' });
    const host = normalizeHost(hosts[0]);
    if (!host) return send(400, { error: 'invalid_host' });

    // Do not let X-Forwarded-Host or the URL path select tenants.
    const landing = publicSites.get(host);
    if (req.url !== '/' || !landing) return send(404, { error: 'not_found' });

    // A hostname selects a public demo page. It does not authenticate a user.
    return send(200, landing);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const zone = process.env.TENANT_BASE_DOMAIN ?? 'sites.example.test';
  createTenantServer(zone).listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
