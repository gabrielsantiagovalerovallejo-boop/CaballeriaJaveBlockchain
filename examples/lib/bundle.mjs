import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { verifyProofOfSpendInvariants } from './invariants.mjs';
import { hashFile } from './proof-of-spend.mjs';
import { buildProofOfSpendReport } from './report.mjs';

function indexReceiptFiles(rootDir) {
  const byHash = new Map();
  const files = [];

  const walk = (dir) => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    );
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error('Symbolic links are not allowed in a receipt bundle: ' + fullPath);
      }
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      } else {
        throw new Error('Unsupported file type in receipt bundle: ' + fullPath);
      }
    }
  };

  walk(rootDir);
  files.sort((a, b) =>
    relative(rootDir, a) < relative(rootDir, b) ? -1 : relative(rootDir, a) > relative(rootDir, b) ? 1 : 0,
  );
  for (const file of files) {
    const digest = hashFile(file);
    if (!byHash.has(digest)) {
      byHash.set(digest, relative(rootDir, file).replace(/\\/g, '/'));
    }
  }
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
