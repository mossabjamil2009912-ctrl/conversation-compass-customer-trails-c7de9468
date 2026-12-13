// Private backup: never move these files to public/ or a public asset CDN.
// Usage: bun scripts/export-storage.mjs /tmp/actes-storage-export
import fs from 'node:fs';
import path from 'node:path';
import { supabaseAdmin } from '../src/lib/db.server.ts';
import { localFile, sha256, verifyFiles } from './storage-backup.mjs';

const root = process.argv[2];
if (!root || !path.isAbsolute(root)) throw new Error('Supply an absolute staging directory');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });
const { data: buckets, error } = await supabaseAdmin.storage.listBuckets();
if (error) throw new Error('Could not list storage buckets');
const manifest = [];
async function scan(bucket, prefix = '') {
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabaseAdmin.storage.from(bucket).list(prefix, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw new Error(`Could not list bucket ${bucket}`);
    for (const entry of data ?? []) {
      const objectPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (!entry.id) { await scan(bucket, objectPath); continue; }
      const { data: blob, error: downloadError } = await supabaseAdmin.storage.from(bucket).download(objectPath);
      if (downloadError || !blob) throw new Error(`Could not download ${bucket}/${objectPath}`);
      const bytes = Buffer.from(await blob.arrayBuffer());
      const dest = localFile(root, bucket, objectPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
      fs.writeFileSync(dest, bytes, { mode: 0o600 });
      manifest.push({ bucket, path: objectPath, size: bytes.length, type: blob.type || entry.metadata?.mimetype || 'application/octet-stream', sha256: sha256(bytes) });
    }
    if ((data?.length ?? 0) < 100) break;
  }
}
for (const bucket of buckets ?? []) await scan(bucket.name);
verifyFiles(root, manifest);
fs.writeFileSync(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'buckets.json'), JSON.stringify((buckets ?? []).map(b => ({ name: b.name, public: b.public, file_size_limit: b.file_size_limit, allowed_mime_types: b.allowed_mime_types })), null, 2) + '\n');
console.log(`Verified ${manifest.length} files (${manifest.reduce((n, m) => n + m.size, 0)} bytes); ${buckets?.length ?? 0} buckets.`);