import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { padFixturePng, PNG_BYTES, WIDTH, HEIGHT, saveArtifact } from './render.mjs';

function syntheticPng() {
  const header = Buffer.alloc(33);
  Buffer.from('89504e470d0a1a0a0000000d49484452','hex').copy(header);
  header.writeUInt32BE(WIDTH,16);
  header.writeUInt32BE(HEIGHT,20);
  return Buffer.concat([header, Buffer.from('0000000049454e44ae426082','hex')]);
}

test('pad to an exact byte count without changing the image header or end marker', () => {
  const original = syntheticPng();
  const out = padFixturePng(original);
  assert.equal(out.length, PNG_BYTES);
  assert.deepEqual(out.subarray(0,-(PNG_BYTES-33)), original.subarray(0,33));
  assert.deepEqual(out.subarray(-12), original.subarray(-12));
  assert.equal(out.toString('ascii',37,41), 'paDd');
  assert.throws(() => padFixturePng(Buffer.from('not a PNG')), /Unexpected PNG/);
});
test('confirm the signed PUT before writing a private object manifest', async () => {
  const dir = await mkdtemp(join(tmpdir(),'playwright-proof-testing-'));
  try {
    const bytes=padFixturePng(syntheticPng());
    const sha256='sha256:'+createHash('sha256').update(bytes).digest('hex');
    const uri='obj://aaaa-bbbb/cccc-dddd/screenshot.png';
    const path=join(dir,'manifest.json');
    const env={
      OUTPUT_PUT_URL:'https://fixture.invalid/one-object?signature=placeholder',
      OUTPUT_PUT_HOST:'fixture.invalid',
      OUTPUT_PUT_HEADERS:'{"Content-Type":"image/png"}',
      OUTPUT_OBJECT_URI:uri,
      GREGALE_OUTPUT_MANIFEST_PATH:path,
    };
    await assert.rejects(saveArtifact(bytes,env,async()=>new Response(null,{status:403})), /HTTP 403/);
    await assert.rejects(readFile(path),{code:'ENOENT'});
    const output=await saveArtifact(bytes,env,async (url,options)=>{
      assert.equal(url.host,'fixture.invalid');
      assert.equal(options.method,'PUT');
      assert.equal(options.redirect,'error');
      assert.equal(options.headers.get('content-type'),'image/png');
      assert.equal(options.headers.has('authorization'),false);
      assert.deepEqual(options.body,bytes);
      return new Response(null,{status:200});
    });
    assert.equal(output.sha256,sha256);
    assert.deepEqual(JSON.parse(await readFile(path,'utf8')),{
      version:1,artifacts:[{name:'screenshot.png',uri,size_bytes:PNG_BYTES,sha256}],
    });
    await assert.rejects(saveArtifact(bytes,{...env,OUTPUT_PUT_HOST:'different.invalid'},()=>assert.fail('must not send')), /Invalid upload target/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
