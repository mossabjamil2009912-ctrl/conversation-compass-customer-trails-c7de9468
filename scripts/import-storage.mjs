// Restore cloud storage files from data/storage/<bucket>/<path> (see data/storage/manifest.json).
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-storage.mjs
import fs from 'fs';
const U = process.env.SUPABASE_URL, K = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!U || !K) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
const man = JSON.parse(fs.readFileSync('data/storage/manifest.json', 'utf8'));
let ok = 0;
for (const m of man) {
  const file = `data/storage/${m.bucket}/${m.path}`;
  if (!fs.existsSync(file)) { console.log('missing', file); continue; }
  const r = await fetch(`${U}/storage/v1/object/${m.bucket}/${encodeURI(m.path)}`, {
    method: 'POST',
    headers: { apikey: K, Authorization: `Bearer ${K}`, 'content-type': m.type || 'application/octet-stream', 'x-upsert': 'true' },
    body: fs.readFileSync(file),
  });
  if (r.ok) ok++; else console.log('fail', file, r.status, await r.text());
}
console.log(`restored ${ok}/${man.length}`);
