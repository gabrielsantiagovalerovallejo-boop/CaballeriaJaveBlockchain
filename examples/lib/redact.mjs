import { createHash } from 'node:crypto';

const HEX_SHA256_RE = /^[0-9a-f]{64}$/i;

/**
 * Returns true if the given string is already a 32-byte (64-char hex) SHA-256 hash.
 */
export function isSha256Hex(value) {
  return typeof value === 'string' && HEX_SHA256_RE.test(value.trim());
}

/**
 * Deterministically hashes a human-readable Proof of Spend identifier into a
 * lowercase 64-char SHA-256 hex digest (matching on-chain BytesN<32> identifiers).
 * Already-hashed 64-char hex digests are normalized to lowercase without double-hashing.
 */
export function hashIdentifier(value, salt = '') {
  if (typeof value !== 'string' || value.length === 0) {
    return value;
  }
  if (typeof salt !== 'string') {
    throw new Error('salt must be a string.');
  }
  const trimmed = value.trim();
  if (HEX_SHA256_RE.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return createHash('sha256').update(`${salt}${value}`, 'utf8').digest('hex');
}

/**
 * Privacy-preserving redactor for Proof of Spend event streams.
 *
 * Replaces human-readable `project`, `line`, and `source` identifiers with their
 * deterministic SHA-256 hex digests while preserving all accounting amounts,
 * currencies, charts, accounts, receipt hashes, and signer addresses so downstream
 * invariant checks, reports, and trial balances remain 100% verifiable.
 */
export function redactProofOfSpendEvents(events, { salt = '' } = {}) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }
  if (typeof salt !== 'string') {
    throw new Error('salt must be a string.');
  }

  const projects = Object.create(null);
  const lines = Object.create(null);
  const sources = Object.create(null);
  let redactedCount = 0;

  const redactField = (val, mapObj) => {
    if (typeof val !== 'string' || val.length === 0) {
      return val;
    }
    if (isSha256Hex(val)) {
      return val.trim().toLowerCase();
    }
    const digest = hashIdentifier(val, salt);
    mapObj[val] = digest;
    redactedCount += 1;
    return digest;
  };

  const redactedEvents = events.map((evt, index) => {
    if (!evt || typeof evt !== 'object' || Array.isArray(evt)) {
      throw new Error(`Invalid Proof of Spend event at index ${index}: expected an object.`);
    }
    const copy = { ...evt };
    if (Object.prototype.hasOwnProperty.call(copy, 'project')) {
      copy.project = redactField(copy.project, projects);
    }
    if (Object.prototype.hasOwnProperty.call(copy, 'line')) {
      copy.line = redactField(copy.line, lines);
    }
    if (Object.prototype.hasOwnProperty.call(copy, 'source')) {
      copy.source = redactField(copy.source, sources);
    }
    return copy;
  });

  return {
    events: redactedEvents,
    mapping: {
      projects: { ...projects },
      lines: { ...lines },
      sources: { ...sources },
    },
    redactedCount,
  };
}
