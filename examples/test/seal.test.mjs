import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT } from '../lib/proof-of-spend.mjs';
import { BUNDLE_MANIFEST_SCHEMA, createBundleManifest, verifyBundleManifest } from '../lib/seal.mjs';

const sealScript = resolve(REPO_ROOT, 'examples/seal-bundle.mjs');

describe('audit bundle sealer', () => {
  it('refuses to seal source files outside the bundle directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-create-path-'));
    const outsidePath = join(dir, '..', 'outside-seal-source-' + process.pid + '.txt');
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      writeFileSync(outsidePath, 'outside');
      assert.throws(
        () => createBundleManifest({ baseDir: dir, eventsPath: outsidePath, receiptsDir }),
        /safe relative path/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(outsidePath, { force: true });
    }
  });

  it('rejects manifest paths that escape the bundle directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-path-'));
    const parent = join(dir, '..');
    const outsidePath = join(parent, 'outside-seal-test-' + process.pid + '.txt');
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      const eventsPath = join(dir, 'events.jsonl');
      const manifestPath = join(dir, 'bundle-manifest.json');
      writeFileSync(eventsPath, '{"type":"budget_set"}\\n');
      writeFileSync(join(receiptsDir, 'invoice.txt'), 'invoice');
      writeFileSync(outsidePath, 'outside');
      const manifest = createBundleManifest({ baseDir: dir, eventsPath, receiptsDir });
      manifest.events.path = '../' + outsidePath.split(/[\\\\/]/).pop();
      writeFileSync(manifestPath, JSON.stringify(manifest));

      const result = verifyBundleManifest(manifestPath);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some((error) => error.includes('safe relative path')));
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(outsidePath, { force: true });
    }
  });

  it('reports missing sealed files without throwing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-missing-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      const eventsPath = join(dir, 'events.jsonl');
      const manifestPath = join(dir, 'bundle-manifest.json');
      writeFileSync(eventsPath, '{"type":"budget_set"}\\n');
      const manifest = createBundleManifest({ baseDir: dir, eventsPath, receiptsDir });
      writeFileSync(manifestPath, JSON.stringify(manifest));
      rmSync(eventsPath);

      const result = verifyBundleManifest(manifestPath);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some((error) => error.includes('ENOENT')));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects symbolic links in receipt directories while sealing', (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-symlink-'));
    const outsidePath = join(dir, '..', 'outside-seal-link-' + process.pid + '.txt');
    const outsideDir = join(dir, '..', 'outside-seal-dir-' + process.pid);
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      const eventsPath = join(dir, 'events.jsonl');
      writeFileSync(eventsPath, '{"type":"budget_set"}\n');
      writeFileSync(outsidePath, 'outside');
      try {
        symlinkSync(outsidePath, join(receiptsDir, 'linked.txt'));
      } catch (err) {
        if (err && err.code === 'EPERM' && process.platform === 'win32') {
          try {
            mkdirSync(outsideDir, { recursive: true });
            symlinkSync(outsideDir, join(receiptsDir, 'linked-dir'), 'junction');
          } catch (junctionErr) {
            if (junctionErr && junctionErr.code === 'EPERM') {
              t.skip('Symlink creation is not permitted in this Windows environment');
              return;
            }
            throw junctionErr;
          }
        } else {
          throw err;
        }
      }
      assert.throws(
        () => createBundleManifest({ baseDir: dir, eventsPath, receiptsDir }),
        /Symbolic links are not allowed/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(outsidePath, { force: true });
      rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it('returns a controlled failure for malformed manifest structures', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-malformed-'));
    try {
      const manifestPath = join(dir, 'bundle-manifest.json');
      for (const value of [null, [], { schema: BUNDLE_MANIFEST_SCHEMA, events: {}, receipts: {} }]) {
        writeFileSync(manifestPath, JSON.stringify(value));
        const result = verifyBundleManifest(manifestPath);
        assert.equal(result.ok, false);
        assert.ok(result.errors.length > 0);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('seals an audit bundle deterministically and detects file tampering or extra files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-seal-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      const eventsPath = join(dir, 'events.jsonl');
      const manifestPath = join(dir, 'bundle-manifest.json');

      writeFileSync(eventsPath, '{"type":"budget_set"}\n');
      writeFileSync(join(receiptsDir, 'invoice-a.txt'), 'invoice-a-bytes');
      writeFileSync(join(receiptsDir, 'invoice-b.txt'), 'invoice-b-bytes');

      const m1 = createBundleManifest({ baseDir: dir, eventsPath, receiptsDir });
      const m2 = createBundleManifest({ baseDir: dir, eventsPath, receiptsDir });
      assert.equal(m1.schema, BUNDLE_MANIFEST_SCHEMA);
      assert.equal(m1.bundleHash, m2.bundleHash);
      assert.equal(m1.receipts.length, 2);

      // Seal via CLI and verify exit 0
      const sealRes = spawnSync(
        process.execPath,
        [sealScript, 'seal', eventsPath, '--receipts-dir', receiptsDir, '--out', manifestPath],
        { encoding: 'utf8' },
      );
      assert.equal(sealRes.status, 0, sealRes.stderr);

      const okRes = spawnSync(process.execPath, [sealScript, 'verify', manifestPath], {
        encoding: 'utf8',
      });
      assert.equal(okRes.status, 0);
      assert.equal(JSON.parse(okRes.stdout).ok, true);

      // Tamper with a receipt and add an unsealed file -> verify returns exit 2
      writeFileSync(join(receiptsDir, 'invoice-a.txt'), 'tampered');
      writeFileSync(join(receiptsDir, 'extra.txt'), 'unsealed');

      const bad = verifyBundleManifest(manifestPath);
      assert.equal(bad.ok, false);
      assert.ok(bad.errors.some((e) => e.includes('Modified receipt file')));
      assert.ok(bad.errors.some((e) => e.includes('Unexpected unsealed file')));

      const badCli = spawnSync(process.execPath, [sealScript, 'verify', manifestPath], {
        encoding: 'utf8',
      });
      assert.equal(badCli.status, 2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
