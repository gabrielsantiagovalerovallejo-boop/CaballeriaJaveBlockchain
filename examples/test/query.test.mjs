import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT } from '../lib/proof-of-spend.mjs';
import { filterProofOfSpendEvents, serializeEvents } from '../lib/query.mjs';

const queryScript = resolve(REPO_ROOT, 'examples/query-events.mjs');
const sampleFixture = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');

describe('filterProofOfSpendEvents', () => {
  const sample = JSON.parse(readFileSync(sampleFixture, 'utf8')).events;

  it('filters by event type, currency, source, signer and BigInt amount bounds', () => {
    const spending = filterProofOfSpendEvents(sample, {
      types: ['expense_recorded', 'payment_executed'],
    });
    assert.equal(spending.length, 2);

    const usdcOnly = filterProofOfSpendEvents(sample, {
      currency: 'USDC',
      minAmount: 4_000_000_000n,
    });
    assert.equal(usdcOnly.length, 1);
    assert.equal(usdcOnly[0].type, 'budget_set');

    const bySigner = filterProofOfSpendEvents(sample, {
      signer: 'GBHMELMAOGSIFEWVU7LMBZXEYWSRVHW63GHWD526IIRHTLKIYCEVSQER',
    });
    assert.equal(bySigner.length, 4);

    assert.equal(serializeEvents(spending, 'jsonl').trim().split('\n').length, 2);
  });

  it('rejects malformed, unsafe, and inverted query bounds', () => {
    for (const criteria of [
      { minLedger: 'not-a-ledger' },
      { maxLedger: Number.MAX_SAFE_INTEGER + 1 },
      { minLedger: 200, maxLedger: 100 },
      { minAmount: 'not-an-amount' },
      { minAmount: 20n, maxAmount: 10n },
    ]) {
      assert.throws(
        () => filterProofOfSpendEvents(sample, criteria),
        /minLedger|maxLedger|minAmount|maxAmount/,
      );
    }
  });

  it('accepts exact integer-string ledger bounds and preserves BigInt amount precision', () => {
    const events = [
      { type: 'expense_recorded', ledger: 100, amount: '9007199254740993' },
      { type: 'expense_recorded', ledger: 101, amount: '9007199254740994' },
    ];
    const result = filterProofOfSpendEvents(events, {
      minLedger: '100',
      maxLedger: 101,
      minAmount: '9007199254740994',
    });
    assert.deepEqual(result.map((event) => event.ledger), [101]);
  });

  it('does not treat payment recipients or membership subjects as signers', () => {
    const events = [
      { type: 'payment_executed', to: 'GRECIPIENT', proposer: 'GPROPOSER', approver: 'GAPPROVER' },
      { type: 'member_added', member: 'GMEMBER', role: 'Operator' },
      { type: 'project_funded', from: 'GFUNDER' },
    ];

    assert.deepEqual(
      filterProofOfSpendEvents(events, { signer: 'GRECIPIENT' }),
      [],
    );
    assert.deepEqual(
      filterProofOfSpendEvents(events, { signer: 'GMEMBER' }),
      [],
    );
    assert.deepEqual(
      filterProofOfSpendEvents(events, { signer: 'GFUNDER' }),
      [events[2]],
    );
  });

  it('filters by ledger range cleanly', () => {
    const events = [
      { type: 'budget_set', ledger: 100, budget: '10' },
      { type: 'expense_recorded', ledger: 150, amount: '5' },
      { type: 'expense_recorded', ledger: 250, amount: '5' },
    ];
    const window = filterProofOfSpendEvents(events, { minLedger: 120, maxLedger: 200 });
    assert.equal(window.length, 1);
    assert.equal(window[0].ledger, 150);
  });
});

describe('query-events CLI', () => {
  it('rejects missing values for every value-taking flag', () => {
    for (const flag of [
      '--type', '--project', '--source', '--line', '--currency',
      '--chart', '--signer', '--min-ledger', '--max-ledger',
      '--min-amount', '--max-amount', '--format',
    ]) {
      const result = spawnSync(process.execPath, [queryScript, sampleFixture, flag], {
        encoding: 'utf8',
      });
      assert.equal(result.status, 1, flag);
      assert.match(result.stderr, /requires a value|must be a non-negative integer/, flag);
    }
  });

  it('rejects an empty event type filter instead of returning every event', () => {
    const result = spawnSync(process.execPath, [queryScript, sampleFixture, '--type', ''], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--type requires a value/);
  });

  it('reports inverted bounds as concise input errors', () => {
    for (const flags of [
      ['--min-ledger', '200', '--max-ledger', '100'],
      ['--min-amount', '200', '--max-amount', '100'],
    ]) {
      const result = spawnSync(process.execPath, [queryScript, sampleFixture, ...flags], {
        encoding: 'utf8',
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /^Invalid query: min(?:Ledger|Amount) must not exceed max/m);
      assert.equal(result.stderr.includes('at file:'), false);
    }
  });

  it('supports JSON and JSONL output and rejects malformed numeric flags', () => {
    const res = spawnSync(
      process.execPath,
      [queryScript, sampleFixture, '--type', 'expense_recorded,payment_executed', '--format', 'jsonl'],
      { encoding: 'utf8' },
    );
    assert.equal(res.status, 0);
    const lines = res.stdout.trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(lines.length, 2);

    const bad = spawnSync(process.execPath, [queryScript, sampleFixture, '--min-amount', 'abc'], {
      encoding: 'utf8',
    });
    assert.equal(bad.status, 1);

    const unsafeLedger = spawnSync(
      process.execPath,
      [queryScript, sampleFixture, '--min-ledger', '9007199254740992'],
      { encoding: 'utf8' },
    );
    assert.equal(unsafeLedger.status, 1);
    assert.match(unsafeLedger.stderr, /--min-ledger must be a non-negative integer/);
  });
});
