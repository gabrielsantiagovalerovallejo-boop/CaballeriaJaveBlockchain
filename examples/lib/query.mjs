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
  const minAmount = criteria.minAmount !== undefined ? BigInt(criteria.minAmount) : null;
  const maxAmount = criteria.maxAmount !== undefined ? BigInt(criteria.maxAmount) : null;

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

    if (criteria.minLedger !== undefined) {
      if (!Number.isInteger(evt.ledger) || evt.ledger < criteria.minLedger) return false;
    }
    if (criteria.maxLedger !== undefined) {
      if (!Number.isInteger(evt.ledger) || evt.ledger > criteria.maxLedger) return false;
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
