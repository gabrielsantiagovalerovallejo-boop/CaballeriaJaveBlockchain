import { buildProofOfSpendReport, formatFixed7 } from './report.mjs';

/**
 * Aggregates Proof of Spend journal entries into a double-entry Trial Balance per
 * (currency, chart, account) and verifies sum(debits) === sum(credits) per currency.
 */
export function buildTrialBalance(events, { treasuryCurrency = 'USDC' } = {}) {
  const report = buildProofOfSpendReport(events);
  const accounts = new Map();
  const currencyTotals = new Map();

  const post = (currency, chart, account, side, amountBigInt) => {
    const cur = currency || treasuryCurrency;
    const ch = chart || 'TREASURY';
    const key = JSON.stringify([cur, ch, account]);
    if (!accounts.has(key)) {
      accounts.set(key, {
        currency: cur,
        chart: ch,
        account,
        debits: 0n,
        credits: 0n,
        entryCount: 0,
      });
    }
    const acc = accounts.get(key);
    if (side === 'debit') acc.debits += amountBigInt;
    else acc.credits += amountBigInt;
    acc.entryCount += 1;

    if (!currencyTotals.has(cur)) {
      currencyTotals.set(cur, { totalDebits: 0n, totalCredits: 0n });
    }
    const tot = currencyTotals.get(cur);
    if (side === 'debit') tot.totalDebits += amountBigInt;
    else tot.totalCredits += amountBigInt;
  };

  for (const entry of report.journal) {
    const amount = BigInt(entry.amount);
    const currency = entry.currency || treasuryCurrency;
    const debitChart = entry.chart || 'TREASURY';
    const creditChart = entry.event === 'project_funded' ? 'TREASURY' : 'TREASURY';
    post(currency, debitChart, entry.debit, 'debit', amount);
    post(currency, creditChart, entry.credit, 'credit', amount);
  }

  const rows = [...accounts.values()]
    .sort((a, b) =>
      a.currency.localeCompare(b.currency) ||
      a.chart.localeCompare(b.chart) ||
      a.account.localeCompare(b.account),
    )
    .map((acc) => {
      const net = acc.debits - acc.credits;
      return {
        currency: acc.currency,
        chart: acc.chart,
        account: acc.account,
        debits: acc.debits.toString(),
        debitsFormatted: formatFixed7(acc.debits),
        credits: acc.credits.toString(),
        creditsFormatted: formatFixed7(acc.credits),
        netBalance: net.toString(),
        netBalanceFormatted: formatFixed7(net),
        entryCount: acc.entryCount,
      };
    });

  const totals = [...currencyTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, t]) => ({
      currency,
      totalDebits: t.totalDebits.toString(),
      totalDebitsFormatted: formatFixed7(t.totalDebits),
      totalCredits: t.totalCredits.toString(),
      totalCreditsFormatted: formatFixed7(t.totalCredits),
      balanced: t.totalDebits === t.totalCredits,
    }));

  return {
    balanced: totals.every((t) => t.balanced),
    journalEntryCount: report.journal.length,
    accounts: rows,
    totals,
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

/**
 * Formats a Trial Balance as human-readable Markdown tables.
 */
export function formatTrialBalanceMarkdown(tb) {
  const out = ['# Proof of Spend General Ledger Trial Balance', ''];
  out.push(`- **Balanced:** ${tb.balanced ? 'YES' : 'NO'}`);
  out.push(`- **Journal entries:** ${tb.journalEntryCount}`, '');

  if (tb.accounts.length === 0) {
    out.push('_No journal entries recorded._', '');
    return out.join('\n');
  }

  out.push(
    '## Accounts',
    '',
    '| Currency | Chart | Account | Debits | Credits | Net balance | Entries |',
    '|---|---|---|---:|---:|---:|---:|',
  );
  for (const a of tb.accounts) {
    out.push(
      `| ${[a.currency, a.chart, a.account].map(escapeMarkdownTableCell).join(' | ')} | ${a.debitsFormatted} | ${a.creditsFormatted} | ${a.netBalanceFormatted} | ${a.entryCount} |`,
    );
  }
  out.push('', '## Currency totals', '', '| Currency | Total debits | Total credits | Balanced |', '|---|---:|---:|---|');
  for (const t of tb.totals) {
    out.push(`| ${escapeMarkdownTableCell(t.currency)} | ${t.totalDebitsFormatted} | ${t.totalCreditsFormatted} | ${t.balanced ? 'YES' : 'NO'} |`);
  }
  out.push('');
  return out.join('\n');
}
