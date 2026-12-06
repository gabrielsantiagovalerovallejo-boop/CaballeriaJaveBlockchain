import { PROOF_OF_SPEND_EVENTS } from './proof-of-spend.mjs';

const SCALE = 10_000_000n;

/**
 * Draft chart of accounts registry defined in docs/proof-of-spend.md, section 8.
 */
export const CHART_REGISTRY = Object.freeze({
  CO_PUC: 'Colombia, Plan Único de Cuentas',
  CO_CGN: 'Colombia, public sector Catálogo General de Cuentas (reserved)',
  PE_PCGE: 'Peru, Plan Contable General Empresarial',
  MX_SAT: 'Mexico, código agrupador del SAT',
  BR_SPED: 'Brazil, plano de contas referencial',
  SV_NIIF: 'El Salvador, entity chart under IFRS for SMEs',
  IFRS: 'Generic IFRS classification',
});

function toBigInt(value, fieldName) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return BigInt(value.trim());
  throw new Error(`Invalid integer amount for "${fieldName}": ${value}`);
}

/**
 * Formats a 7-decimal fixed-point stroop integer (e.g. 450000000000n -> "45000.0000000").
 */
export function formatFixed7(value) {
  const n = toBigInt(value, 'amount');
  const sign = n < 0n ? '-' : '';
  const abs = n < 0n ? -n : n;
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(7, '0');
  return `${sign}${whole}.${frac}`;
}

function lineKeyOf(evt) {
  return JSON.stringify([evt.project, evt.source, evt.line]);
}

function fundKeyOf(evt) {
  return JSON.stringify([evt.project, evt.source]);
}

/**
 * Rebuilds a Proof of Spend budget execution report, per-funder balances and general
 * ledger journal entries from a chronological list of Proof of Spend events
 * (docs/proof-of-spend.md, section 7).
 */
export function buildProofOfSpendReport(events) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }

  const lines = new Map();
  const sources = new Map();
  const seenReceipts = new Map();
  const duplicateReceipts = [];
  const discrepancies = [];
  const unknownChartsSet = new Set();
  const journal = [];

  const checkChart = (chart) => {
    if (chart && !Object.prototype.hasOwnProperty.call(CHART_REGISTRY, chart)) {
      unknownChartsSet.add(chart);
    }
  };

  const getOrCreateLine = (evt) => {
    const key = lineKeyOf(evt);
    if (!lines.has(key)) {
      lines.set(key, {
        project: evt.project,
        source: evt.source,
        line: evt.line,
        chart: evt.chart ?? null,
        account: evt.account ?? null,
        currency: evt.currency ?? null,
        budget: 0n,
        paid: 0n,
        expenseCount: 0,
        paymentCount: 0,
      });
    }
    return lines.get(key);
  };

  const checkLineClassification = (evt, entry) => {
    for (const field of ['chart', 'currency']) {
      const expected = entry[field];
      const actual = evt[field];
      if (expected && actual && expected !== actual) {
        discrepancies.push({
          type: field === 'chart' ? 'chart_mismatch' : 'currency_mismatch',
          event: evt.type,
          proposal_id: evt.proposal_id ?? null,
          key: lineKeyOf(evt),
          expected,
          reported: actual,
        });
      }
    }
  };

  const getOrCreateSource = (evt) => {
    const key = fundKeyOf(evt);
    if (!sources.has(key)) {
      sources.set(key, {
        project: evt.project,
        source: evt.source,
        funded: 0n,
        paidOnLedger: 0n,
      });
    }
    return sources.get(key);
  };

  const recordReceipt = (evt) => {
    const raw = typeof evt.receipt_hash === 'string' ? evt.receipt_hash.trim() : '';
    const receiptHash = raw.toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]{64}$/.test(receiptHash) || /^0+$/.test(receiptHash)) {
      discrepancies.push({
        type: 'invalid_receipt',
        event: evt.type,
        proposal_id: evt.proposal_id ?? null,
        reason: raw ? 'receipt_hash must be a non-zero 32-byte hexadecimal SHA-256 hash' : 'receipt_hash is required',
      });
      return;
    }
    const prev = seenReceipts.get(receiptHash);
    if (prev !== undefined) {
      duplicateReceipts.push({
        receipt_hash: receiptHash,
        first_proposal_id: prev,
        duplicate_proposal_id: evt.proposal_id ?? null,
      });
    } else {
      seenReceipts.set(receiptHash, evt.proposal_id ?? null);
    }
  };

  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i];
    if (!evt || typeof evt !== 'object' || Array.isArray(evt)) {
      throw new Error(`Invalid Proof of Spend event at index ${i}: expected an object.`);
    }
    switch (evt.type) {
      case 'budget_set': {
        checkChart(evt.chart);
        const budget = toBigInt(evt.budget, 'budget');
        if (budget <= 0n) {
          discrepancies.push({
            type: 'invalid_amount',
            event: evt.type,
            field: 'budget',
            amount: budget.toString(),
          });
          break;
        }
        const entry = getOrCreateLine(evt);
        entry.chart = evt.chart;
        entry.account = evt.account;
        entry.currency = evt.currency;
        entry.budget = budget;
        break;
      }

      case 'project_funded': {
        const amount = toBigInt(evt.amount, 'amount');
        if (amount <= 0n) {
          discrepancies.push({
            type: 'invalid_amount',
            event: evt.type,
            field: 'amount',
            amount: amount.toString(),
          });
          break;
        }
        const src = getOrCreateSource(evt);
        src.funded += amount;
        if (evt.funds !== undefined) {
          const reportedFunds = toBigInt(evt.funds, 'funds');
          const expected = src.funded - src.paidOnLedger;
          if (reportedFunds !== expected) {
            discrepancies.push({
              type: 'source_funds_mismatch',
              project: evt.project,
              source: evt.source,
              expected: expected.toString(),
              reported: reportedFunds.toString(),
            });
          }
        }
        journal.push({
          event: 'project_funded',
          project: evt.project,
          source: evt.source,
          debit: 'treasury_asset',
          credit: 'restricted_funding',
          amount: amount.toString(),
          amountFormatted: formatFixed7(amount),
          from: evt.from ?? null,
        });
        break;
      }

      case 'expense_recorded': {
        checkChart(evt.chart);
        const amount = toBigInt(evt.amount, 'amount');
        if (amount <= 0n) {
          discrepancies.push({
            type: 'invalid_amount',
            event: evt.type,
            field: 'amount',
            amount: amount.toString(),
          });
          break;
        }
        recordReceipt(evt);
        const entry = getOrCreateLine(evt);
        checkLineClassification(evt, entry);
        entry.paid += amount;
        entry.expenseCount += 1;
        if (!entry.currency && evt.currency) entry.currency = evt.currency;
        if (!entry.chart && evt.chart) entry.chart = evt.chart;

        if (evt.line_paid !== undefined && toBigInt(evt.line_paid, 'line_paid') !== entry.paid) {
          discrepancies.push({
            type: 'line_paid_mismatch',
            proposal_id: evt.proposal_id ?? null,
            key: lineKeyOf(evt),
            expected: entry.paid.toString(),
            reported: toBigInt(evt.line_paid, 'line_paid').toString(),
          });
        }
        if (evt.line_budget !== undefined && toBigInt(evt.line_budget, 'line_budget') !== entry.budget) {
          discrepancies.push({
            type: 'line_budget_mismatch',
            proposal_id: evt.proposal_id ?? null,
            key: lineKeyOf(evt),
            expected: entry.budget.toString(),
            reported: toBigInt(evt.line_budget, 'line_budget').toString(),
          });
        }

        journal.push({
          event: 'expense_recorded',
          proposal_id: evt.proposal_id ?? null,
          project: evt.project,
          source: evt.source,
          line: evt.line,
          chart: evt.chart,
          debit: evt.account,
          credit: 'off_ledger_payment',
          amount: amount.toString(),
          amountFormatted: formatFixed7(amount),
          currency: evt.currency ?? entry.currency,
          receipt_hash: evt.receipt_hash ?? null,
          proposer: evt.proposer ?? null,
          approver: evt.approver ?? null,
        });
        break;
      }

      case 'payment_executed': {
        checkChart(evt.chart);
        const amount = toBigInt(evt.amount, 'amount');
        if (amount <= 0n) {
          discrepancies.push({
            type: 'invalid_amount',
            event: evt.type,
            field: 'amount',
            amount: amount.toString(),
          });
          break;
        }
        recordReceipt(evt);
        const entry = getOrCreateLine(evt);
        checkLineClassification(evt, entry);
        entry.paid += amount;
        entry.paymentCount += 1;
        if (!entry.currency && evt.currency) entry.currency = evt.currency;
        if (!entry.chart && evt.chart) entry.chart = evt.chart;

        const src = getOrCreateSource(evt);
        src.paidOnLedger += amount;

        if (evt.line_paid !== undefined && toBigInt(evt.line_paid, 'line_paid') !== entry.paid) {
          discrepancies.push({
            type: 'line_paid_mismatch',
            proposal_id: evt.proposal_id ?? null,
            key: lineKeyOf(evt),
            expected: entry.paid.toString(),
            reported: toBigInt(evt.line_paid, 'line_paid').toString(),
          });
        }
        if (evt.source_funds !== undefined) {
          const reported = toBigInt(evt.source_funds, 'source_funds');
          const expected = src.funded - src.paidOnLedger;
          if (reported !== expected) {
            discrepancies.push({
              type: 'source_funds_mismatch',
              proposal_id: evt.proposal_id ?? null,
              project: evt.project,
              source: evt.source,
              expected: expected.toString(),
              reported: reported.toString(),
            });
          }
        }

        journal.push({
          event: 'payment_executed',
          proposal_id: evt.proposal_id ?? null,
          project: evt.project,
          source: evt.source,
          line: evt.line,
          chart: evt.chart,
          debit: evt.account,
          credit: 'treasury_asset',
          amount: amount.toString(),
          amountFormatted: formatFixed7(amount),
          currency: evt.currency ?? entry.currency,
          to: evt.to ?? null,
          receipt_hash: evt.receipt_hash ?? null,
          proposer: evt.proposer ?? null,
          approver: evt.approver ?? null,
        });
        break;
      }

      default:
        if (!PROOF_OF_SPEND_EVENTS.includes(evt.type)) {
          throw new Error(`Invalid Proof of Spend event at index ${i}: unsupported event type "${String(evt.type)}".`);
        }
        break;
    }
  }

  const lineSummaries = [...lines.values()].map((entry) => {
    const remaining = entry.budget - entry.paid;
    return {
      project: entry.project,
      source: entry.source,
      line: entry.line,
      chart: entry.chart,
      account: entry.account,
      currency: entry.currency,
      budget: entry.budget.toString(),
      budgetFormatted: formatFixed7(entry.budget),
      paid: entry.paid.toString(),
      paidFormatted: formatFixed7(entry.paid),
      remaining: remaining.toString(),
      remainingFormatted: formatFixed7(remaining),
      overBudget: remaining < 0n,
      expenseCount: entry.expenseCount,
      paymentCount: entry.paymentCount,
    };
  });

  const sourceSummaries = [...sources.values()].map((src) => {
    const remainingFunds = src.funded - src.paidOnLedger;
    return {
      project: src.project,
      source: src.source,
      funded: src.funded.toString(),
      fundedFormatted: formatFixed7(src.funded),
      paidOnLedger: src.paidOnLedger.toString(),
      paidOnLedgerFormatted: formatFixed7(src.paidOnLedger),
      remainingFunds: remainingFunds.toString(),
      remainingFundsFormatted: formatFixed7(remainingFunds),
    };
  });

  return {
    lines: lineSummaries,
    sources: sourceSummaries,
    journal,
    duplicateReceipts,
    discrepancies,
    unknownCharts: [...unknownChartsSet].sort(),
  };
}

function escapeMarkdownTableCell(value) {
  return String(value ?? '-')
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/\r\n|\r|\n/g, '<br>');
}

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const numeric = typeof value === 'number' && Number.isFinite(value)
    || typeof value === 'bigint'
    || typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim());
  // Spreadsheet applications may execute untrusted text beginning with a formula
  // marker, including when whitespace or control characters precede it. Preserve
  // genuine numeric cells (including negative amounts) as numbers.
  const str = !numeric && /^[\s\u0000-\u001f]*[=+\-@]/.test(raw)
    ? `'${raw}`
    : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports the general ledger journal entries of a Proof of Spend report as RFC 4180 CSV.
 */
export function formatJournalCsv(report) {
  const columns = [
    'event',
    'proposal_id',
    'project',
    'source',
    'line',
    'chart',
    'debit',
    'credit',
    'amount',
    'amountFormatted',
    'currency',
    'receipt_hash',
    'proposer',
    'approver',
  ];
  const header = columns.join(',');
  const rows = (report.journal ?? []).map((entry) =>
    columns.map((col) => escapeCsvCell(entry[col])).join(','),
  );
  return `${[header, ...rows].join('\n')}\n`;
}

/**
 * Formats a Proof of Spend report as human-readable Markdown tables for audit reviews.
 */
export function formatReportMarkdown(report) {
  const out = ['# Proof of Spend Report', ''];

  out.push('## Budget execution by line', '');
  if (!report.lines || report.lines.length === 0) {
    out.push('_No budget lines recorded._', '');
  } else {
    out.push(
      '| Project | Source | Line | Chart | Account | Currency | Budget | Paid | Remaining | Status |',
      '|---|---|---|---|---|---|---:|---:|---:|---|',
    );
    for (const l of report.lines) {
      const status = l.overBudget ? 'OVER BUDGET' : 'OK';
      out.push(
        `| ${[l.project, l.source, l.line, l.chart, l.account, l.currency].map(escapeMarkdownTableCell).join(' | ')} | ${l.budgetFormatted} | ${l.paidFormatted} | ${l.remainingFormatted} | ${status} |`,
      );
    }
    out.push('');
  }

  out.push('## On-ledger funding sources', '');
  if (!report.sources || report.sources.length === 0) {
    out.push('_No on-ledger funding events recorded._', '');
  } else {
    out.push(
      '| Project | Source | Funded | Paid on ledger | Remaining funds |',
      '|---|---|---:|---:|---:|',
    );
    for (const s of report.sources) {
      out.push(
        `| ${escapeMarkdownTableCell(s.project)} | ${escapeMarkdownTableCell(s.source)} | ${s.fundedFormatted} | ${s.paidOnLedgerFormatted} | ${s.remainingFundsFormatted} |`,
      );
    }
    out.push('');
  }

  out.push('## Audit checks', '');
  out.push(`- Duplicate receipts: ${(report.duplicateReceipts ?? []).length}`);
  out.push(`- Audit discrepancies: ${(report.discrepancies ?? []).length}`);
  out.push(
    `- Unregistered charts: ${
      (report.unknownCharts ?? []).length > 0 ? report.unknownCharts.map(escapeMarkdownTableCell).join(', ') : 'none'
    }`,
  );
  out.push('');

  return out.join('\n');
}
