import { sha256 } from '@noble/hashes/sha2.js';

const checksumChunkBytes = 4 * 1024 * 1024;

export function validSHA256(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/.test(value);
}

export async function sha256Blob(blob: Blob, signal?: AbortSignal) {
  const digest = sha256.create();
  for (let offset = 0; offset < blob.size; offset += checksumChunkBytes) {
    if (signal?.aborted) return;
    const chunk = await blob.slice(offset, offset + checksumChunkBytes).arrayBuffer();
    if (signal?.aborted) return;
    digest.update(new Uint8Array(chunk));
  }
  return btoa(String.fromCharCode(...digest.digest()));
}
