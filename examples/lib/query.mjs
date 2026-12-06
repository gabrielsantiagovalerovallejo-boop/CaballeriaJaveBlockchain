function eventAmountBigInt(evt) {
  const raw = evt?.amount ?? evt?.budget;
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'bigint') return raw;
  if (typeof raw === 'number' && Number.isSafeInteger(raw)) return BigInt(raw);
  if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) return BigInt(raw.trim());
  return null;
}

/**
 * Filters a Proof of Spend event array by type, project, source, line, currency,
 * chart, signer address, ledger range, and exact BigInt amount bounds.
 */
export function filterProofOfSpendEvents(events, criteria = {}) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }

  const types = Array.isArray(criteria.types) && criteria.types.length > 0
    ? new Set(criteria.types)
    : null;
  const parseAmountBound = (value, name) => {
    try {
      if (typeof value === 'bigint') return value;
      if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
      if (typeof value === 'string' && /^-?\\d+$/.test(value.trim())) return BigInt(value.trim());
    } catch {
      // Use one stable validation error for malformed amount bounds.
    }
    throw new Error(name + ' must be an integer or integer string.');
  };
  const parseLedgerBound = (value, name) => {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return value;
    if (typeof value === 'string' && /^\\d+$/.test(value.trim())) {
      const parsed = Number(value.trim());
      if (Number.isSafeInteger(parsed)) return parsed;
    }
    throw new Error(name + ' must be a non-negative safe integer.');
  };
  const minAmount = criteria.minAmount !== undefined ? parseAmountBound(criteria.minAmount, 'minAmount') : null;
  const maxAmount = criteria.maxAmount !== undefined ? parseAmountBound(criteria.maxAmount, 'maxAmount') : null;
  const minLedger = criteria.minLedger !== undefined ? parseLedgerBound(criteria.minLedger, 'minLedger') : null;
  const maxLedger = criteria.maxLedger !== undefined ? parseLedgerBound(criteria.maxLedger, 'maxLedger') : null;

  if (minAmount !== null && maxAmount !== null && minAmount > maxAmount) {
    throw new Error('minAmount must not exceed maxAmount.');
  }
  if (minLedger !== null && maxLedger !== null && minLedger > maxLedger) {
    throw new Error('minLedger must not exceed maxLedger.');
  }

  return events.filter((evt) => {
    if (!evt || typeof evt !== 'object') return false;
    if (types && !types.has(evt.type)) return false;
    if (criteria.project && evt.project !== criteria.project) return false;
    if (criteria.source && evt.source !== criteria.source) return false;
    if (criteria.line && evt.line !== criteria.line) return false;
    if (criteria.currency && evt.currency !== criteria.currency) return false;
    if (criteria.chart && evt.chart !== criteria.chart) return false;

    if (criteria.signer) {
      const signers = [evt.proposer, evt.approver, evt.rejected_by, evt.from, evt.to, evt.member];
      if (!signers.includes(criteria.signer)) return false;
    }

    if (minLedger !== null) {
      if (!Number.isSafeInteger(evt.ledger) || evt.ledger < minLedger) return false;
    }
    if (maxLedger !== null) {
      if (!Number.isSafeInteger(evt.ledger) || evt.ledger > maxLedger) return false;
    }

    if (minAmount !== null || maxAmount !== null) {
      const amt = eventAmountBigInt(evt);
      if (amt === null) return false;
      if (minAmount !== null && amt < minAmount) return false;
      if (maxAmount !== null && amt > maxAmount) return false;
    }

    return true;
  });
}

/**
 * Serializes filtered events as JSON or NDJSON/JSONL for piping into other CLIs.
 */
export function serializeEvents(events, format = 'json') {
  if (format === 'jsonl') {
    if (events.length === 0) return '';
    return `${events.map((e) => JSON.stringify(e)).join('\n')}\n`;
  }
  return `${JSON.stringify({ count: events.length, events }, null, 2)}\n`;
}
