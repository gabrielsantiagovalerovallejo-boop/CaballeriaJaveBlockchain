import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT, hashBytes } from '../lib/proof-of-spend.mjs';

const verifyScript = resolve(REPO_ROOT, 'examples/verify-receipt.mjs');
const reportScript = resolve(REPO_ROOT, 'examples/build-report.mjs');
const sampleFixture = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');

describe('verify-receipt CLI', () => {
  it('prints receipt_hash and Stellar CLI command when --expected is omitted', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-cli-'));
    try {
      const file = join(dir, 'doc.txt');
      writeFileSync(file, 'abc');
      const res = spawnSync(process.execPath, [verifyScript, file], { encoding: 'utf8' });
      assert.equal(res.status, 0);
      assert.match(
        res.stdout,
        /receipt_hash: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad/,
      );
      assert.match(res.stdout, /stellar contract invoke --id C[A-Z0-9]{55}/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns exit 0 on matching --expected hash and exit 2 on tampered file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-cli-'));
    try {
      const file = join(dir, 'invoice.txt');
      writeFileSync(file, 'original');
      const digest = hashBytes(Buffer.from('original', 'utf8'));

      const ok = spawnSync(process.execPath, [verifyScript, file, '--expected', digest], {
        encoding: 'utf8',
      });
      assert.equal(ok.status, 0);
      assert.match(ok.stdout, /Match:\s+YES/);

      writeFileSync(file, 'modified');
      const bad = spawnSync(process.execPath, [verifyScript, file, '--expected', digest], {
        encoding: 'utf8',
      });
      assert.equal(bad.status, 2);
      assert.match(bad.stdout, /Match:\s+NO/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns exit 1 cleanly for missing --expected value or missing file', () => {
    const missingVal = spawnSync(process.execPath, [verifyScript, sampleFixture, '--expected'], {
      encoding: 'utf8',
    });
    assert.equal(missingVal.status, 1);
    assert.match(missingVal.stderr, /Option --expected requires/);

    const missingFile = spawnSync(process.execPath, [verifyScript, 'does-not-exist.pdf'], {
      encoding: 'utf8',
    });
    assert.equal(missingFile.status, 1);
    assert.match(missingFile.stderr, /Verification failed:/);
  });
});

describe('build-report CLI', () => {
  it('supports json, markdown and csv output formats on the sample fixture', () => {
    const jsonRes = spawnSync(process.execPath, [reportScript, sampleFixture], { encoding: 'utf8' });
    assert.equal(jsonRes.status, 0);
    const parsed = JSON.parse(jsonRes.stdout);
    assert.equal(parsed.lines.length, 2);

    const mdRes = spawnSync(
      process.execPath,
      [reportScript, sampleFixture, '--format', 'markdown'],
      { encoding: 'utf8' },
    );
    assert.equal(mdRes.status, 0);
    assert.match(mdRes.stdout, /^# Proof of Spend Report/m);

    const csvRes = spawnSync(
      process.execPath,
      [reportScript, sampleFixture, '--format', 'csv'],
      { encoding: 'utf8' },
    );
    assert.equal(csvRes.status, 0);
    assert.match(csvRes.stdout, /^event,proposal_id,project,/);
  });

  it('returns exit 1 on unsupported format or missing file', () => {
    const badFmt = spawnSync(
      process.execPath,
      [reportScript, sampleFixture, '--format', 'xml'],
      { encoding: 'utf8' },
    );
    assert.equal(badFmt.status, 1);
    assert.match(badFmt.stderr, /Unsupported format/);

    const missing = spawnSync(process.execPath, [reportScript, 'missing-events.json'], {
      encoding: 'utf8',
    });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /Failed to read events/);
  });
});
