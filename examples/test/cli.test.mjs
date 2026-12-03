import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT, hashBytes } from '../lib/proof-of-spend.mjs';

const verifyScript = resolve(REPO_ROOT, 'examples/verify-receipt.mjs');
const reportScript = resolve(REPO_ROOT, 'examples/build-report.mjs');
const govScript = resolve(REPO_ROOT, 'examples/audit-governance.mjs');
const indexScript = resolve(REPO_ROOT, 'examples/index-events.mjs');
const networkScript = resolve(REPO_ROOT, 'examples/check-network.mjs');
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

describe('audit-governance, index-events and check-network CLIs', () => {
  it('audits JSONL governance events with exit 0 when clean and exit 2 on quorum loss', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-gov-'));
    try {
      const okPath = join(dir, 'ok.jsonl');
      writeFileSync(
        okPath,
        '{"type":"proposal_created","id":1,"proposer":"GA1","kind":"add_mbr"}\n' +
          '{"type":"member_added","member":"GOP1","role":"Operator"}\n' +
          '{"type":"proposal_executed","id":1,"kind":"add_mbr","proposer":"GA1","approver":"GA2"}\n',
      );
      const okRes = spawnSync(
        process.execPath,
        [govScript, okPath, '--admin', 'GA1', '--admin', 'GA2'],
        { encoding: 'utf8' },
      );
      assert.equal(okRes.status, 0);
      assert.equal(JSON.parse(okRes.stdout).ok, true);

      const badPath = join(dir, 'bad.jsonl');
      writeFileSync(badPath, '{"type":"member_removed","member":"GA2"}\n');
      const badRes = spawnSync(
        process.execPath,
        [govScript, badPath, '--admin', 'GA1', '--admin', 'GA2'],
        { encoding: 'utf8' },
      );
      assert.equal(badRes.status, 2);
      assert.equal(JSON.parse(badRes.stdout).ok, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('validates index-events.mjs and check-network.mjs argument handling without network calls', () => {
    const idxMissing = spawnSync(process.execPath, [indexScript, '--limit', '10'], {
      encoding: 'utf8',
    });
    assert.equal(idxMissing.status, 1);
    assert.match(idxMissing.stderr, /--out .* is required/);

    const idxBadLedger = spawnSync(
      process.execPath,
      [indexScript, '--out', 'events.jsonl', '--start-ledger', '0'],
      { encoding: 'utf8' },
    );
    assert.equal(idxBadLedger.status, 1);
    assert.match(idxBadLedger.stderr, /--start-ledger must be a positive safe integer/);

    const netHelp = spawnSync(process.execPath, [networkScript, '--help'], { encoding: 'utf8' });
    assert.equal(netHelp.status, 0);

    const netBad = spawnSync(process.execPath, [networkScript, '--network', 'futurenet'], {
      encoding: 'utf8',
    });
    assert.equal(netBad.status, 1);
    assert.match(netBad.stderr, /Unsupported network/);
  });
});
