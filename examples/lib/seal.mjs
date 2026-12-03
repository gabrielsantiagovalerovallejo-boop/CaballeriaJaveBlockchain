import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { hashFile } from './proof-of-spend.mjs';

export const BUNDLE_MANIFEST_SCHEMA = 'proof-of-spend-bundle/1';

function walkFiles(dir) {
  const files = [];
  const walk = (cur) => {
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files.push(full);
      }
    }
  };
  walk(dir);
  return files;
}

function computeBundleHash(eventsEntry, receiptEntries) {
  const canonical = JSON.stringify({
    schema: BUNDLE_MANIFEST_SCHEMA,
    events: { path: eventsEntry.path, sha256: eventsEntry.sha256, bytes: eventsEntry.bytes },
    receipts: receiptEntries.map((r) => ({ path: r.path, sha256: r.sha256, bytes: r.bytes })),
  });
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/**
 * Produces a deterministic, tamper-evident SHA-256 manifest sealing an events file
 * and every supporting document under `receiptsDir`.
 */
export function createBundleManifest({ baseDir, eventsPath, receiptsDir }) {
  const root = resolve(baseDir);
  const absEvents = resolve(eventsPath);
  const absReceipts = resolve(receiptsDir);

  const eventsEntry = {
    path: relative(root, absEvents).replace(/\\/g, '/'),
    sha256: hashFile(absEvents),
    bytes: statSync(absEvents).size,
  };

  const receiptFiles = walkFiles(absReceipts)
    .map((absFile) => ({
      path: relative(root, absFile).replace(/\\/g, '/'),
      sha256: hashFile(absFile),
      bytes: statSync(absFile).size,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));

  const bundleHash = computeBundleHash(eventsEntry, receiptFiles);

  return {
    schema: BUNDLE_MANIFEST_SCHEMA,
    bundleHash,
    events: eventsEntry,
    receiptsDir: relative(root, absReceipts).replace(/\\/g, '/'),
    receipts: receiptFiles,
  };
}

/**
 * Verifies a sealed bundle manifest against the files on disk: detects tampered
 * manifest root hashes, modified or missing files, and unexpected extra files.
 */
export function verifyBundleManifest(manifestPath) {
  const absManifest = resolve(manifestPath);
  const baseDir = dirname(absManifest);
  const manifest = JSON.parse(readFileSync(absManifest, 'utf8'));
  const errors = [];

  if (manifest.schema !== BUNDLE_MANIFEST_SCHEMA) {
    errors.push(`Unsupported bundle schema "${manifest.schema}".`);
  }

  const expectedRoot = computeBundleHash(manifest.events, manifest.receipts ?? []);
  if (manifest.bundleHash !== expectedRoot) {
    errors.push('Manifest bundleHash does not match canonical entries.');
  }

  const checkFileEntry = (entry, label) => {
    const abs = resolve(baseDir, entry.path);
    if (!existsSync(abs)) {
      errors.push(`Missing ${label} file: ${entry.path}`);
      return;
    }
    const actualHash = hashFile(abs);
    if (actualHash !== entry.sha256) {
      errors.push(`Modified ${label} file: ${entry.path}`);
    }
  };

  checkFileEntry(manifest.events, 'events');
  for (const r of manifest.receipts ?? []) {
    checkFileEntry(r, 'receipt');
  }

  if (manifest.receiptsDir) {
    const absReceipts = resolve(baseDir, manifest.receiptsDir);
    if (existsSync(absReceipts)) {
      const expectedPaths = new Set((manifest.receipts ?? []).map((r) => r.path));
      for (const absFile of walkFiles(absReceipts)) {
        const rel = relative(baseDir, absFile).replace(/\\/g, '/');
        if (!expectedPaths.has(rel)) {
          errors.push(`Unexpected unsealed file in receipts directory: ${rel}`);
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    bundleHash: manifest.bundleHash,
    checkedReceipts: (manifest.receipts ?? []).length,
    errors,
  };
}
