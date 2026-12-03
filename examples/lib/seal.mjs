import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { hashFile } from './proof-of-spend.mjs';

export const BUNDLE_MANIFEST_SCHEMA = 'proof-of-spend-bundle/1';

function isWithinDirectory(root, target) {
  const rel = relative(root, target);
  return rel !== '' && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
}

function resolveContainedPath(root, candidate, label) {
  if (typeof candidate !== 'string' || candidate.trim() === '' ||
      isAbsolute(candidate) || candidate.includes('\\') ||
      /^[A-Za-z]:/.test(candidate) ||
      candidate.split('/').some((part) => part === '..' || part === '' || part === '.')) {
    throw new Error('Invalid ' + label + ' path: expected a safe relative path inside the bundle.');
  }
  const abs = resolve(root, candidate);
  if (!isWithinDirectory(root, abs)) {
    throw new Error('Invalid ' + label + ' path: path escapes the bundle directory.');
  }
  const realRoot = realpathSync(root);
  const realTarget = realpathSync(abs);
  if (!isWithinDirectory(realRoot, realTarget)) {
    throw new Error('Invalid ' + label + ' path: resolved path escapes the bundle directory.');
  }
  return abs;
}

function validFileEntry(entry) {
  return entry && typeof entry === 'object' && !Array.isArray(entry) &&
    typeof entry.path === 'string' && typeof entry.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(entry.sha256) &&
    Number.isSafeInteger(entry.bytes) && entry.bytes >= 0;
}

function walkFiles(dir) {
  const files = [];
  const walk = (cur) => {
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      const full = join(cur, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error('Symbolic links are not allowed in a sealed receipts directory: ' + full);
      }
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files.push(full);
      } else {
        throw new Error('Unsupported file type in sealed receipts directory: ' + full);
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
 * and every supporting document under receiptsDir.
 */
export function createBundleManifest({ baseDir, eventsPath, receiptsDir }) {
  const root = realpathSync(resolve(baseDir));
  const eventRel = relative(root, resolve(eventsPath)).replace(/\\/g, '/');
  const receiptsRel = relative(root, resolve(receiptsDir)).replace(/\\/g, '/');
  const absEvents = resolveContainedPath(root, eventRel, 'events');
  const absReceipts = resolveContainedPath(root, receiptsRel, 'receipts directory');

  if (!statSync(absEvents).isFile()) throw new Error('Events path must be a regular file.');
  if (!statSync(absReceipts).isDirectory()) throw new Error('Receipts path must be a directory.');

  const eventsEntry = {
    path: eventRel,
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
    receiptsDir: receiptsRel,
    receipts: receiptFiles,
  };
}

/**
 * Verifies a sealed bundle manifest against files on disk and fails closed on
 * malformed entries or paths that resolve outside the bundle directory.
 */
export function verifyBundleManifest(manifestPath) {
  let manifest;
  let baseDir;
  try {
    const absManifest = realpathSync(resolve(manifestPath));
    baseDir = dirname(absManifest);
    manifest = JSON.parse(readFileSync(absManifest, 'utf8'));
  } catch (err) {
    return {
      ok: false,
      bundleHash: null,
      checkedReceipts: 0,
      errors: ['Unable to read bundle manifest: ' + err.message],
    };
  }

  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ok: false, bundleHash: null, checkedReceipts: 0, errors: ['Manifest must be a JSON object.'] };
  }
  if (manifest.schema !== BUNDLE_MANIFEST_SCHEMA) {
    errors.push('Unsupported bundle schema "' + manifest.schema + '".');
  }
  if (!validFileEntry(manifest.events)) errors.push('Manifest events entry is malformed.');
  if (!Array.isArray(manifest.receipts) || manifest.receipts.some((entry) => !validFileEntry(entry))) {
    errors.push('Manifest receipts must be an array of valid file entries.');
  }
  if (typeof manifest.receiptsDir !== 'string' || manifest.receiptsDir.trim() === '') {
    errors.push('Manifest receiptsDir must be a non-empty relative path.');
  }
  if (typeof manifest.bundleHash !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.bundleHash)) {
    errors.push('Manifest bundleHash must be a 64-character SHA-256 hex digest.');
  }
  if (errors.length > 0) {
    return {
      ok: false,
      bundleHash: typeof manifest.bundleHash === 'string' ? manifest.bundleHash : null,
      checkedReceipts: Array.isArray(manifest.receipts) ? manifest.receipts.length : 0,
      errors,
    };
  }

  const expectedRoot = computeBundleHash(manifest.events, manifest.receipts);
  if (manifest.bundleHash !== expectedRoot) {
    errors.push('Manifest bundleHash does not match canonical entries.');
  }

  const checkFileEntry = (entry, label) => {
    try {
      const abs = resolveContainedPath(baseDir, entry.path, label);
      const stats = statSync(abs);
      if (!stats.isFile()) {
        errors.push('Invalid ' + label + ' file type: ' + entry.path);
        return;
      }
      if (stats.size !== entry.bytes) errors.push('Unexpected ' + label + ' file size: ' + entry.path);
      if (hashFile(abs) !== entry.sha256) errors.push('Modified ' + label + ' file: ' + entry.path);
    } catch (err) {
      errors.push(err.message);
    }
  };

  let absReceipts;
  try {
    absReceipts = resolveContainedPath(baseDir, manifest.receiptsDir, 'receipts directory');
    if (!statSync(absReceipts).isDirectory()) {
      errors.push('Manifest receiptsDir does not identify a directory.');
      absReceipts = null;
    }
  } catch (err) {
    errors.push(err.message);
    absReceipts = null;
  }

  const expectedPaths = new Set();
  for (const receipt of manifest.receipts) {
    if (expectedPaths.has(receipt.path)) {
      errors.push('Duplicate receipt path in manifest: ' + receipt.path);
    }
    expectedPaths.add(receipt.path);
    if (absReceipts) {
      const absReceipt = resolve(baseDir, receipt.path);
      if (!isWithinDirectory(absReceipts, absReceipt)) {
        errors.push('Receipt path is outside the declared receipts directory: ' + receipt.path);
      }
    }
    checkFileEntry(receipt, 'receipt');
  }
  if (expectedPaths.has(manifest.events.path)) {
    errors.push('Events file path must not also appear as a receipt.');
  }
  checkFileEntry(manifest.events, 'events');

  if (absReceipts) {
    try {
      for (const absFile of walkFiles(absReceipts)) {
        const rel = relative(baseDir, absFile).replace(/\\/g, '/');
        if (!expectedPaths.has(rel)) {
          errors.push('Unexpected unsealed file in receipts directory: ' + rel);
        }
      }
    } catch (err) {
      errors.push(err.message);
    }
  }

  return {
    ok: errors.length === 0,
    bundleHash: manifest.bundleHash,
    checkedReceipts: manifest.receipts.length,
    errors,
  };
}
