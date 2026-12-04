import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { verifyProofOfSpendInvariants } from './invariants.mjs';
import { hashFile } from './proof-of-spend.mjs';
import { buildProofOfSpendReport } from './report.mjs';

function indexReceiptFiles(rootDir) {
  const byHash = new Map();

  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const digest = hashFile(fullPath);
        if (!byHash.has(digest)) {
          byHash.set(digest, relative(rootDir, fullPath).replace(/\\/g, '/'));
        }
      }
    }
  };

  walk(rootDir);
  return byHash;
}

/**
 * Audits a Proof of Spend bundle consisting of exported events and a directory of
 * supporting documents: checks every receipt_hash against actual files on disk,
 * verifies all section 6 invariants, and detects running-total discrepancies.
 */
export function verifyAuditBundle({ events, receiptsDir }) {
  const invariants = verifyProofOfSpendInvariants(events);
  const report = buildProofOfSpendReport(events);
  const indexedFiles = indexReceiptFiles(receiptsDir);

  const matchedReceipts = [];
  const missingReceipts = [];

  for (const evt of events) {
    if (evt?.type !== 'expense_recorded' && evt?.type !== 'payment_executed') {
      continue;
    }
    const normalized = typeof evt.receipt_hash === 'string'
      ? evt.receipt_hash.trim().toLowerCase().replace(/^0x/, '')
      : '';
    const matchedFile = indexedFiles.get(normalized);
    if (matchedFile) {
      matchedReceipts.push({
        proposal_id: evt.proposal_id ?? null,
        receipt_hash: normalized,
        file: matchedFile,
      });
    } else {
      missingReceipts.push({
        proposal_id: evt.proposal_id ?? null,
        receipt_hash: normalized,
      });
    }
  }

  const ok =
    invariants.ok &&
    missingReceipts.length === 0 &&
    report.discrepancies.length === 0 &&
    report.duplicateReceipts.length === 0;

  return {
    ok,
    checkedEvents: events.length,
    indexedFiles: indexedFiles.size,
    matchedReceipts,
    missingReceipts,
    duplicateReceipts: report.duplicateReceipts,
    invariants,
    discrepancies: report.discrepancies,
    unknownCharts: report.unknownCharts,
  };
}
