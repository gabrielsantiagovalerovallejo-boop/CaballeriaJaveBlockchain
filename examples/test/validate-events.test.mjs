import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { generateSyntheticDataset } from '../lib/benchmark.mjs';
import { loadEventsFile } from '../lib/event-io.mjs';
import { isValidStellarStrKey, validateEventStream } from '../lib/validate-events.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'validate-events.mjs');
const SAMPLE_PATH = path.resolve(__dirname, '..', 'fixtures', 'sample-events.json');
const TESTNET_MANIFEST = path.resolve(__dirname, '..', '..', 'deployments', 'testnet.json');

const ADMIN_A = 'GBGS46GSNUBTNWKZ5L6FDEBTJ4DSGMHA6J5PSS6N5ZDJ2OJTBKMFJ4MH';
const ADMIN_B = 'GBHMELMAOGSIFEWVU7LMBZXEYWSRVHW63GHWD526IIRHTLKIYCEVSQER';

test('isValidStellarStrKey validates G and C StrKey checksums and rejects corrupted addresses', () => {
  const manifest = JSON.parse(readFileSync(TESTNET_MANIFEST, 'utf8'));
  const contractId = manifest.contracts['budget-treasury'].contract_id;

  assert.equal(isValidStellarStrKey(ADMIN_A), true);
  assert.equal(isValidStellarStrKey(ADMIN_A, 'G'), true);
  assert.equal(isValidStellarStrKey(ADMIN_A, 'C'), false);
  assert.equal(isValidStellarStrKey(contractId), true);
  assert.equal(isValidStellarStrKey(contractId, 'C'), true);

  // Flip last character to corrupt CRC-16 checksum
  const corrupted = `${ADMIN_A.slice(0, -1)}A`;
  assert.equal(isValidStellarStrKey(corrupted), false);
  assert.equal(isValidStellarStrKey('not-an-address'), false);
  assert.equal(isValidStellarStrKey('S' + ADMIN_A.slice(1)), false);
});

test('validateEventStream passes sample fixture, synthetic datasets, and governance events', () => {
  const sampleResult = validateEventStream(loadEventsFile(SAMPLE_PATH));
  assert.equal(sampleResult.ok, true);
  assert.equal(sampleResult.checkedEvents, 5);
  assert.deepEqual(sampleResult.errors, []);

  const synthetic = generateSyntheticDataset({
    projects: 2,
    linesPerProject: 2,
    expensesPerLine: 3,
    paymentsPerLine: 2,
  });
  const synthResult = validateEventStream(synthetic);
  assert.equal(synthResult.ok, true);
  assert.deepEqual(synthResult.errors, []);

  const govEvents = [
    { type: 'member_added', member: ADMIN_A, role: 'Admin' },
    { type: 'proposal_created', id: 1, proposer: ADMIN_A, kind: 'upgrade' },
    { type: 'proposal_executed', id: 1, kind: 'upgrade', proposer: ADMIN_A, approver: ADMIN_B },
    {
      type: 'contract_upgraded',
      proposal_id: 1,
      wasm_hash: 'a'.repeat(64),
      proposer: ADMIN_A,
      approver: ADMIN_B,
    },
    { type: 'proposal_rejected', id: 2, rejected_by: ADMIN_B },
    { type: 'member_removed', member: ADMIN_B },
  ];
  const govResult = validateEventStream(govEvents);
  assert.equal(govResult.ok, true);
  assert.deepEqual(govResult.errors, []);
});

test('validateEventStream reports field-level schema, hash, chart, role, and StrKey errors', () => {
  const broken = [
    {
      type: 'expense_recorded',
      project: 'proj',
      line: 'line',
      source: 'src',
      amount: '0',
      chart: 'UNKNOWN_CHART',
      account: '5135',
      receipt_hash: '0'.repeat(64),
      proposer: 'BAD_ADDRESS',
      approver: ADMIN_B,
    },
    { type: 'member_added', member: ADMIN_A, role: 'SuperUser' },
    { type: 'proposal_created', id: 0, proposer: ADMIN_A, kind: 'mystery' },
    { type: 'unsupported_event' },
  ];

  const strict = validateEventStream(broken, { strictAddresses: true });
  assert.equal(strict.ok, false);
  const codes = new Set(strict.errors.map((e) => e.code));
  assert.ok(codes.has('invalid_positive_amount'));
  assert.ok(codes.has('invalid_chart'));
  assert.ok(codes.has('invalid_sha256'));
  assert.ok(codes.has('invalid_strkey'));
  assert.ok(codes.has('invalid_role'));
  assert.ok(codes.has('invalid_positive_int'));
  assert.ok(codes.has('invalid_proposal_kind'));
  assert.ok(codes.has('unknown_event_type'));

  const relaxed = validateEventStream(
    [{ type: 'member_removed', member: 'alice-label' }],
    { strictAddresses: false },
  );
  assert.equal(relaxed.ok, true);
});

test('validate-events.mjs CLI returns exit 0 on valid fixture, 1 on invalid stream, and 2 on bad flags', () => {
  const out = execFileSync(process.execPath, [CLI, SAMPLE_PATH, '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(out);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.checkedEvents, 5);

  const dir = mkdtempSync(path.join(tmpdir(), 'pos-validate-'));
  try {
    const badFile = path.join(dir, 'bad.jsonl');
    writeFileSync(badFile, `${JSON.stringify({ type: 'member_added', member: 'INVALID', role: 'Admin' })}\n`, 'utf8');
    assert.throws(
      () => execFileSync(process.execPath, [CLI, badFile], { stdio: 'pipe' }),
      (err) => err.status === 1,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  assert.throws(
    () => execFileSync(process.execPath, [CLI, '--unknown-flag'], { stdio: 'pipe' }),
    (err) => err.status === 2,
  );
});
