import { readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { hashFile } from './proof-of-spend.mjs';

function escapeMd(value) {
  return String(value ?? '-')
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/\r\n|\r|\n/g, '<br>');
}

function scanReceiptsDirectory(receiptsDir) {
  const root = resolve(receiptsDir);
  const rootStat = statSync(root);
  if (!rootStat.isDirectory()) {
    throw new Error(`Receipts path is not a directory: ${receiptsDir}`);
  }

  const files = [];
  const walk = (cur) => {
    const entries = readdirSync(cur, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const full = join(cur, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Symbolic links are not allowed in receipts directory: ${full}`);
      }
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const rel = relative(root, full).split(sep).join('/');
        const size = statSync(full).size;
        const sha256 = hashFile(full);
        files.push({ path: rel, bytes: size, sha256 });
      }
    }
  };
  walk(root);
  return files;
}

function formatCoveragePct(matched, total) {
  if (total === 0) return '100.00%';
  return `${((matched / total) * 100).toFixed(2)}%`;
}

/**
 * Maps every `expense_recorded` and `payment_executed` event to supporting files
 * on disk by SHA-256, reporting matched evidence, missing receipts, orphan files,
 * and duplicate-content files.
 */
export function buildEvidenceMatrix(events, receiptsDir) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }
  if (typeof receiptsDir !== 'string' || receiptsDir.trim() === '') {
    throw new Error('receiptsDir must be a non-empty directory path.');
  }

  const files = scanReceiptsDirectory(receiptsDir);
  const filesByHash = new Map();
  for (const file of files) {
    if (!filesByHash.has(file.sha256)) {
      filesByHash.set(file.sha256, []);
    }
    filesByHash.get(file.sha256).push(file);
  }

  const matched = [];
  const missing = [];
  const referencedHashes = new Set();

  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i];
    if (!evt || typeof evt !== 'object') continue;
    if (evt.type !== 'expense_recorded' && evt.type !== 'payment_executed') continue;

    const hash =
      typeof evt.receipt_hash === 'string'
        ? evt.receipt_hash.trim().toLowerCase().replace(/^0x/, '')
        : '';

    const baseRow = {
      index: i,
      type: evt.type,
      proposal_id: evt.proposal_id ?? null,
      project: evt.project ?? null,
      source: evt.source ?? null,
      line: evt.line ?? null,
      receipt_hash: hash || null,
    };

    const hits = hash ? filesByHash.get(hash) : null;
    if (hits && hits.length > 0) {
      referencedHashes.add(hash);
      matched.push({
        ...baseRow,
        files: hits.map((f) => ({ path: f.path, bytes: f.bytes })),
      });
    } else {
      missing.push(baseRow);
    }
  }

  const orphanFiles = files.filter((f) => !referencedHashes.has(f.sha256));
  const duplicateFiles = [...filesByHash.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([sha256, group]) => ({
      sha256,
      paths: group.map((f) => f.path),
    }));

  const totalSpendEvents = matched.length + missing.length;

  return {
    totalSpendEvents,
    totalFiles: files.length,
    matchedCount: matched.length,
    missingCount: missing.length,
    orphanCount: orphanFiles.length,
    duplicateGroupCount: duplicateFiles.length,
    coveragePct: formatCoveragePct(matched.length, totalSpendEvents),
    complete: missing.length === 0 && orphanFiles.length === 0,
    matched,
    missing,
    orphanFiles,
    duplicateFiles,
  };
}

/**
 * Formats an Evidence Coverage Matrix as a Markdown report for auditors.
 */
export function formatEvidenceMatrixMarkdown(matrix) {
  const out = ['# Proof of Spend Evidence Coverage Matrix', ''];
  out.push(`- **Spend events audited:** ${matrix.totalSpendEvents}`);
  out.push(`- **Matched evidence:** ${matrix.matchedCount} (${matrix.coveragePct})`);
  out.push(`- **Missing receipts:** ${matrix.missingCount}`);
  out.push(`- **Orphan files in directory:** ${matrix.orphanCount}`);
  out.push(`- **Duplicate-content file groups:** ${matrix.duplicateGroupCount}`, '');

  out.push('## Matched evidence', '');
  if (matrix.matched.length === 0) {
    out.push('_No matched receipts._', '');
  } else {
    out.push(
      '| Event # | Type | Proposal | Project | Line | Receipt SHA-256 | Supporting file(s) |',
      '|---:|---|---:|---|---|---|---|',
    );
    for (const m of matrix.matched) {
      const fileList = m.files.map((f) => `${f.path} (${f.bytes} B)`).join(', ');
      out.push(
        `| ${m.index} | ${escapeMd(m.type)} | ${escapeMd(m.proposal_id)} | ${escapeMd(m.project)} | ${escapeMd(m.line)} | \`${escapeMd(m.receipt_hash)}\` | ${escapeMd(fileList)} |`,
      );
    }
    out.push('');
  }

  if (matrix.missing.length > 0) {
    out.push('## Missing evidence', '');
    out.push(
      '| Event # | Type | Proposal | Project | Line | Expected SHA-256 |',
      '|---:|---|---:|---|---|---|',
    );
    for (const m of matrix.missing) {
      out.push(
        `| ${m.index} | ${escapeMd(m.type)} | ${escapeMd(m.proposal_id)} | ${escapeMd(m.project)} | ${escapeMd(m.line)} | \`${escapeMd(m.receipt_hash)}\` |`,
      );
    }
    out.push('');
  }

  if (matrix.orphanFiles.length > 0) {
    out.push('## Orphan files (not referenced by any event)', '');
    out.push('| Path | Bytes | SHA-256 |', '|---|---:|---|');
    for (const f of matrix.orphanFiles) {
      out.push(`| ${escapeMd(f.path)} | ${f.bytes} | \`${f.sha256}\` |`);
    }
    out.push('');
  }

  if (matrix.duplicateFiles.length > 0) {
    out.push('## Duplicate-content files', '');
    out.push('| SHA-256 | Paths |', '|---|---|');
    for (const d of matrix.duplicateFiles) {
      out.push(`| \`${d.sha256}\` | ${escapeMd(d.paths.join(', '))} |`);
    }
    out.push('');
  }

  return out.join('\n');
}
