import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { generateSyntheticDataset, runPipelineBenchmark } from '../lib/benchmark.mjs';
import { auditGovernanceEvents } from '../lib/governance-audit.mjs';
import { verifyProofOfSpendInvariants } from '../lib/invariants.mjs';
import { buildTrialBalance } from '../lib/ledger.mjs';
import { buildProofOfSpendReport } from '../lib/report.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'bench-pipeline.mjs');

test('generateSyntheticDataset is deterministic across repeated calls', () => {
  const opts = { projects: 2, linesPerProject: 2, expensesPerLine: 3, paymentsPerLine: 2 };
  const first = generateSyntheticDataset(opts);
  const second = generateSyntheticDataset(opts);
  assert.deepEqual(first, second);
  assert.ok(first.length > 20);
});

test('500+ synthetic Proof of Spend events pass invariants, report, trial balance, and governance', () => {
  const events = generateSyntheticDataset({
    projects: 6,
    linesPerProject: 4,
    expensesPerLine: 15,
    paymentsPerLine: 10,
  });
  assert.ok(events.length >= 600, `expected >= 600 events, got ${events.length}`);

  const inv = verifyProofOfSpendInvariants(events);
  assert.equal(inv.ok, true);
  assert.deepEqual(inv.violations, []);

  const report = buildProofOfSpendReport(events);
  assert.deepEqual(report.discrepancies, []);
  assert.deepEqual(report.duplicateReceipts, []);
  assert.deepEqual(report.unknownCharts, []);
  assert.equal(report.lines.every((l) => !l.overBudget), true);

  const tb = buildTrialBalance(events);
  assert.equal(tb.balanced, true);
  const currencies = tb.totals.map((t) => t.currency);
  assert.deepEqual(currencies, ['COP', 'USDC']);

  const gov = auditGovernanceEvents(events);
  assert.equal(gov.ok, true);
  assert.equal(gov.quorumHeld, true);
});

test('generateSyntheticDataset validates bounds and supports zero-payment or zero-expense modes', () => {
  assert.throws(() => generateSyntheticDataset({ projects: 0 }), /projects/);
  assert.throws(() => generateSyntheticDataset({ linesPerProject: 0 }), /linesPerProject/);
  assert.throws(() => generateSyntheticDataset({ expensesPerLine: -1 }), /expensesPerLine/);
  assert.throws(() => generateSyntheticDataset({ paymentsPerLine: 1.5 }), /paymentsPerLine/);

  const expensesOnly = runPipelineBenchmark({
    projects: 2,
    linesPerProject: 2,
    expensesPerLine: 4,
    paymentsPerLine: 0,
  });
  assert.equal(expensesOnly.ok, true);
  assert.equal(expensesOnly.sourceCount, 0);

  const paymentsOnly = runPipelineBenchmark({
    projects: 2,
    linesPerProject: 2,
    expensesPerLine: 0,
    paymentsPerLine: 4,
  });
  assert.equal(paymentsOnly.ok, true);
  assert.equal(paymentsOnly.sourceCount, 2);
});

test('bench-pipeline.mjs CLI outputs valid JSON and rejects invalid flags with exit code 2', () => {
  const stdout = execFileSync(
    process.execPath,
    [CLI, '--projects', '3', '--lines', '2', '--expenses', '5', '--payments', '3', '--json'],
    { encoding: 'utf8' },
  );
  const summary = JSON.parse(stdout);
  assert.equal(summary.ok, true);
  assert.equal(summary.balanced, true);
  assert.equal(summary.violationCount, 0);
  assert.equal(summary.discrepancyCount, 0);
  assert.equal(summary.governanceFindingCount, 0);
  assert.ok(summary.eventCount > 50);

  assert.throws(
    () => execFileSync(process.execPath, [CLI, '--projects', '0'], { stdio: 'pipe' }),
    (err) => err.status === 2,
  );
});
