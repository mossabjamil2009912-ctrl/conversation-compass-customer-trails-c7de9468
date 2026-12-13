import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// @ts-expect-error Node maintenance scripts are plain JavaScript.
import { localFile, sha256, verifyFiles } from '../../scripts/storage-backup.mjs';

describe('private storage backup', () => {
  it('rejects paths that escape the private backup directory', () => {
    expect(() => localFile('/tmp/backup', 'catalogs', '../private.pdf')).toThrow();
    expect(() => localFile('/tmp/backup', '../catalogs', 'file.pdf')).toThrow();
  });
  it('checks complete file bytes before allowing restoration', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-test-'));
    try {
      fs.mkdirSync(path.join(root, 'catalogs'));
      const bytes = Buffer.from('private original');
      fs.writeFileSync(path.join(root, 'catalogs', 'file.pdf'), bytes);
      const manifest = [{ bucket: 'catalogs', path: 'file.pdf', size: bytes.length, sha256: sha256(bytes) }];
      expect(verifyFiles(root, manifest)).toHaveLength(1);
      fs.writeFileSync(path.join(root, 'catalogs', 'file.pdf'), 'private modified');
      expect(() => verifyFiles(root, manifest)).toThrow();
      fs.rmSync(path.join(root, 'catalogs', 'file.pdf'));
      expect(() => verifyFiles(root, manifest)).toThrow();
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });
});