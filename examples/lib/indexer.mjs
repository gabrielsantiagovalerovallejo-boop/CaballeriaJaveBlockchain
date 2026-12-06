import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, truncateSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

import { PROOF_OF_SPEND_EVENTS, fetchProofOfSpendEvents } from './proof-of-spend.mjs';
import { decodeSorobanEvent } from './xdr.mjs';

const MAX_SEEN_IDS = 10_000;

/** Flushes file contents to storage before dependent state advances. */
function syncFile(filePath) {
  const fd = openSync(filePath, 'r+');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

/**
 * Binds a checkpoint to the exact RPC endpoint, contract and event filter.
 * The endpoint is hashed so credentials embedded in its URL are never persisted.
 */
export function createIndexerQueryFingerprint({ rpcUrl, contractId, eventNames }) {
  if (typeof rpcUrl !== 'string' || rpcUrl.trim() === '' ||
      typeof contractId !== 'string' || contractId.trim() === '' ||
      !Array.isArray(eventNames) || eventNames.length === 0) {
    throw new Error('A valid rpcUrl, contractId and non-empty eventNames array are required to fingerprint an indexer query.');
  }
  const scope = JSON.stringify({
    rpcUrl,
    contractId,
    eventNames: [...new Set(eventNames)].sort(),
  });
  return createHash('sha256').update(scope).digest('hex');
}

/**
 * Acquires an exclusive lock for the durable indexer output.
 * Existing locks are never removed automatically. This avoids races while
 * reclaiming stale files; operators must verify and remove abandoned locks.
 */
function acquireIndexerLock(targetPath) {
  if (!targetPath) return () => {};
  const lockPath = resolve(targetPath) + '.lock';
  const token = randomUUID();
  const owner = { pid: process.pid, token, startedAt: new Date().toISOString() };
  mkdirSync(dirname(lockPath), { recursive: true });
  const createLock = () => writeFileSync(lockPath, JSON.stringify(owner) + '\n', { flag: 'wx', mode: 0o600 });
  try {
    createLock();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    let existing;
    try { existing = JSON.parse(readFileSync(lockPath, 'utf8')); }
    catch { throw new Error('Indexer lock ' + lockPath + ' is unreadable; inspect it manually before removal.'); }
    if (!existing || !Number.isSafeInteger(existing.pid) || existing.pid <= 0 || typeof existing.token !== 'string') {
      throw new Error('Indexer lock ' + lockPath + ' is malformed; inspect it manually before removal.');
    }
    throw new Error('Another indexer is already running: lock ' + lockPath + ' already exists (recorded PID ' + existing.pid + '). Verify that no indexer is running, then remove the lock manually if it is stale.');
  }
  return () => {
    try {
      const current = JSON.parse(readFileSync(lockPath, 'utf8'));
      if (current.token === token) unlinkSync(lockPath);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  };
}


/**
 * Locks every durable path in a stable order to avoid deadlocks when runs
 * share either the JSONL output or checkpoint independently.
 */
function canonicalizeLockTarget(targetPath) {
  const absolutePath = resolve(targetPath);
  mkdirSync(dirname(absolutePath), { recursive: true });
  try {
    return realpathSync(absolutePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return resolve(realpathSync(dirname(absolutePath)), basename(absolutePath));
  }
}

function acquireIndexerLocks(targetPaths) {
  const releases = [];
  try {
    for (const targetPath of [...new Set(targetPaths.filter(Boolean).map(canonicalizeLockTarget))].sort()) {
      releases.push(acquireIndexerLock(targetPath));
    }
  } catch (error) {
    for (const release of releases.reverse()) release();
    throw error;
  }
  return () => {
    let firstError;
    for (const release of releases.reverse()) {
      try { release(); } catch (error) { firstError ??= error; }
    }
    if (firstError) throw firstError;
  };
}

/**
 * Loads a persisted indexer checkpoint or returns a clean initial state.
 */
export function loadCheckpoint(checkpointPath) {
  if (!checkpointPath || !existsSync(checkpointPath)) {
    return { lastLedger: null, seenIds: [], updatedAt: null, queryFingerprint: null };
  }
  const raw = JSON.parse(readFileSync(checkpointPath, 'utf8'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Invalid checkpoint JSON at "${checkpointPath}": expected an object.`);
  }
  if (raw.lastLedger !== null && (!Number.isSafeInteger(raw.lastLedger) || raw.lastLedger <= 0)) {
    throw new Error(`Invalid checkpoint JSON at "${checkpointPath}": lastLedger must be null or a positive safe integer.`);
  }
  if (!Array.isArray(raw.seenIds) || raw.seenIds.some((id) => typeof id !== 'string' || id.trim() === '')) {
    throw new Error(`Invalid checkpoint JSON at "${checkpointPath}": seenIds must be an array of non-empty strings.`);
  }
  if (raw.updatedAt !== null && typeof raw.updatedAt !== 'string') {
    throw new Error(`Invalid checkpoint JSON at "${checkpointPath}": updatedAt must be a string or null.`);
  }
  if (raw.queryFingerprint !== undefined &&
      (typeof raw.queryFingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(raw.queryFingerprint))) {
    throw new Error(`Invalid checkpoint JSON at "${checkpointPath}": queryFingerprint must be a SHA-256 hex digest.`);
  }
  return {
    lastLedger: raw.lastLedger,
    seenIds: raw.seenIds,
    updatedAt: raw.updatedAt,
    queryFingerprint: raw.queryFingerprint ?? null,
  };
}

/**
 * Atomically persists the indexer checkpoint to disk.
 */
export function saveCheckpoint(checkpointPath, checkpoint) {
  mkdirSync(dirname(checkpointPath), { recursive: true });
  const tmpPath = `${checkpointPath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmpPath, `${JSON.stringify(checkpoint, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    syncFile(tmpPath);
    renameSync(tmpPath, checkpointPath);
  } finally {
    try { unlinkSync(tmpPath); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}

/**
 * Reconciles deduplication state with the durable JSONL output.
 * A crash after appending records but before saving the checkpoint must not
 * cause those records to be appended again on the next run.
 */
function loadOutputSeenIds(outputPath) {
  if (!outputPath || !existsSync(outputPath)) return new Set();

  const fd = openSync(outputPath, 'r');
  const buffer = Buffer.allocUnsafe(64 * 1024);
  const seenIds = new Set();
  let pending = Buffer.alloc(0);
  let bytesRead;
  let offset = 0;
  let lastNewlineOffset = 0;
  let lineNumber = 0;

  const decodeLine = (bytes, number) => {
    const line = bytes.toString('utf8');
    if (!Buffer.from(line, 'utf8').equals(bytes)) {
      throw new Error('Invalid UTF-8 in JSONL record at ' + outputPath + ':' + number + '.');
    }
    return line;
  };

  const addRecord = (line, number) => {
    if (line === '') return;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      throw new Error('Invalid JSONL record at ' + outputPath + ':' + number + '.');
    }
    if (!record || typeof record !== 'object' || Array.isArray(record) ||
        typeof record.eventId !== 'string' || record.eventId.trim() === '') {
      throw new Error('Invalid JSONL record at ' + outputPath + ':' + number + ': expected an object with a non-empty eventId.');
    }
    seenIds.add(record.eventId);
  };

  try {
    while ((bytesRead = readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      const chunk = pending.length === 0
        ? buffer.subarray(0, bytesRead)
        : Buffer.concat([pending, buffer.subarray(0, bytesRead)]);
      let lineStart = 0;
      for (let i = 0; i < chunk.length; i += 1) {
        if (chunk[i] !== 0x0a) continue;
        lineNumber += 1;
        addRecord(decodeLine(chunk.subarray(lineStart, i), lineNumber), lineNumber);
        lastNewlineOffset = offset + i - pending.length + 1;
        lineStart = i + 1;
      }
      pending = Buffer.from(chunk.subarray(lineStart));
      offset += bytesRead;
    }
  } finally {
    closeSync(fd);
  }

  if (pending.length > 0) {
    const trailingLineNumber = lineNumber + 1;
    let trailingText;
    try {
      trailingText = decodeLine(pending, trailingLineNumber);
      JSON.parse(trailingText);
    } catch {
      // Discard only the incomplete final record; all newline-terminated records remain durable.
      truncateSync(outputPath, lastNewlineOffset);
      syncFile(outputPath);
      return seenIds;
    }
    addRecord(trailingText, trailingLineNumber);
    appendFileSync(outputPath, '\n', 'utf8');
    syncFile(outputPath);
  }
  return seenIds;
}

/**
 * Appends decoded event records as NDJSON/JSONL lines.
 */
export function appendJsonl(outputPath, records) {
  if (records.length === 0) return;
  mkdirSync(dirname(outputPath), { recursive: true });
  const payload = `${records.map((r) => JSON.stringify(r)).join('\n')}\n`;
  appendFileSync(outputPath, payload, 'utf8');
  syncFile(outputPath);
}

function eventFingerprint(rpcEvent) {
  if (rpcEvent.id !== undefined && rpcEvent.id !== null) {
    if (typeof rpcEvent.id !== 'string' || rpcEvent.id.trim() === '') {
      throw new Error('Soroban RPC event id must be a non-empty string when provided.');
    }
    return rpcEvent.id;
  }

  // Ledger + transaction + type + proposal ID is not unique when one transaction
  // emits multiple events of the same type. Hash the complete RPC event identity.
  const identity = JSON.stringify({
    ledger: rpcEvent.ledger ?? null,
    txHash: rpcEvent.txHash ?? null,
    contractId: rpcEvent.contractId ?? null,
    topic: rpcEvent.topic,
    value: rpcEvent.value,
  });
  return `sha256:${createHash('sha256').update(identity).digest('hex')}`;
}

/**
 * Resumable, idempotent read-only reference indexer for Proof of Spend events.
 * Queries Soroban RPC across selected event types, decodes XDR payloads,
 * deduplicates against the checkpoint, appends new records to JSONL, and updates the cursor.
 */
export async function syncProofOfSpendEvents({
  rpcUrl,
  contractId,
  eventNames = PROOF_OF_SPEND_EVENTS,
  checkpointPath,
  outputPath,
  startLedger,
  limit = 100,
  lookbackLedgers = 17_280,
  fetchImpl = globalThis.fetch,
}) {
  if (!Array.isArray(eventNames) || eventNames.length === 0) {
    throw new Error('eventNames must be a non-empty array of Proof of Spend event types.');
  }
  const uniqueEventNames = [...new Set(eventNames)];
  for (const eventName of uniqueEventNames) {
    if (!PROOF_OF_SPEND_EVENTS.includes(eventName)) {
      throw new Error(`Unsupported Proof of Spend event "${eventName}".`);
    }
  }

  if (outputPath && checkpointPath &&
      canonicalizeLockTarget(outputPath) === canonicalizeLockTarget(checkpointPath)) {
    throw new Error('Indexer outputPath and checkpointPath must refer to different files.');
  }
  const releaseLock = acquireIndexerLocks([outputPath, checkpointPath]);
  try {
    const checkpoint = loadCheckpoint(checkpointPath);
    const queryFingerprint = createIndexerQueryFingerprint({ rpcUrl, contractId, eventNames: uniqueEventNames });
    if (checkpoint.queryFingerprint && checkpoint.queryFingerprint !== queryFingerprint) {
      throw new Error('Indexer checkpoint belongs to a different RPC endpoint, contract or event filter. Use a separate output and checkpoint path for this query.');
    }
    const hasUnscopedState = !checkpoint.queryFingerprint && (
      checkpoint.lastLedger !== null ||
      checkpoint.seenIds.length > 0 ||
      (outputPath && existsSync(outputPath))
    );
    if (hasUnscopedState) {
      if (startLedger === undefined) {
        throw new Error('Legacy indexer state has no query fingerprint. Re-run with an explicit --start-ledger and a fresh output file, or use fresh output and checkpoint paths.');
      }
      if (outputPath && existsSync(outputPath)) {
        throw new Error('Legacy indexer state cannot safely reuse an existing JSONL output without a query fingerprint. Use a fresh output file and an explicit --start-ledger.');
      }
    }
    const resumeLedger = checkpoint.queryFingerprint === queryFingerprint ? checkpoint.lastLedger : null;
    // IDs from an unscoped legacy checkpoint cannot safely deduplicate another query.
    const seen = new Set(checkpoint.queryFingerprint === queryFingerprint ? checkpoint.seenIds : []);
    for (const eventId of loadOutputSeenIds(outputPath)) seen.add(eventId);
    let effectiveStart =
      startLedger ?? (resumeLedger !== null ? resumeLedger + 1 : undefined);

    const collected = [];
    // Every event filter must be queried through the same safe ledger watermark.
    // The minimum RPC watermark prevents a later filter's newer snapshot from
    // advancing the shared checkpoint past ledgers not yet scanned by earlier filters.
    let safeLedger = null;
  
    for (const eventName of uniqueEventNames) {
      let cursor;
      let firstPage = true;
      const pageCursors = new Set();
      while (true) {
        const res = await fetchProofOfSpendEvents({
          rpcUrl,
          contractId,
          startLedger: firstPage ? effectiveStart : undefined,
          cursor,
          eventName,
          limit,
          lookbackLedgers,
          fetchImpl,
        });
        // When no cursor is supplied, the helper may resolve the initial
        // lookback from getLatestLedger. Reuse that exact start for every filter.
        if (effectiveStart === undefined && res.startLedger !== undefined) {
          effectiveStart = res.startLedger;
        }
        safeLedger = safeLedger === null
          ? res.latestLedger
          : Math.min(safeLedger, res.latestLedger);
        for (const rawEvt of res.events) {
          const decoded = decodeSorobanEvent(rawEvt);
          const fp = eventFingerprint(rawEvt);
          if (seen.has(fp)) continue;
          seen.add(fp);
          collected.push({
            ...decoded,
            eventId: fp,
          });
        }
        firstPage = false;
        if (!res.cursor) break;
        if (pageCursors.has(res.cursor)) {
          throw new Error(`Soroban RPC repeated an event pagination cursor for "${eventName}".`);
        }
        pageCursors.add(res.cursor);
        cursor = res.cursor;
      }
    }
  
    collected.sort((a, b) => {
      const ledgerDiff = (a.ledger ?? 0) - (b.ledger ?? 0);
      if (ledgerDiff !== 0) return ledgerDiff;
      return String(a.eventId).localeCompare(String(b.eventId));
    });
  
    if (outputPath) {
      appendJsonl(outputPath, collected);
    }
  
    const boundedSeen = [...seen].slice(-MAX_SEEN_IDS);
    const nextCheckpoint = {
      lastLedger: Math.max(resumeLedger ?? 0, safeLedger ?? 0) || null,
      seenIds: boundedSeen,
      updatedAt: new Date().toISOString(),
      queryFingerprint,
    };
  
    if (checkpointPath) {
      saveCheckpoint(checkpointPath, nextCheckpoint);
    }
  
    return {
      indexedCount: collected.length,
      totalSeen: boundedSeen.length,
      lastLedger: nextCheckpoint.lastLedger,
      events: collected,
    };
  
  } finally {
    releaseLock();
  }
}
