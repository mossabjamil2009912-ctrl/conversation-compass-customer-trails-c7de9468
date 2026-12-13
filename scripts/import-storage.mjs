// Restore cloud storage files from data/storage/<bucket>/<path> (see data/storage/manifest.json).
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-storage.mjs
import fs from 'fs';
import { verifyFiles } from './storage-backup.mjs';
const root = 'data/storage';
const man = JSON.parse(fs.readFileSync(`${root}/manifest.json`, 'utf8'));
const verified = verifyFiles(root, man);
if (process.argv.includes('--verify-only')) {
  console.log(`Verified ${verified.length}/${man.length} private storage files; no uploads performed.`);
  process.exit(0);
}
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!U || !K) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
let ok = 0;
for (const m of verified) {
  const headers = { apikey: K, 'content-type': m.type || 'application/octet-stream', 'x-upsert': 'true' };
  if (!K.startsWith('sb_')) headers.Authorization = `Bearer ${K}`;
  const r = await fetch(`${U}/storage/v1/object/${encodeURIComponent(m.bucket)}/${m.path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    headers,
    body: fs.readFileSync(m.file),
  });
  if (r.ok) ok++; else console.log('fail', m.file, r.status);
}
console.log(`restored ${ok}/${man.length}`);
if (ok !== man.length) process.exitCode = 1;
