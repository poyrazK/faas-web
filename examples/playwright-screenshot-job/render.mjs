import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const PNG_BYTES = 65536;
export const WIDTH = 640, HEIGHT = 360;
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const IEND = Buffer.from('0000000049454e44ae426082', 'hex');
const digest = bytes => 'sha256:' + createHash('sha256').update(bytes).digest('hex');

// The fixture renders only this trusted, in-memory HTML. No input URLs, fonts,
// network dependencies, user-provided code, or public browser endpoint.
const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<style>
*{box-sizing:border-box}body{margin:0;width:640px;height:360px;background:#10161b;color:#f2f5f0;font:15px system-ui;display:grid;place-items:center}
article{width:520px;border-top:2px solid #5ce0a8;padding:28px 6px 14px}small{color:#5ce0a8;letter-spacing:.18em;text-transform:uppercase}
h1{font-size:49px;line-height:1.04;margin:22px 0 18px;letter-spacing:-.045em}p{color:#a4b4bc;margin:0}
footer{margin-top:28px;padding-top:15px;border-top:1px solid #405059;color:#5ce0a8;font:13px monospace}
</style><article><small>Gregale / Job artifact</small><h1>One browser run.<br>One verified file.</h1>
<p>Playwright screenshot fixture · synthetic data</p><footer>PNG / 640 × 360</footer></article>`;

function crc32(bytes) {
  let state = 0xffffffff;
  for (const byte of bytes) {
    state ^= byte;
    for (let i = 0; i < 8; i++) state = (state >>> 1) ^ ((state & 1) ? 0xedb88320 : 0);
  }
  return (state ^ 0xffffffff) >>> 0;
}

export function padFixturePng(bytes) {
  if (bytes.length < 45 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE) ||
      bytes.toString('ascii', 12, 16) !== 'IHDR' || bytes.readUInt32BE(16) !== WIDTH ||
      bytes.readUInt32BE(20) !== HEIGHT || !bytes.subarray(-12).equals(IEND)) {
    throw new Error('Unexpected PNG signature, dimensions or end marker.');
  }
  const payload = PNG_BYTES - bytes.length - 12;
  if (payload < 0) throw new Error('Screenshot exceeds the fixed-size synthetic fixture.');
  // A private ancillary PNG chunk fixes the byte length for a size-bound PUT.
  // It does not change image pixels. Real workloads normally sign actual sizes.
  const chunk = Buffer.alloc(12 + payload);
  chunk.writeUInt32BE(payload, 0);
  chunk.write('paDd', 4, 'ascii');
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return Buffer.concat([bytes.subarray(0, -12), chunk, IEND]);
}

export async function render() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PLAY_JOB_CHROMIUM ? { executablePath: process.env.PLAY_JOB_CHROMIUM } : {}),
  });
  try {
    const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    await context.route('**/*', route => route.abort());
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load', timeout: 10000 });
    return padFixturePng(await page.screenshot({ type: 'png', animations: 'disabled', timeout: 10000 }));
  } finally {
    await browser.close();
  }
}

export async function saveArtifact(bytes, env = process.env, request = fetch) {
  if (bytes.length !== PNG_BYTES) throw new Error('Unexpected PNG size.');
  const digestHex = digest(bytes);
  const name = 'screenshot.png';
  const { OUTPUT_PUT_URL, OUTPUT_PUT_HOST, OUTPUT_PUT_HEADERS, OUTPUT_OBJECT_URI, GREGALE_OUTPUT_MANIFEST_PATH } = env;
  if (OUTPUT_PUT_URL) {
    if (!OUTPUT_PUT_HOST || !OUTPUT_OBJECT_URI || !GREGALE_OUTPUT_MANIFEST_PATH) throw new Error('Incomplete managed artifact configuration.');
    if (!/^obj:\/\/[a-f0-9-]+\/[a-f0-9-]+\/screenshot\.png$/.test(OUTPUT_OBJECT_URI)) throw new Error('Invalid managed fixture artifact URI.');
    let target;
    try { target = new URL(OUTPUT_PUT_URL); } catch { throw new Error('Invalid upload URL.'); }
    if (target.protocol !== 'https:' || target.host !== OUTPUT_PUT_HOST ||
        target.username || target.password || target.hash) throw new Error('Invalid upload target.');
    const headers = new Headers(JSON.parse(OUTPUT_PUT_HEADERS || '{}'));
    if (headers.has('authorization') || headers.has('cookie')) throw new Error('Do not send credentials in headers.');
    let response;
    try { response = await request(target, { method: 'PUT', headers, body: bytes, redirect: 'error', signal: AbortSignal.timeout(20000) }); }
    catch { throw new Error('Signed upload request failed.'); }
    if (!response.ok) throw new Error(`Signed upload returned HTTP ${response.status}.`);
    await writeFile(GREGALE_OUTPUT_MANIFEST_PATH, JSON.stringify({
      version: 1, artifacts: [{ name, uri: OUTPUT_OBJECT_URI, size_bytes: bytes.length, sha256: digestHex }],
    }));
  } else {
    const path = resolve(env.OUTPUT_FILE || 'screenshot.png');
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }
  return { artifact: name, width: WIDTH, height: HEIGHT, size_bytes: bytes.length, sha256: digestHex };
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { console.log(JSON.stringify(await saveArtifact(await render()))); }
  catch (err) { console.error(err.message); process.exitCode = 1; }
}
