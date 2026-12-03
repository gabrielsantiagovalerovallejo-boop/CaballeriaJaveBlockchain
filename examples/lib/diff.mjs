import { buildProofOfSpendReport, formatFixed7 } from './report.mjs';

function lineId(line) {
  return JSON.stringify([line.project, line.source, line.line]);
}

function receiptSet(events) {
  const set = new Set();
  for (const evt of events) {
    if (
      (evt?.type === 'expense_recorded' || evt?.type === 'payment_executed') &&
      typeof evt.receipt_hash === 'string' &&
      evt.receipt_hash.trim() !== ''
    ) {
      set.add(evt.receipt_hash.trim().toLowerCase().replace(/^0x/, ''));
    }
  }
  return set;
}

/**
 * Compares two chronological Proof of Spend event snapshots (baseline vs current)
 * using exact BigInt fixed-point arithmetic and flags retroactive anomalies such as
 * decreased paid totals or disappeared historical receipts.
 */
export function diffProofOfSpendSnapshots(beforeEvents, afterEvents) {
  const beforeReport = buildProofOfSpendReport(beforeEvents);
  const afterReport = buildProofOfSpendReport(afterEvents);

  const beforeLines = new Map(beforeReport.lines.map((l) => [lineId(l), l]));
  const afterLines = new Map(afterReport.lines.map((l) => [lineId(l), l]));

  const addedLines = [];
  const changedLines = [];
  const anomalies = [];

  for (const [id, afterLine] of afterLines.entries()) {
    const prev = beforeLines.get(id);
    if (!prev) {
      addedLines.push(afterLine);
      continue;
    }
    const budgetDelta = BigInt(afterLine.budget) - BigInt(prev.budget);
    const paidDelta = BigInt(afterLine.paid) - BigInt(prev.paid);
    const remainingDelta = BigInt(afterLine.remaining) - BigInt(prev.remaining);

    if (paidDelta < 0n) {
      anomalies.push({
        code: 'paid_decreased',
        project: afterLine.project,
        source: afterLine.source,
        line: afterLine.line,
        beforePaid: prev.paid,
        afterPaid: afterLine.paid,
      });
    }

    if (budgetDelta !== 0n || paidDelta !== 0n) {
      changedLines.push({
        project: afterLine.project,
        source: afterLine.source,
        line: afterLine.line,
        currency: afterLine.currency,
        budgetDelta: budgetDelta.toString(),
        budgetDeltaFormatted: formatFixed7(budgetDelta),
        paidDelta: paidDelta.toString(),
        paidDeltaFormatted: formatFixed7(paidDelta),
        remainingDelta: remainingDelta.toString(),
        remainingDeltaFormatted: formatFixed7(remainingDelta),
      });
    }
  }

  for (const [id, prevLine] of beforeLines.entries()) {
    if (!afterLines.has(id)) {
      anomalies.push({
        code: 'line_disappeared',
        project: prevLine.project,
        source: prevLine.source,
        line: prevLine.line,
      });
    }
  }

  const beforeReceipts = receiptSet(beforeEvents);
  const afterReceipts = receiptSet(afterEvents);
  const newReceipts = [...afterReceipts].filter((h) => !beforeReceipts.has(h)).sort();
  const missingHistoricalReceipts = [...beforeReceipts]
    .filter((h) => !afterReceipts.has(h))
    .sort();

  for (const hash of missingHistoricalReceipts) {
    anomalies.push({
      code: 'historical_receipt_missing',
      receipt_hash: hash,
    });
  }

  return {
    ok: anomalies.length === 0,
    beforeEventCount: beforeEvents.length,
    afterEventCount: afterEvents.length,
    addedLines,
    changedLines,
    newReceipts,
    missingHistoricalReceipts,
    anomalies,
  };
}
