import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT } from '../lib/proof-of-spend.mjs';
import { verifyAuditBundle } from '../lib/bundle.mjs';

const bundleScript = resolve(REPO_ROOT, 'examples/verify-bundle.mjs');
const sampleFixture = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');
const requireFixture = () => readFileSync(sampleFixture, 'utf8');

describe('verify-bundle CLI', () => {
  it('exits 0 when every receipt file matches and invariants hold', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(join(receiptsDir, 'nested'), { recursive: true });
      // SHA-256("abc") and SHA-256("hello") match sample-events.json
      writeFileSync(join(receiptsDir, 'invoice-1.txt'), 'abc');
      writeFileSync(join(receiptsDir, 'nested', 'invoice-2.txt'), 'hello');

      const res = spawnSync(
        process.execPath,
        [bundleScript, sampleFixture, '--receipts-dir', receiptsDir],
        { encoding: 'utf8' },
      );
      assert.equal(res.status, 0, res.stderr);
      const out = JSON.parse(res.stdout);
      assert.equal(out.ok, true);
      assert.equal(out.matchedReceipts.length, 2);
      assert.equal(out.missingReceipts.length, 0);
      assert.equal(out.invariants.ok, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('selects duplicate-content receipt paths deterministically', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-order-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      writeFileSync(join(receiptsDir, 'z-copy.txt'), 'abc');
      writeFileSync(join(receiptsDir, 'a-original.txt'), 'abc');
      const result = verifyAuditBundle({
        events: JSON.parse(requireFixture()).events,
        receiptsDir,
      });
      assert.equal(result.matchedReceipts[0].file, 'a-original.txt');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects symbolic links in the receipt directory', (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-symlink-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      const outside = join(dir, 'outside-receipt.txt');
      writeFileSync(outside, 'abc');
      try {
        symlinkSync(outside, join(receiptsDir, 'linked-receipt.txt'));
      } catch (err) {
        if (err?.code === 'EPERM' && process.platform === 'win32') {
          t.skip('Symlink creation is not permitted in this Windows environment');
          return;
        }
        throw err;
      }
      assert.throws(
        () => verifyAuditBundle({
          events: JSON.parse(requireFixture()).events,
          receiptsDir,
        }),
        /Symbolic links are not allowed in a receipt bundle/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exits 2 when a supporting document is missing or tampered', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir, { recursive: true });
      writeFileSync(join(receiptsDir, 'invoice-1.txt'), 'abc');
      writeFileSync(join(receiptsDir, 'invoice-2.txt'), 'tampered-content');

      const res = spawnSync(
        process.execPath,
        [bundleScript, sampleFixture, '--receipts-dir', receiptsDir],
        { encoding: 'utf8' },
      );
      assert.equal(res.status, 2);
      const out = JSON.parse(res.stdout);
      assert.equal(out.ok, false);
      assert.equal(out.matchedReceipts.length, 1);
      assert.equal(out.missingReceipts.length, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports duplicate receipt details instead of returning an unexplained failure', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-'));
    try {
      const receiptsDir = join(dir, 'receipts');
      const eventsPath = join(dir, 'events.json');
      mkdirSync(receiptsDir);
      writeFileSync(join(receiptsDir, 'invoice-1.txt'), 'abc');
      writeFileSync(join(receiptsDir, 'invoice-2.txt'), 'hello');

      const fixture = JSON.parse(requireFixture());
      const events = fixture.events ?? fixture;
      const original = events.find((event) => event.type === 'expense_recorded' || event.type === 'payment_executed');
      assert.ok(original, 'fixture must contain a spend event');
      events.push({ ...original, proposal_id: 999 });
      writeFileSync(eventsPath, JSON.stringify({ events }));

      const res = spawnSync(
        process.execPath,
        [bundleScript, eventsPath, '--receipts-dir', receiptsDir],
        { encoding: 'utf8' },
      );
      assert.equal(res.status, 2);
      const out = JSON.parse(res.stdout);
      assert.equal(out.ok, false);
      assert.equal(out.duplicateReceipts.length, 1);
      assert.equal(out.duplicateReceipts[0].duplicate_proposal_id, 999);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exits 1 with a concise error when the events contain a non-object entry', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-bundle-'));
    try {
      const eventsPath = join(dir, 'events.json');
      const receiptsDir = join(dir, 'receipts');
      mkdirSync(receiptsDir);
      writeFileSync(eventsPath, JSON.stringify({ events: [null] }));
      const res = spawnSync(process.execPath, [bundleScript, eventsPath, '--receipts-dir', receiptsDir], { encoding: 'utf8' });
      assert.equal(res.status, 1);
      assert.match(res.stderr, /Failed to verify audit bundle: Invalid Proof of Spend event at index 0/);
      assert.doesNotMatch(res.stderr, /TypeError|at file:/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exits 1 cleanly when --receipts-dir is missing or does not exist', () => {
    const noFlag = spawnSync(process.execPath, [bundleScript, sampleFixture], {
      encoding: 'utf8',
    });
    assert.equal(noFlag.status, 1);

    const badDir = spawnSync(
      process.execPath,
      [bundleScript, sampleFixture, '--receipts-dir', 'nonexistent-receipts-dir'],
      { encoding: 'utf8' },
    );
    assert.equal(badDir.status, 1);
    assert.match(badDir.stderr, /Failed to load audit bundle:/);
  });
});
