import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadEventsFile } from '../lib/event-io.mjs';
import { verifyProofOfSpendInvariants } from '../lib/invariants.mjs';
import { buildTrialBalance } from '../lib/ledger.mjs';
import { hashIdentifier, isSha256Hex, redactProofOfSpendEvents } from '../lib/redact.mjs';
import { buildProofOfSpendReport } from '../lib/report.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'redact-events.mjs');
const SAMPLE_PATH = path.resolve(__dirname, '..', 'fixtures', 'sample-events.json');

test('redactProofOfSpendEvents hashes readable identifiers without mutating input', () => {
  const original = loadEventsFile(SAMPLE_PATH);
  const snapshot = structuredClone(original);

  const { events, mapping, redactedCount } = redactProofOfSpendEvents(original);
  assert.deepEqual(original, snapshot);
  assert.ok(redactedCount > 0);

  for (const evt of events) {
    if (evt.project) assert.equal(isSha256Hex(evt.project), true);
    if (evt.line) assert.equal(isSha256Hex(evt.line), true);
    if (evt.source) assert.equal(isSha256Hex(evt.source), true);
  }

  assert.equal(mapping.projects['soacha-community-kitchen'], events[0].project);
  assert.equal(mapping.lines['food-supplies'], events[0].line);
  assert.equal(mapping.sources['agency-cooperation-a'], events[0].source);
  assert.equal(mapping.sources['corporate-donor-b'], events[1].source);
});

test('redactProofOfSpendEvents is idempotent on already-hashed 64-char hex values', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const first = redactProofOfSpendEvents(sample);
  const upperEvent = {
    ...first.events[0],
    project: first.events[0].project.toUpperCase(),
  };

  const second = redactProofOfSpendEvents([upperEvent, ...first.events.slice(1)]);
  assert.equal(second.redactedCount, 0);
  assert.deepEqual(second.events, first.events);
  assert.deepEqual(second.mapping, { projects: {}, lines: {}, sources: {} });
});

test('salted hashing produces distinct digests from unsalted hashing', () => {
  const plain = hashIdentifier('soacha-community-kitchen');
  const salted = hashIdentifier('soacha-community-kitchen', 'org-2026:');
  assert.equal(isSha256Hex(plain), true);
  assert.equal(isSha256Hex(salted), true);
  assert.notEqual(plain, salted);
});

test('redacted sample-events.json preserves all invariants, report totals, and trial balance', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const { events: redacted } = redactProofOfSpendEvents(sample, { salt: 'audit-2026:' });

  const inv = verifyProofOfSpendInvariants(redacted);
  assert.equal(inv.ok, true);
  assert.deepEqual(inv.violations, []);

  const rawReport = buildProofOfSpendReport(sample);
  const redReport = buildProofOfSpendReport(redacted);
  assert.deepEqual(redReport.discrepancies, []);
  assert.deepEqual(redReport.duplicateReceipts, []);
  assert.equal(redReport.lines.length, rawReport.lines.length);
  assert.equal(redReport.sources.length, rawReport.sources.length);

  const rawTb = buildTrialBalance(sample);
  const redTb = buildTrialBalance(redacted);
  assert.equal(redTb.balanced, true);
  assert.deepEqual(redTb.totals, rawTb.totals);
});

test('redact-events.mjs CLI supports --salt, --mapping-out, --format jsonl, and error exits', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-redact-'));
  try {
    const outPath = path.join(dir, 'redacted.jsonl');
    const mapPath = path.join(dir, 'mapping.json');

    execFileSync(
      process.execPath,
      [CLI, SAMPLE_PATH, '--salt', 'secret-domain:', '--mapping-out', mapPath, '--format', 'jsonl', '--out', outPath],
      { encoding: 'utf8' },
    );

    const lines = readFileSync(outPath, 'utf8').trim().split('\n');
    assert.equal(lines.length, 5);
    const parsedEvents = loadEventsFile(outPath);
    assert.equal(verifyProofOfSpendInvariants(parsedEvents).ok, true);

    const mappingDoc = JSON.parse(readFileSync(mapPath, 'utf8'));
    assert.equal(mappingDoc.saltUsed, true);
    assert.equal(
      mappingDoc.mapping.projects['soacha-community-kitchen'],
      parsedEvents[0].project,
    );

    assert.throws(
      () => execFileSync(process.execPath, [CLI, SAMPLE_PATH, '--format', 'xml'], { stdio: 'pipe' }),
      (err) => err.status === 2,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
