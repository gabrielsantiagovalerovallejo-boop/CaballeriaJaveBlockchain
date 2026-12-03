import { PROOF_OF_SPEND_EVENTS } from './proof-of-spend.mjs';
import { CHART_REGISTRY } from './report.mjs';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_LOOKUP = new Map([...BASE32_ALPHABET].map((ch, idx) => [ch, idx]));

const STRKEY_VERSIONS = Object.freeze({
  G: 6 << 3, // Ed25519 public key (48)
  C: 2 << 3, // Soroban contract ID (16)
});

const HEX_SHA256_RE = /^[0-9a-fA-F]{64}$/;
const ZERO_HASH = '0'.repeat(64);
const POSITIVE_INT_STR_RE = /^[1-9][0-9]*$/;
const NON_NEGATIVE_INT_STR_RE = /^[0-9]+$/;

export const PROPOSAL_KINDS = Object.freeze([
  'budget',
  'expense',
  'pay',
  'add_mbr',
  'rm_mbr',
  'upgrade',
]);

export const MEMBER_ROLES = Object.freeze(['Admin', 'Approver', 'Operator']);

/**
 * Computes CRC-16/XMODEM checksum used by Stellar StrKey addresses (SEP-23).
 */
export function crc16Xmodem(bytes) {
  let crc = 0x0000;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc;
}

function decodeBase32NoPad(str) {
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < str.length; i += 1) {
    const idx = BASE32_LOOKUP.get(str[i]);
    if (idx === undefined) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 0xff);
    }
  }
  if (bits > 0 && (value & ((1 << bits) - 1)) !== 0) {
    return null;
  }
  return Uint8Array.from(out);
}

/**
 * Validates a Stellar StrKey account (`G...`) or contract (`C...`) address
 * including Base32 decoding, version byte check, and CRC-16/XMODEM checksum.
 */
export function isValidStellarStrKey(value, expectedPrefix = null) {
  if (typeof value !== 'string' || value.length !== 56) {
    return false;
  }
  const prefix = value[0];
  if (expectedPrefix && prefix !== expectedPrefix) {
    return false;
  }
  const expectedVersion = STRKEY_VERSIONS[prefix];
  if (expectedVersion === undefined) {
    return false;
  }
  const raw = decodeBase32NoPad(value);
  if (!raw || raw.length !== 35) {
    return false;
  }
  if (raw[0] !== expectedVersion) {
    return false;
  }
  const payload = raw.subarray(0, 33);
  const expectedCrc = raw[33] | (raw[34] << 8);
  return crc16Xmodem(payload) === expectedCrc;
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isPositiveFixed7(v) {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v >= 1;
  if (typeof v === 'string') return POSITIVE_INT_STR_RE.test(v);
  return false;
}

function isNonNegativeFixed7(v) {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v >= 0;
  if (typeof v === 'string') return NON_NEGATIVE_INT_STR_RE.test(v);
  return false;
}

function isPositiveInt(v) {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 1;
}

function isSha256(v, { allowZero = true } = {}) {
  if (typeof v !== 'string' || !HEX_SHA256_RE.test(v)) return false;
  if (!allowZero && v.toLowerCase() === ZERO_HASH) return false;
  return true;
}

const EVENT_SPECS = Object.freeze({
  budget_set: {
    required: ['project', 'line', 'source', 'chart', 'account', 'currency', 'budget'],
    strings: ['project', 'line', 'source', 'account', 'currency'],
    positiveFixed7: ['budget'],
    positiveInts: ['proposal_id'],
    charts: ['chart'],
    addresses: ['proposer', 'approver'],
  },
  project_funded: {
    required: ['project', 'source', 'from', 'amount'],
    strings: ['project', 'source'],
    positiveFixed7: ['amount'],
    nonNegativeFixed7: ['funds'],
    addresses: ['from'],
  },
  expense_recorded: {
    required: [
      'project',
      'line',
      'source',
      'amount',
      'chart',
      'account',
      'receipt_hash',
      'proposer',
      'approver',
    ],
    strings: ['project', 'line', 'source', 'account', 'currency'],
    positiveFixed7: ['amount', 'line_budget'],
    nonNegativeFixed7: ['line_paid'],
    positiveInts: ['proposal_id'],
    charts: ['chart'],
    nonZeroHashes: ['receipt_hash'],
    hashes: ['payment_ref', 'payee_ref'],
    addresses: ['proposer', 'approver'],
  },
  payment_executed: {
    required: [
      'project',
      'line',
      'source',
      'to',
      'amount',
      'chart',
      'account',
      'receipt_hash',
      'proposer',
      'approver',
    ],
    strings: ['project', 'line', 'source', 'account', 'currency'],
    positiveFixed7: ['amount', 'line_budget'],
    nonNegativeFixed7: ['line_paid', 'source_funds'],
    positiveInts: ['proposal_id'],
    charts: ['chart'],
    nonZeroHashes: ['receipt_hash'],
    hashes: ['reference'],
    addresses: ['to', 'proposer', 'approver'],
  },
  proposal_created: {
    required: ['id', 'proposer', 'kind'],
    positiveInts: ['id'],
    kinds: ['kind'],
    addresses: ['proposer'],
  },
  proposal_executed: {
    required: ['id', 'kind', 'proposer', 'approver'],
    positiveInts: ['id'],
    kinds: ['kind'],
    addresses: ['proposer', 'approver'],
  },
  proposal_rejected: {
    required: ['id', 'rejected_by'],
    positiveInts: ['id'],
    addresses: ['rejected_by'],
  },
  member_added: {
    required: ['member', 'role'],
    roles: ['role'],
    addresses: ['member'],
  },
  member_removed: {
    required: ['member'],
    addresses: ['member'],
  },
  contract_upgraded: {
    required: ['proposal_id', 'wasm_hash', 'proposer', 'approver'],
    positiveInts: ['proposal_id'],
    nonZeroHashes: ['wasm_hash'],
    addresses: ['proposer', 'approver'],
  },
});

/**
 * Validates a single Proof of Spend event object against the `proof-of-spend/1`
 * JSON Schema contract and Stellar StrKey CRC-16 address checksums.
 */
export function validateEventSchema(evt, index = 0, { strictAddresses = true } = {}) {
  const errors = [];
  const push = (field, code, message) => {
    errors.push({ index, field, code, message });
  };

  if (!evt || typeof evt !== 'object' || Array.isArray(evt)) {
    push('$', 'invalid_event', 'Event entry must be a JSON object.');
    return errors;
  }

  if (typeof evt.type !== 'string' || !PROOF_OF_SPEND_EVENTS.includes(evt.type)) {
    push('type', 'unknown_event_type', `Unsupported Proof of Spend event type "${String(evt.type)}".`);
    return errors;
  }

  const spec = EVENT_SPECS[evt.type];

  for (const reqField of spec.required ?? []) {
    if (evt[reqField] === undefined || evt[reqField] === null) {
      push(reqField, 'missing_required', `${evt.type} is missing required field "${reqField}".`);
    }
  }

  for (const field of spec.strings ?? []) {
    if (evt[field] !== undefined && !isNonEmptyString(evt[field])) {
      push(field, 'invalid_string', `${evt.type}.${field} must be a non-empty string.`);
    }
  }

  for (const field of spec.positiveFixed7 ?? []) {
    if (evt[field] !== undefined && !isPositiveFixed7(evt[field])) {
      push(field, 'invalid_positive_amount', `${evt.type}.${field} must be a positive integer or base-10 string.`);
    }
  }

  for (const field of spec.nonNegativeFixed7 ?? []) {
    if (evt[field] !== undefined && !isNonNegativeFixed7(evt[field])) {
      push(field, 'invalid_non_negative_amount', `${evt.type}.${field} must be a non-negative integer or base-10 string.`);
    }
  }

  for (const field of spec.positiveInts ?? []) {
    if (evt[field] !== undefined && !isPositiveInt(evt[field])) {
      push(field, 'invalid_positive_int', `${evt.type}.${field} must be a positive safe integer.`);
    }
  }

  if (evt.ledger !== undefined && !isPositiveInt(evt.ledger)) {
    push('ledger', 'invalid_ledger', `${evt.type}.ledger must be a positive safe integer.`);
  }

  for (const field of spec.charts ?? []) {
    if (
      evt[field] !== undefined &&
      (typeof evt[field] !== 'string' || !Object.prototype.hasOwnProperty.call(CHART_REGISTRY, evt[field]))
    ) {
      push(field, 'invalid_chart', `${evt.type}.${field} ("${String(evt[field])}") is not a registered chart code.`);
    }
  }

  for (const field of spec.nonZeroHashes ?? []) {
    if (evt[field] !== undefined && !isSha256(evt[field], { allowZero: false })) {
      push(field, 'invalid_sha256', `${evt.type}.${field} must be a non-zero 64-character hex SHA-256 digest.`);
    }
  }

  for (const field of spec.hashes ?? []) {
    if (evt[field] !== undefined && !isSha256(evt[field], { allowZero: true })) {
      push(field, 'invalid_sha256', `${evt.type}.${field} must be a 64-character hex SHA-256 digest.`);
    }
  }

  for (const field of spec.kinds ?? []) {
    if (evt[field] !== undefined && !PROPOSAL_KINDS.includes(evt[field])) {
      push(field, 'invalid_proposal_kind', `${evt.type}.${field} must be one of: ${PROPOSAL_KINDS.join(', ')}.`);
    }
  }

  for (const field of spec.roles ?? []) {
    if (evt[field] !== undefined && !MEMBER_ROLES.includes(evt[field])) {
      push(field, 'invalid_role', `${evt.type}.${field} must be one of: ${MEMBER_ROLES.join(', ')}.`);
    }
  }

  for (const field of spec.addresses ?? []) {
    if (evt[field] !== undefined) {
      if (!isNonEmptyString(evt[field])) {
        push(field, 'invalid_address', `${evt.type}.${field} must be a non-empty Stellar address.`);
      } else if (strictAddresses && !isValidStellarStrKey(evt[field])) {
        push(
          field,
          'invalid_strkey',
          `${evt.type}.${field} ("${evt[field]}") is not a valid Stellar StrKey (G... or C...) address.`,
        );
      }
    }
  }

  return errors;
}

/**
 * Validates an entire Proof of Spend event array against the `proof-of-spend/1`
 * structural schema and StrKey checksum rules.
 */
export function validateEventStream(events, { strictAddresses = true } = {}) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }

  const errors = [];
  const countsByType = Object.create(null);

  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i];
    if (evt && typeof evt === 'object' && typeof evt.type === 'string') {
      countsByType[evt.type] = (countsByType[evt.type] ?? 0) + 1;
    }
    errors.push(...validateEventSchema(evt, i, { strictAddresses }));
  }

  return {
    ok: errors.length === 0,
    checkedEvents: events.length,
    countsByType: { ...countsByType },
    errors,
  };
}
