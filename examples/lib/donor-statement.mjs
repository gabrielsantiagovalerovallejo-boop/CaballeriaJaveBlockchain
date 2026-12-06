import { verifyProofOfSpendInvariants } from './invariants.mjs';
import { buildProofOfSpendReport, formatFixed7 } from './report.mjs';

function formatPercent(numeratorBigInt, denominatorBigInt) {
  if (denominatorBigInt <= 0n) return '0.00%';
  const bps = (numeratorBigInt * 10_000n) / denominatorBigInt;
  const whole = bps / 100n;
  const frac = (bps % 100n).toString().padStart(2, '0');
  return `${whole}.${frac}%`;
}

function escapeMd(value) {
  return String(value ?? '-')
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/\r\n|\r|\n/g, '<br>');
}

function escapeCsv(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const numeric =
    (typeof value === 'number' && Number.isFinite(value)) ||
    typeof value === 'bigint' ||
    (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim()));
  // Keep real numeric cells numeric while neutralizing formula-like untrusted text.
  const str = !numeric && /^[\s\u0000-\u001f]*[=+\-@]/.test(raw)
    ? `'${raw}`
    : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a self-contained Donor / Funder Statement for a single funding `source`
 * (optionally restricted to one `project`) from a Proof of Spend event stream.
 */
export function buildDonorStatement(events, { source, project = null } = {}) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }
  if (typeof source !== 'string' || source.trim() === '') {
    throw new Error('source must be a non-empty funding source identifier.');
  }
  if (project !== null && (typeof project !== 'string' || project.trim() === '')) {
    throw new Error('project filter must be a non-empty string when provided.');
  }

  const scoped = events.filter(
    (evt) =>
      evt &&
      typeof evt === 'object' &&
      evt.source === source &&
      (project === null || evt.project === project),
  );

  const inv = verifyProofOfSpendInvariants(scoped);
  const report = buildProofOfSpendReport(scoped);

  const byCurrency = new Map();
  const lines = report.lines.map((line) => {
    const budget = BigInt(line.budget);
    const paid = BigInt(line.paid);
    const cur = line.currency || 'UNKNOWN';
    if (!byCurrency.has(cur)) {
      byCurrency.set(cur, { currency: cur, budgeted: 0n, spent: 0n, lineCount: 0 });
    }
    const agg = byCurrency.get(cur);
    agg.budgeted += budget;
    agg.spent += paid;
    agg.lineCount += 1;
    return {
      ...line,
      utilizationPct: formatPercent(paid, budget),
    };
  });

  const currencies = [...byCurrency.values()]
    .sort((a, b) => a.currency.localeCompare(b.currency))
    .map((c) => {
      const remaining = c.budgeted - c.spent;
      return {
        currency: c.currency,
        lineCount: c.lineCount,
        budgeted: c.budgeted.toString(),
        budgetedFormatted: formatFixed7(c.budgeted),
        spent: c.spent.toString(),
        spentFormatted: formatFixed7(c.spent),
        remaining: remaining.toString(),
        remainingFormatted: formatFixed7(remaining),
        utilizationPct: formatPercent(c.spent, c.budgeted),
      };
    });

  const expenditures = scoped
    .filter((evt) => evt.type === 'expense_recorded' || evt.type === 'payment_executed')
    // The report builder records non-positive amounts as discrepancies and excludes
    // them from balances and the journal. Keep the donor-facing detail consistent.
    .filter((evt) => BigInt(evt.amount) > 0n)
    .map((evt) => {
      const amount = BigInt(evt.amount);
      return {
        type: evt.type,
        proposal_id: evt.proposal_id ?? null,
        project: evt.project,
        source: evt.source,
        line: evt.line,
        chart: evt.chart ?? null,
        account: evt.account ?? null,
        currency: evt.currency ?? null,
        amount: amount.toString(),
        amountFormatted: formatFixed7(amount),
        receipt_hash: evt.receipt_hash ?? null,
        proposer: evt.proposer ?? null,
        approver: evt.approver ?? null,
        to: evt.to ?? null,
        distinctSigners: Boolean(evt.proposer && evt.approver && evt.proposer !== evt.approver),
      };
    });

  const ok =
    inv.ok &&
    report.discrepancies.length === 0 &&
    report.duplicateReceipts.length === 0 &&
    report.unknownCharts.length === 0;

  return {
    source,
    projectFilter: project,
    eventCount: scoped.length,
    ok,
    currencies,
    onLedgerFunding: report.sources,
    lines,
    expenditures,
    violations: inv.violations,
    discrepancies: report.discrepancies,
    duplicateReceipts: report.duplicateReceipts,
  };
}

/**
 * Formats a Donor Statement as human-readable Markdown suitable for grant reporting.
 */
export function formatDonorStatementMarkdown(stmt) {
  const out = [`# Proof of Spend Donor Statement — ${escapeMd(stmt.source)}`, ''];
  if (stmt.projectFilter) {
    out.push(`- **Project filter:** ${escapeMd(stmt.projectFilter)}`);
  }
  out.push(`- **Audit status:** ${stmt.ok ? 'PASS' : 'FAIL'}`);
  out.push(`- **Events analyzed:** ${stmt.eventCount}`);
  out.push(`- **Itemized expenditures:** ${stmt.expenditures.length}`, '');

  out.push('## Summary by currency', '');
  if (stmt.currencies.length === 0) {
    out.push('_No budget lines found for this funding source._', '');
  } else {
    out.push(
      '| Currency | Lines | Budgeted | Spent | Remaining | Utilization |',
      '|---|---:|---:|---:|---:|---:|',
    );
    for (const c of stmt.currencies) {
      out.push(
        `| ${escapeMd(c.currency)} | ${c.lineCount} | ${c.budgetedFormatted} | ${c.spentFormatted} | ${c.remainingFormatted} | ${c.utilizationPct} |`,
      );
    }
    out.push('');
  }

  if (stmt.onLedgerFunding.length > 0) {
    out.push('## On-ledger funding custody', '');
    out.push(
      '| Project | Funded | Disbursed on ledger | Remaining funds |',
      '|---|---:|---:|---:|',
    );
    for (const s of stmt.onLedgerFunding) {
      out.push(
        `| ${escapeMd(s.project)} | ${s.fundedFormatted} | ${s.paidOnLedgerFormatted} | ${s.remainingFundsFormatted} |`,
      );
    }
    out.push('');
  }

  out.push('## Budget execution by line', '');
  if (stmt.lines.length === 0) {
    out.push('_No budget lines recorded._', '');
  } else {
    out.push(
      '| Project | Line | Chart | Account | Currency | Budget | Paid | Remaining | Utilization |',
      '|---|---|---|---|---|---:|---:|---:|---:|',
    );
    for (const l of stmt.lines) {
      out.push(
        `| ${[l.project, l.line, l.chart, l.account, l.currency].map(escapeMd).join(' | ')} | ${l.budgetFormatted} | ${l.paidFormatted} | ${l.remainingFormatted} | ${l.utilizationPct} |`,
      );
    }
    out.push('');
  }

  out.push('## Itemized expenditures', '');
  if (stmt.expenditures.length === 0) {
    out.push('_No expenditures recorded._', '');
  } else {
    out.push(
      '| Type | Proposal | Project | Line | Account | Currency | Amount | Receipt SHA-256 | Dual-signed |',
      '|---|---:|---|---|---|---|---:|---|---|',
    );
    for (const e of stmt.expenditures) {
      out.push(
        `| ${escapeMd(e.type)} | ${escapeMd(e.proposal_id)} | ${escapeMd(e.project)} | ${escapeMd(e.line)} | ${escapeMd(`${e.chart}:${e.account}`)} | ${escapeMd(e.currency)} | ${e.amountFormatted} | \`${escapeMd(e.receipt_hash)}\` | ${e.distinctSigners ? 'YES' : 'NO'} |`,
      );
    }
    out.push('');
  }

  return out.join('\n');
}

/**
 * Exports the donor statement's itemized expenditures as RFC 4180 CSV.
 */
export function formatDonorStatementCsv(stmt) {
  const cols = [
    'type',
    'proposal_id',
    'project',
    'source',
    'line',
    'chart',
    'account',
    'currency',
    'amount',
    'amountFormatted',
    'receipt_hash',
    'proposer',
    'approver',
    'to',
  ];
  const rows = (stmt.expenditures ?? []).map((item) =>
    cols.map((c) => escapeCsv(item[c])).join(','),
  );
  return `${[cols.join(','), ...rows].join('\n')}\n`;
}
