import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { diffProofOfSpendSnapshots } from '../lib/diff.mjs';
import { REPO_ROOT } from '../lib/proof-of-spend.mjs';

const diffScript = resolve(REPO_ROOT, 'examples/diff-events.mjs');

const BASE_BUDGET = {
  type: 'budget_set',
  project: 'p1',
  line: 'food',
  source: 's1',
  chart: 'CO_PUC',
  account: '5135',
  currency: 'COP',
  budget: '1000000000',
};
const EXPENSE_1 = {
  type: 'expense_recorded',
  proposal_id: 2,
  project: 'p1',
  line: 'food',
  source: 's1',
  chart: 'CO_PUC',
  account: '513595',
  currency: 'COP',
  amount: '200000000',
  receipt_hash: 'aa'.repeat(32),
};
const EXPENSE_2 = {
  type: 'expense_recorded',
  proposal_id: 3,
  project: 'p1',
  line: 'food',
  source: 's1',
  chart: 'CO_PUC',
  account: '513595',
  currency: 'COP',
  amount: '300000000',
  receipt_hash: 'bb'.repeat(32),
};

describe('diffProofOfSpendSnapshots', () => {
  it('computes exact BigInt deltas for new expenses and added lines', () => {
    const res = diffProofOfSpendSnapshots([BASE_BUDGET, EXPENSE_1], [
      BASE_BUDGET,
      EXPENSE_1,
      EXPENSE_2,
      { ...BASE_BUDGET, line: 'transport', budget: '500000000' },
    ]);

    assert.equal(res.ok, true);
    assert.equal(res.addedLines.length, 1);
    assert.equal(res.addedLines[0].line, 'transport');
    assert.equal(res.changedLines.length, 1);
    assert.equal(res.changedLines[0].paidDeltaFormatted, '30.0000000');
    assert.equal(res.changedLines[0].remainingDeltaFormatted, '-30.0000000');
    assert.deepEqual(res.newReceipts, ['bb'.repeat(32)]);
    assert.deepEqual(res.anomalies, []);
  });

  it('flags retroactive tampering when paid decreases or historical receipts vanish', () => {
    const res = diffProofOfSpendSnapshots([BASE_BUDGET, EXPENSE_1, EXPENSE_2], [
      BASE_BUDGET,
      EXPENSE_1,
    ]);

    assert.equal(res.ok, false);
    const codes = new Set(res.anomalies.map((a) => a.code));
    assert.ok(codes.has('paid_decreased'));
    assert.ok(codes.has('historical_receipt_missing'));
  });
});

describe('diff-events CLI', () => {
  it('exits 0 on clean progression and exit 2 on retroactive anomalies', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-diff-'));
    try {
      const beforePath = join(dir, 'before.jsonl');
      const afterOkPath = join(dir, 'after-ok.jsonl');
      const afterBadPath = join(dir, 'after-bad.jsonl');

      writeFileSync(beforePath, `${JSON.stringify(BASE_BUDGET)}\n${JSON.stringify(EXPENSE_1)}\n`);
      writeFileSync(
        afterOkPath,
        `${JSON.stringify(BASE_BUDGET)}\n${JSON.stringify(EXPENSE_1)}\n${JSON.stringify(EXPENSE_2)}\n`,
      );
      writeFileSync(afterBadPath, `${JSON.stringify(BASE_BUDGET)}\n`);

      const okRes = spawnSync(process.execPath, [diffScript, beforePath, afterOkPath], {
        encoding: 'utf8',
      });
      assert.equal(okRes.status, 0);
      assert.equal(JSON.parse(okRes.stdout).ok, true);

      const badRes = spawnSync(process.execPath, [diffScript, beforePath, afterBadPath], {
        encoding: 'utf8',
      });
      assert.equal(badRes.status, 2);
      assert.equal(JSON.parse(badRes.stdout).ok, false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
