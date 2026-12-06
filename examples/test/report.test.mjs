import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { REPO_ROOT } from '../lib/proof-of-spend.mjs';
import {
  CHART_REGISTRY,
  buildProofOfSpendReport,
  formatFixed7,
  formatJournalCsv,
  formatReportMarkdown,
} from '../lib/report.mjs';

describe('formatFixed7', () => {
  it('formats positive, zero and negative 7-decimal stroop amounts', () => {
    assert.equal(formatFixed7(450_000_000_000n), '45000.0000000');
    assert.equal(formatFixed7('12345678'), '1.2345678');
    assert.equal(formatFixed7(0), '0.0000000');
    assert.equal(formatFixed7(-50_000_000n), '-5.0000000');
  });
});

describe('buildProofOfSpendReport', () => {
  it('rebuilds budget lines, per-funder funds and journal entries from events', () => {
    const events = [
      {
        type: 'budget_set',
        project: 'proj-soacha',
        line: 'food',
        source: 'funder-a',
        chart: 'CO_PUC',
        account: '5135',
        currency: 'COP',
        budget: '7000000000000',
      },
      {
        type: 'budget_set',
        project: 'proj-soacha',
        line: 'food',
        source: 'funder-b',
        chart: 'CO_PUC',
        account: '5135',
        currency: 'USDC',
        budget: '10000000000',
      },
      {
        type: 'project_funded',
        project: 'proj-soacha',
        source: 'funder-b',
        from: 'GFUNDER',
        amount: '15000000000',
        funds: '15000000000',
      },
      {
        type: 'expense_recorded',
        proposal_id: 3,
        project: 'proj-soacha',
        line: 'food',
        source: 'funder-a',
        chart: 'CO_PUC',
        account: '513595',
        currency: 'COP',
        amount: '450000000000',
        receipt_hash: 'aa'.repeat(32),
        proposer: 'GOPERATOR',
        approver: 'GAPPROVER',
        line_paid: '450000000000',
        line_budget: '7000000000000',
      },
      {
        type: 'payment_executed',
        proposal_id: 4,
        project: 'proj-soacha',
        line: 'food',
        source: 'funder-b',
        chart: 'CO_PUC',
        account: '513595',
        currency: 'USDC',
        to: 'GSUPPLIER',
        amount: '4000000000',
        receipt_hash: 'bb'.repeat(32),
        proposer: 'GOPERATOR',
        approver: 'GAPPROVER',
        line_paid: '4000000000',
        line_budget: '10000000000',
        source_funds: '11000000000',
      },
    ];

    const report = buildProofOfSpendReport(events);

    assert.equal(report.lines.length, 2);
    const copLine = report.lines.find((l) => l.source === 'funder-a');
    assert.equal(copLine.budgetFormatted, '700000.0000000');
    assert.equal(copLine.paidFormatted, '45000.0000000');
    assert.equal(copLine.remainingFormatted, '655000.0000000');
    assert.equal(copLine.overBudget, false);
    assert.equal(copLine.expenseCount, 1);

    const usdcLine = report.lines.find((l) => l.source === 'funder-b');
    assert.equal(usdcLine.paidFormatted, '400.0000000');
    assert.equal(usdcLine.remainingFormatted, '600.0000000');
    assert.equal(usdcLine.paymentCount, 1);

    assert.equal(report.sources.length, 1);
    assert.equal(report.sources[0].fundedFormatted, '1500.0000000');
    assert.equal(report.sources[0].paidOnLedgerFormatted, '400.0000000');
    assert.equal(report.sources[0].remainingFundsFormatted, '1100.0000000');

    assert.equal(report.journal.length, 3);
    assert.equal(report.journal[1].debit, '513595');
    assert.equal(report.journal[1].credit, 'off_ledger_payment');
    assert.equal(report.journal[2].credit, 'treasury_asset');

    assert.deepEqual(report.duplicateReceipts, []);
    assert.deepEqual(report.discrepancies, []);
  });


  it('keeps composite line and fund identifiers collision-safe', () => {
    const report = buildProofOfSpendReport([
      { type: 'budget_set', project: 'p:a', source: 'b', line: 'c', chart: 'IFRS', currency: 'COP', budget: '100' },
      { type: 'expense_recorded', project: 'p:a', source: 'b', line: 'c', chart: 'IFRS', amount: '70', receipt_hash: 'aa'.repeat(32) },
      { type: 'budget_set', project: 'p', source: 'a:b', line: 'c', chart: 'IFRS', currency: 'COP', budget: '100' },
      { type: 'expense_recorded', project: 'p', source: 'a:b', line: 'c', chart: 'IFRS', amount: '70', receipt_hash: 'bb'.repeat(32) },
      { type: 'project_funded', project: 'p:a', source: 'b', amount: '100' },
      { type: 'payment_executed', project: 'p', source: 'a:b', line: 'c', chart: 'IFRS', amount: '30', receipt_hash: 'cc'.repeat(32) },
    ]);

    assert.equal(report.lines.length, 2);
    assert.equal(report.lines.every((line) => line.overBudget === false), true);
    assert.equal(report.sources.length, 2);
    assert.equal(report.sources.find((source) => source.project === 'p:a' && source.source === 'b').remainingFunds, '100');
    assert.equal(report.sources.find((source) => source.project === 'p' && source.source === 'a:b').remainingFunds, '-30');
  });

  it('detects duplicate receipts and running-total discrepancies', () => {
    const dupHash = 'cc'.repeat(32);
    const report = buildProofOfSpendReport([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'IFRS',
        account: '6100',
        currency: 'COP',
        budget: '100000000',
      },
      {
        type: 'expense_recorded',
        proposal_id: 10,
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'IFRS',
        account: '6100',
        amount: '60000000',
        receipt_hash: dupHash,
        line_paid: '60000000',
        line_budget: '100000000',
      },
      {
        type: 'expense_recorded',
        proposal_id: 11,
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'IFRS',
        account: '6100',
        amount: '50000000',
        receipt_hash: dupHash,
        line_paid: '99999999',
        line_budget: '100000000',
      },
    ]);

    assert.equal(report.lines[0].overBudget, true);
    assert.equal(report.duplicateReceipts.length, 1);
    assert.equal(report.duplicateReceipts[0].first_proposal_id, 10);
    assert.equal(report.duplicateReceipts[0].duplicate_proposal_id, 11);
    assert.equal(report.discrepancies.length, 1);
    assert.equal(report.discrepancies[0].type, 'line_paid_mismatch');
  });

  it('flags spend events booked to a different chart or currency than their budget line', () => {
    const report = buildProofOfSpendReport([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'expense',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
      },
      {
        type: 'expense_recorded', proposal_id: 31, project: 'p', source: 's', line: 'expense',
        chart: 'IFRS', currency: 'USDC', amount: '10', receipt_hash: 'aa'.repeat(32),
      },
      {
        type: 'budget_set', project: 'p', source: 's', line: 'payment',
        chart: 'IFRS', currency: 'USDC', budget: '100',
      },
      {
        type: 'payment_executed', proposal_id: 32, project: 'p', source: 's', line: 'payment',
        chart: 'CO_PUC', currency: 'COP', amount: '20', receipt_hash: 'bb'.repeat(32),
      },
    ]);

    assert.deepEqual(report.discrepancies.map(({ type, event, proposal_id, expected, reported }) => ({
      type, event, proposal_id, expected, reported,
    })), [
      { type: 'chart_mismatch', event: 'expense_recorded', proposal_id: 31, expected: 'CO_PUC', reported: 'IFRS' },
      { type: 'currency_mismatch', event: 'expense_recorded', proposal_id: 31, expected: 'COP', reported: 'USDC' },
      { type: 'chart_mismatch', event: 'payment_executed', proposal_id: 32, expected: 'IFRS', reported: 'CO_PUC' },
      { type: 'currency_mismatch', event: 'payment_executed', proposal_id: 32, expected: 'USDC', reported: 'COP' },
    ]);
    // Keep the observed events in the journal; discrepancies annotate history rather
    // than silently rewriting what the ledger emitted.
    assert.equal(report.journal.length, 2);
  });

  it('normalizes receipt hashes before detecting duplicates', () => {
    const hash = 'ab'.repeat(32);
    const report = buildProofOfSpendReport([
      {
        type: 'expense_recorded',
        proposal_id: 20,
        project: 'p1',
        source: 's1',
        line: 'l1',
        amount: '1',
        receipt_hash: hash,
      },
      {
        type: 'payment_executed',
        proposal_id: 21,
        project: 'p1',
        source: 's1',
        line: 'l1',
        amount: '1',
        receipt_hash: `0x${hash.toUpperCase()}`,
      },
    ]);

    assert.equal(report.duplicateReceipts.length, 1);
    assert.equal(report.duplicateReceipts[0].receipt_hash, hash);
    assert.equal(report.duplicateReceipts[0].first_proposal_id, 20);
    assert.equal(report.duplicateReceipts[0].duplicate_proposal_id, 21);
  });

  it('flags missing, malformed and zero spend receipts without reserving invalid hashes', () => {
    const report = buildProofOfSpendReport([
      { type: 'expense_recorded', proposal_id: 40, project: 'p', source: 's', line: 'l', amount: '1' },
      { type: 'expense_recorded', proposal_id: 41, project: 'p', source: 's', line: 'l', amount: '1', receipt_hash: 'not-a-hash' },
      { type: 'payment_executed', proposal_id: 42, project: 'p', source: 's', line: 'l', amount: '1', receipt_hash: '00'.repeat(32) },
      { type: 'expense_recorded', proposal_id: 43, project: 'p', source: 's', line: 'l', amount: '0', receipt_hash: 'cc'.repeat(32) },
      { type: 'expense_recorded', proposal_id: 44, project: 'p', source: 's', line: 'l', amount: '1', receipt_hash: 'cc'.repeat(32) },
    ]);

    assert.deepEqual(report.discrepancies.map((item) => ({
      type: item.type, event: item.event, proposal_id: item.proposal_id, reason: item.reason,
    })), [
      { type: 'invalid_receipt', event: 'expense_recorded', proposal_id: 40, reason: 'receipt_hash is required' },
      { type: 'invalid_receipt', event: 'expense_recorded', proposal_id: 41, reason: 'receipt_hash must be a non-zero 32-byte hexadecimal SHA-256 hash' },
      { type: 'invalid_receipt', event: 'payment_executed', proposal_id: 42, reason: 'receipt_hash must be a non-zero 32-byte hexadecimal SHA-256 hash' },
      { type: 'invalid_amount', event: 'expense_recorded', field: 'amount', amount: '0' },
    ]);
    assert.deepEqual(report.duplicateReceipts, []);
    assert.equal(report.journal.length, 1);
    assert.equal(report.journal[0].proposal_id, 44);
  });

  it('rejects unknown event types instead of omitting them from the report', () => {
    assert.throws(
      () => buildProofOfSpendReport([{ type: 'expense_recordd', amount: '10' }]),
      /Invalid Proof of Spend event at index 0: unsupported event type "expense_recordd"\./,
    );
  });

  it('rejects non-object event entries with their index', () => {
    assert.throws(
      () => buildProofOfSpendReport([{ type: 'project_funded', project: 'p', source: 's', amount: '1' }, null]),
      /Invalid Proof of Spend event at index 1: expected an object\./,
    );
  });

  it('handles empty event lists cleanly', () => {
    const report = buildProofOfSpendReport([]);
    assert.deepEqual(report, {
      lines: [],
      sources: [],
      journal: [],
      duplicateReceipts: [],
      discrepancies: [],
      unknownCharts: [],
    });
  });

  it('flags chart codes outside the published Proof of Spend registry', () => {
    assert.ok('CO_PUC' in CHART_REGISTRY);
    const report = buildProofOfSpendReport([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CUSTOM_CHART',
        account: '1000',
        currency: 'COP',
        budget: '10000000',
      },
    ]);
    assert.deepEqual(report.unknownCharts, ['CUSTOM_CHART']);
  });

  it('validates the bundled offline sample fixture with zero discrepancies', () => {
    const fixturePath = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');
    const raw = JSON.parse(readFileSync(fixturePath, 'utf8'));
    const report = buildProofOfSpendReport(raw.events);

    assert.equal(report.lines.length, 2);
    assert.equal(report.sources.length, 1);
    assert.equal(report.journal.length, 3);
    assert.deepEqual(report.duplicateReceipts, []);
    assert.deepEqual(report.discrepancies, []);
    assert.deepEqual(report.unknownCharts, []);
  });
});

describe('report exporters', () => {
  it('formats Markdown tables with budget status and audit checks', () => {
    const fixturePath = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');
    const raw = JSON.parse(readFileSync(fixturePath, 'utf8'));
    const md = formatReportMarkdown(buildProofOfSpendReport(raw.events));

    assert.match(md, /^# Proof of Spend Report/m);
    assert.match(md, /soacha-community-kitchen \| agency-cooperation-a/);
    assert.match(md, /- Duplicate receipts: 0/);
    assert.match(md, /- Audit discrepancies: 0/);
    assert.match(md, /- Unregistered charts: none/);
  });

  it('escapes Markdown table delimiters and line breaks in identifiers', () => {
    const md = formatReportMarkdown({
      lines: [
        {
          project: 'project|one',
          source: 'source\\name',
          line: 'line\nnext',
          chart: 'CO_PUC',
          account: '5|135',
          currency: 'COP',
          budgetFormatted: '1.0000000',
          paidFormatted: '0.0000000',
          remainingFormatted: '1.0000000',
          overBudget: false,
        },
      ],
      sources: [
        {
          project: 'project|one',
          source: 'source\nsecond',
          fundedFormatted: '1.0000000',
          paidOnLedgerFormatted: '0.0000000',
          remainingFundsFormatted: '1.0000000',
        },
      ],
      duplicateReceipts: [],
      discrepancies: [],
      unknownCharts: [],
    });
    assert.ok(md.includes('project\\|one'));
    assert.ok(md.includes('source\\\\name'));
    assert.ok(md.includes('line<br>next'));
    assert.ok(md.includes('source<br>second'));
  });

  it('escapes untrusted unknown chart labels in Markdown audit checks', () => {
    const md = formatReportMarkdown({
      lines: [],
      sources: [],
      duplicateReceipts: [],
      discrepancies: [],
      unknownCharts: ['CUSTOM|CHART\n- injected finding <img src=x onerror=alert(1)>'],
    });

    assert.ok(md.includes('CUSTOM\\|CHART<br>- injected finding &lt;img src=x onerror=alert(1)&gt;'));
    assert.equal(md.includes('<img src=x onerror=alert(1)>'), false);
    assert.equal(md.includes('\n- injected finding'), false);
  });

  it('neutralizes spreadsheet formulas in untrusted text but preserves numeric amounts', () => {
    const csv = formatJournalCsv({
      journal: [{
        event: 'expense_recorded',
        proposal_id: '=1+1',
        project: '=HYPERLINK("https://example.invalid","open")',
        source: '  +SUM(1,1)',
        line: '@cmd',
        chart: 'IFRS',
        debit: '5135',
        credit: 'off_ledger_payment',
        amount: '-100',
        amountFormatted: '-0.0000100',
        currency: 'COP',
        receipt_hash: 'aa'.repeat(32),
        proposer: 'G1',
        approver: 'G2',
      }],
    });

    const row = csv.trimEnd().split('\n')[1];
    assert.ok(row.includes(",'=1+1,"));
    assert.ok(row.includes("'=HYPERLINK"));
    assert.ok(row.includes("\"'  +SUM(1,1)\""));
    assert.ok(row.includes(",'@cmd,"));
    assert.ok(row.includes(',-100,-0.0000100,'));
  });

  it('escapes commas and quotes in RFC 4180 CSV journal exports', () => {
    const csv = formatJournalCsv({
      journal: [
        {
          event: 'expense_recorded',
          proposal_id: 7,
          project: 'proj, "quoted"',
          source: 's1',
          line: 'l1',
          chart: 'CO_PUC',
          debit: '5135',
          credit: 'off_ledger_payment',
          amount: '10000000',
          amountFormatted: '1.0000000',
          currency: 'COP',
          receipt_hash: 'aa'.repeat(32),
          proposer: 'G1',
          approver: 'G2',
        },
      ],
    });
    const rows = csv.trimEnd().split('\n');
    assert.equal(rows.length, 2);
    assert.ok(rows[0].startsWith('event,proposal_id,project,'));
    assert.ok(rows[1].includes('"proj, ""quoted"""'));
  });
  it('reports non-positive amounts without applying invalid events to balances', () => {
    const report = buildProofOfSpendReport([
      { type: 'budget_set', project: 'p', source: 's', line: 'l', budget: '0' },
      { type: 'project_funded', project: 'p', source: 's', amount: '-10' },
      { type: 'expense_recorded', project: 'p', source: 's', line: 'l', amount: '0', receipt_hash: 'aa'.repeat(32) },
      { type: 'payment_executed', project: 'p', source: 's', line: 'l', amount: '-5', receipt_hash: 'bb'.repeat(32) },
    ]);

    assert.deepEqual(report.lines, []);
    assert.deepEqual(report.sources, []);
    assert.deepEqual(report.journal, []);
    assert.deepEqual(report.discrepancies, [
      { type: 'invalid_amount', event: 'budget_set', field: 'budget', amount: '0' },
      { type: 'invalid_amount', event: 'project_funded', field: 'amount', amount: '-10' },
      { type: 'invalid_amount', event: 'expense_recorded', field: 'amount', amount: '0' },
      { type: 'invalid_amount', event: 'payment_executed', field: 'amount', amount: '-5' },
    ]);
  });

});
