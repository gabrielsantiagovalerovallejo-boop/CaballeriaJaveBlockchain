import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadEventsFile } from '../lib/event-io.mjs';
import { buildEvidenceMatrix, formatEvidenceMatrixMarkdown } from '../lib/evidence-matrix.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'evidence-matrix.mjs');
const SAMPLE_PATH = path.resolve(__dirname, '..', 'fixtures', 'sample-events.json');

test('buildEvidenceMatrix achieves 100% coverage when all supporting receipts match on disk', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-evidence-ok-'));
  try {
    mkdirSync(path.join(dir, 'nested'), { recursive: true });
    // SHA-256("abc") and SHA-256("hello") match sample-events.json receipt_hash values
    writeFileSync(path.join(dir, 'invoice-1.txt'), 'abc', 'utf8');
    writeFileSync(path.join(dir, 'nested', 'invoice-2.txt'), 'hello', 'utf8');

    const events = loadEventsFile(SAMPLE_PATH);
    const matrix = buildEvidenceMatrix(events, dir);

    assert.equal(matrix.complete, true);
    assert.equal(matrix.totalSpendEvents, 2);
    assert.equal(matrix.matchedCount, 2);
    assert.equal(matrix.missingCount, 0);
    assert.equal(matrix.orphanCount, 0);
    assert.equal(matrix.duplicateGroupCount, 0);
    assert.equal(matrix.coveragePct, '100.00%');
    assert.equal(matrix.matched[1].files[0].path, 'nested/invoice-2.txt');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('buildEvidenceMatrix flags missing receipts, orphan files, and duplicate-content files', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-evidence-gaps-'));
  try {
    writeFileSync(path.join(dir, 'invoice-1.txt'), 'abc', 'utf8');
    writeFileSync(path.join(dir, 'invoice-1-copy.txt'), 'abc', 'utf8');
    writeFileSync(path.join(dir, 'unrelated-note.txt'), 'not referenced on chain', 'utf8');

    const events = loadEventsFile(SAMPLE_PATH);
    const matrix = buildEvidenceMatrix(events, dir);

    assert.equal(matrix.complete, false);
    assert.equal(matrix.matchedCount, 1);
    assert.equal(matrix.missingCount, 1);
    assert.equal(matrix.orphanCount, 1);
    assert.equal(matrix.duplicateGroupCount, 1);
    assert.equal(matrix.coveragePct, '50.00%');
    assert.equal(matrix.orphanFiles[0].path, 'unrelated-note.txt');
    assert.deepEqual(matrix.duplicateFiles[0].paths, ['invoice-1-copy.txt', 'invoice-1.txt']);

    const md = formatEvidenceMatrixMarkdown(matrix);
    assert.match(md, /## Matched evidence/);
    assert.match(md, /## Missing evidence/);
    assert.match(md, /## Orphan files/);
    assert.match(md, /## Duplicate-content files/);

    matrix.matched[0].files[0].path = '<img src=x onerror=alert(1)>';
    matrix.matched[0].proposal_id = '<img src=x onerror=alert(1)>';
    const escapedMd = formatEvidenceMatrixMarkdown(matrix);
    assert.ok(escapedMd.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(escapedMd.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.equal(escapedMd.includes('<img src=x onerror=alert(1)>'), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('evidence-matrix.mjs CLI handles complete, orphan-only (--allow-orphans), missing, and usage exits', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-evidence-cli-'));
  try {
    writeFileSync(path.join(dir, 'a.txt'), 'abc', 'utf8');
    writeFileSync(path.join(dir, 'b.txt'), 'hello', 'utf8');

    const jsonOut = execFileSync(
      process.execPath,
      [CLI, SAMPLE_PATH, '--receipts-dir', dir, '--format', 'json'],
      { encoding: 'utf8' },
    );
    assert.equal(JSON.parse(jsonOut).complete, true);

    // Add an orphan file: fails without --allow-orphans, passes with --allow-orphans
    writeFileSync(path.join(dir, 'extra.txt'), 'orphan', 'utf8');
    assert.throws(
      () => execFileSync(process.execPath, [CLI, SAMPLE_PATH, '--receipts-dir', dir], { stdio: 'pipe' }),
      (err) => err.status === 1,
    );

    const mdOut = execFileSync(
      process.execPath,
      [CLI, SAMPLE_PATH, '--receipts-dir', dir, '--allow-orphans', '--format', 'markdown'],
      { encoding: 'utf8' },
    );
    assert.match(mdOut, /# Proof of Spend Evidence Coverage Matrix/);

    // Missing required --receipts-dir exits 2
    assert.throws(
      () => execFileSync(process.execPath, [CLI, SAMPLE_PATH], { stdio: 'pipe' }),
      (err) => err.status === 2,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
