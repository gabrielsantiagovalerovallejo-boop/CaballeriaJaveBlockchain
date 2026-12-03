import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { auditGovernanceEvents } from './governance-audit.mjs';
import { verifyProofOfSpendInvariants } from './invariants.mjs';
import { buildTrialBalance } from './ledger.mjs';
import { buildProofOfSpendReport } from './report.mjs';

const SIGNER_ADMIN_A = 'GBGS46GSNUBTNWKZ5L6FDEBTJ4DSGMHA6J5PSS6N5ZDJ2OJTBKMFJ4MH';
const SIGNER_ADMIN_B = 'GBHMELMAOGSIFEWVU7LMBZXEYWSRVHW63GHWD526IIRHTLKIYCEVSQER';
const SIGNER_OPERATOR = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

const EXPENSE_UNIT = 250_000_000n; // 25.0000000 COP-scaled units
const PAYMENT_UNIT = 100_000_000n; // 10.0000000 USDC

function parseNonNegativeInt(value, name, { min = 0 } = {}) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    throw new Error(`${name} must be an integer >= ${min}.`);
  }
  return value;
}

function deterministicReceiptHash(seed) {
  return createHash('sha256').update(seed, 'utf8').digest('hex');
}

/**
 * Deterministically generates a valid, invariant-clean Proof of Spend event stream
 * suitable for scalability benchmarks and offline stress testing.
 */
export function generateSyntheticDataset({
  projects = 5,
  linesPerProject = 4,
  expensesPerLine = 10,
  paymentsPerLine = 5,
} = {}) {
  const numProjects = parseNonNegativeInt(projects, 'projects', { min: 1 });
  const numLines = parseNonNegativeInt(linesPerProject, 'linesPerProject', { min: 1 });
  const numExpenses = parseNonNegativeInt(expensesPerLine, 'expensesPerLine', { min: 0 });
  const numPayments = parseNonNegativeInt(paymentsPerLine, 'paymentsPerLine', { min: 0 });

  const events = [];
  let proposalId = 1;
  let ledger = 100_000;

  // Initial governance roster with quorum (2 Admins + 1 Operator).
  events.push(
    { type: 'member_added', member: SIGNER_ADMIN_A, role: 'Admin', ledger: ledger++ },
    { type: 'member_added', member: SIGNER_ADMIN_B, role: 'Admin', ledger: ledger++ },
    { type: 'member_added', member: SIGNER_OPERATOR, role: 'Operator', ledger: ledger++ },
  );

  for (let p = 1; p <= numProjects; p += 1) {
    const project = `project-${String(p).padStart(3, '0')}`;
    const offLedgerSource = `grant-agency-${String(p).padStart(2, '0')}`;
    const onLedgerSource = `treasury-donor-${String(p).padStart(2, '0')}`;

    const expenseSteps = BigInt(numExpenses);
    const paymentSteps = BigInt(numPayments);
    const totalExpensePerLine =
      expenseSteps * EXPENSE_UNIT + ((expenseSteps * (expenseSteps + 1n)) / 2n) * 10_000_000n;
    const totalPaymentPerLine =
      paymentSteps * PAYMENT_UNIT + ((paymentSteps * (paymentSteps + 1n)) / 2n) * 10_000_000n;

    const offLedgerBudgetPerLine = totalExpensePerLine + EXPENSE_UNIT;
    const onLedgerBudgetPerLine = totalPaymentPerLine + PAYMENT_UNIT;

    // 1. Set budgets for every line (off-ledger COP/CO_PUC and on-ledger USDC/IFRS).
    for (let l = 1; l <= numLines; l += 1) {
      const line = `line-${String(l).padStart(2, '0')}`;

      if (numExpenses > 0 || numPayments === 0) {
        const pid = proposalId++;
        events.push({
          type: 'budget_set',
          proposal_id: pid,
          project,
          line,
          source: offLedgerSource,
          chart: 'CO_PUC',
          account: '5135',
          currency: 'COP',
          budget: offLedgerBudgetPerLine.toString(),
          proposer: SIGNER_ADMIN_A,
          approver: SIGNER_ADMIN_B,
          ledger: ledger++,
        });
      }

      if (numPayments > 0) {
        const pid = proposalId++;
        events.push({
          type: 'budget_set',
          proposal_id: pid,
          project,
          line,
          source: onLedgerSource,
          chart: 'IFRS',
          account: '6100',
          currency: 'USDC',
          budget: onLedgerBudgetPerLine.toString(),
          proposer: SIGNER_ADMIN_A,
          approver: SIGNER_ADMIN_B,
          ledger: ledger++,
        });
      }
    }

    // 2. Fund the on-ledger source with exact headroom for all scheduled payments.
    let sourceFundsRemaining = 0n;
    if (numPayments > 0) {
      const totalPaymentNeed = BigInt(numLines) * totalPaymentPerLine;
      sourceFundsRemaining = totalPaymentNeed + PAYMENT_UNIT;
      events.push({
        type: 'project_funded',
        project,
        source: onLedgerSource,
        from: SIGNER_OPERATOR,
        amount: sourceFundsRemaining.toString(),
        funds: sourceFundsRemaining.toString(),
        ledger: ledger++,
      });
    }

    // 3. Record off-ledger expenses and execute on-ledger payments per line.
    for (let l = 1; l <= numLines; l += 1) {
      const line = `line-${String(l).padStart(2, '0')}`;

      let offLedgerPaid = 0n;
      for (let e = 1; e <= numExpenses; e += 1) {
        const pid = proposalId++;
        const amount = EXPENSE_UNIT + BigInt(e) * 10_000_000n;
        offLedgerPaid += amount;
        events.push({
          type: 'expense_recorded',
          proposal_id: pid,
          project,
          line,
          source: offLedgerSource,
          chart: 'CO_PUC',
          account: '513595',
          currency: 'COP',
          amount: amount.toString(),
          receipt_hash: deterministicReceiptHash(`expense:${project}:${line}:${e}:${pid}`),
          proposer: SIGNER_OPERATOR,
          approver: SIGNER_ADMIN_B,
          line_paid: offLedgerPaid.toString(),
          line_budget: offLedgerBudgetPerLine.toString(),
          ledger: ledger++,
        });
      }

      let onLedgerPaid = 0n;
      for (let pay = 1; pay <= numPayments; pay += 1) {
        const pid = proposalId++;
        const amount = PAYMENT_UNIT + BigInt(pay) * 10_000_000n;
        onLedgerPaid += amount;
        sourceFundsRemaining -= amount;
        events.push({
          type: 'payment_executed',
          proposal_id: pid,
          project,
          line,
          source: onLedgerSource,
          chart: 'IFRS',
          account: '610010',
          currency: 'USDC',
          to: SIGNER_OPERATOR,
          amount: amount.toString(),
          receipt_hash: deterministicReceiptHash(`payment:${project}:${line}:${pay}:${pid}`),
          proposer: SIGNER_ADMIN_A,
          approver: SIGNER_ADMIN_B,
          line_paid: onLedgerPaid.toString(),
          line_budget: onLedgerBudgetPerLine.toString(),
          source_funds: sourceFundsRemaining.toString(),
          ledger: ledger++,
        });
      }
    }
  }

  return events;
}

function measureStage(fn) {
  const start = performance.now();
  const result = fn();
  const durationMs = Number((performance.now() - start).toFixed(3));
  return { result, durationMs };
}

/**
 * Generates a synthetic Proof of Spend dataset and benchmarks the full offline
 * audit pipeline (invariants, budget report, trial balance, governance audit).
 */
export function runPipelineBenchmark(options = {}) {
  const gen = measureStage(() => generateSyntheticDataset(options));
  const events = gen.result;

  const inv = measureStage(() => verifyProofOfSpendInvariants(events));
  const rep = measureStage(() => buildProofOfSpendReport(events));
  const tb = measureStage(() => buildTrialBalance(events));
  const gov = measureStage(() => auditGovernanceEvents(events));

  const pipelineMs = Number(
    (inv.durationMs + rep.durationMs + tb.durationMs + gov.durationMs).toFixed(3),
  );
  const eventsPerSec =
    pipelineMs > 0 ? Math.round((events.length / pipelineMs) * 1000) : events.length;

  const ok =
    inv.result.ok &&
    rep.result.discrepancies.length === 0 &&
    rep.result.duplicateReceipts.length === 0 &&
    rep.result.unknownCharts.length === 0 &&
    tb.result.balanced &&
    gov.result.ok;

  return {
    ok,
    balanced: tb.result.balanced,
    eventCount: events.length,
    journalEntryCount: tb.result.journalEntryCount,
    lineCount: rep.result.lines.length,
    sourceCount: rep.result.sources.length,
    violationCount: inv.result.violations.length,
    discrepancyCount: rep.result.discrepancies.length,
    governanceFindingCount: gov.result.findings.length,
    generateMs: gen.durationMs,
    pipelineMs,
    eventsPerSec,
    stages: {
      invariantsMs: inv.durationMs,
      reportMs: rep.durationMs,
      trialBalanceMs: tb.durationMs,
      governanceMs: gov.durationMs,
    },
  };
}
