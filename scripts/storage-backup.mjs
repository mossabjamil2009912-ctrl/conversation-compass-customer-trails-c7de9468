import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function localFile(root, bucket, objectPath) {
  if (!bucket || bucket.includes('/') || bucket.includes('\\') || bucket === '..') throw new Error('Invalid bucket');
  if (!objectPath || objectPath.includes('\\') || objectPath.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Invalid object path');
  return path.join(root, bucket, objectPath);
}

export function verifyFiles(root, manifest) {
  if (!Array.isArray(manifest)) throw new Error('Invalid storage manifest');
  const seen = new Set();
  return manifest.map(item => {
    const file = localFile(root, item.bucket, item.path);
    if (seen.has(file)) throw new Error('Duplicate storage object');
    seen.add(file);
    const bytes = fs.readFileSync(file);
    if (item.size !== undefined && bytes.length !== item.size) throw new Error(`Size mismatch: ${item.bucket}/${item.path}`);
    if (item.sha256 && sha256(bytes) !== item.sha256) throw new Error(`Checksum mismatch: ${item.bucket}/${item.path}`);
    return { ...item, file };
  });
}