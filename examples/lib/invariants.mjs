import { PROOF_OF_SPEND_EVENTS } from './proof-of-spend.mjs';

const HEX_SHA256_RE = /^[0-9a-f]{64}$/;
const ZERO_HASH = '0'.repeat(64);

function toBigInt(value) {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return BigInt(value.trim());
  return null;
}

function lineKey(evt) {
  return JSON.stringify([evt.project, evt.source, evt.line]);
}

function fundKey(evt) {
  return JSON.stringify([evt.project, evt.source]);
}

function hasIdentifier(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Checks a chronological array of Proof of Spend events against the 8 invariants
 * defined in docs/proof-of-spend.md, section 6.
 */
export function verifyProofOfSpendInvariants(events) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }

  const violations = [];
  const lines = new Map();
  const funds = new Map();
  const usedReceipts = new Map();

  const fail = (index, invariant, code, message) => {
    violations.push({ index, invariant, code, message });
  };

  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i];
    if (!evt || typeof evt !== 'object' || Array.isArray(evt)) {
      fail(i, 0, 'invalid_event', 'Event entry must be an object.');
      continue;
    }

    switch (evt.type) {
      case 'budget_set': {
        if (!hasIdentifier(evt.project) || !hasIdentifier(evt.source) || !hasIdentifier(evt.line)) {
          fail(i, 0, 'missing_identifiers', 'budget_set must specify non-empty project, source and line identifiers.');
          break;
        }
        // Invalid signer combinations must not establish or replace budget state.
        let signersAccepted = true;
        if (!hasIdentifier(evt.proposer) || !hasIdentifier(evt.approver)) {
          fail(i, 1, 'missing_signers', 'budget_set must specify both proposer and approver.');
          signersAccepted = false;
        } else if (evt.proposer === evt.approver) {
          fail(i, 1, 'self_approval', 'budget_set proposer and approver must be distinct.');
          signersAccepted = false;
        }
        // Invariant 8: amount/budget > 0
        const budget = toBigInt(evt.budget);
        if (budget === null || budget <= 0n) {
          fail(i, 8, 'invalid_amount', 'budget_set budget must be greater than zero.');
          break;
        }
        const key = lineKey(evt);
        const existing = lines.get(key);
        // Reject invalid updates without mutating the last valid line state. This
        // keeps later checks anchored to the accepted budget and currency.
        let updateAllowed = signersAccepted;
        if (existing && budget < existing.paid) {
          fail(
            i,
            3,
            'budget_below_paid',
            `Budget (${budget}) cannot be set below already paid amount (${existing.paid}) for ${key}.`,
          );
          updateAllowed = false;
        }
        if (existing && existing.paid > 0n && existing.currency && evt.currency && existing.currency !== evt.currency) {
          fail(
            i,
            6,
            'currency_changed_after_spend',
            `Currency cannot change from ${existing.currency} to ${evt.currency} after spending on ${key}.`,
          );
          updateAllowed = false;
        }
        if (updateAllowed) {
          lines.set(key, {
            chart: evt.chart,
            currency: evt.currency,
            budget,
            paid: existing ? existing.paid : 0n,
          });
        }
        break;
      }

      case 'project_funded': {
        if (!hasIdentifier(evt.project) || !hasIdentifier(evt.source)) {
          fail(i, 0, 'missing_identifiers', 'project_funded must specify non-empty project and source identifiers.');
          break;
        }
        // Invariant 8: amount > 0
        const amount = toBigInt(evt.amount);
        if (amount === null || amount <= 0n) {
          fail(i, 8, 'invalid_amount', 'project_funded amount must be greater than zero.');
          break;
        }
        const fk = fundKey(evt);
        funds.set(fk, (funds.get(fk) ?? 0n) + amount);
        break;
      }

      case 'expense_recorded':
      case 'payment_executed': {
        if (!hasIdentifier(evt.project) || !hasIdentifier(evt.source) || !hasIdentifier(evt.line)) {
          fail(i, 0, 'missing_identifiers', `${evt.type} must specify non-empty project, source and line identifiers.`);
          break;
        }
        // A spend event with invalid authorization must not alter replay state.
        let signersAccepted = true;
        if (!hasIdentifier(evt.proposer) || !hasIdentifier(evt.approver)) {
          fail(i, 1, 'missing_signers', `${evt.type} must specify both proposer and approver.`);
          signersAccepted = false;
        } else if (evt.proposer === evt.approver) {
          fail(i, 1, 'self_approval', `${evt.type} proposer and approver must be distinct.`);
          signersAccepted = false;
        }

        // Invariant 8: amount > 0
        const amount = toBigInt(evt.amount);
        if (amount === null || amount <= 0n) {
          fail(i, 8, 'invalid_amount', `${evt.type} amount must be greater than zero.`);
          break;
        }

        // Invariants 3, 4, 6: line exists, chart matches, paid <= budget
        const key = lineKey(evt);
        const line = lines.get(key);
        if (!line) {
          fail(i, 4, 'line_not_found', `${evt.type} references unknown budget line ${key}.`);
          break;
        }
        // Validate receipt and chart before committing any replay state.
        let receiptAccepted = true;
        const hash = typeof evt.receipt_hash === 'string'
          ? evt.receipt_hash.trim().toLowerCase().replace(/^0x/, '')
          : '';
        if (!HEX_SHA256_RE.test(hash) || hash === ZERO_HASH) {
          fail(i, 5, 'receipt_required', `${evt.type} requires a non-zero 32-byte SHA-256 receipt_hash.`);
          receiptAccepted = false;
        } else if (usedReceipts.has(hash)) {
          fail(
            i,
            5,
            'receipt_already_used',
            `receipt_hash ${hash} was already used by event index ${usedReceipts.get(hash)}.`,
          );
          receiptAccepted = false;
        }

        let chartAccepted = true;
        if (line.chart && evt.chart && line.chart !== evt.chart) {
          fail(
            i,
            6,
            'chart_mismatch',
            `${evt.type} chart (${evt.chart}) does not match line chart (${line.chart}) for ${key}.`,
          );
          chartAccepted = false;
        }
        let currencyAccepted = true;
        if (line.currency && evt.currency && line.currency !== evt.currency) {
          fail(
            i,
            6,
            'currency_mismatch',
            evt.type + ' currency (' + evt.currency + ') does not match line currency (' + line.currency + ') for ' + key + '.',
          );
          currencyAccepted = false;
        }
        const nextPaid = line.paid + amount;
        const withinBudget = nextPaid <= line.budget;
        if (!withinBudget) {
          fail(
            i,
            3,
            'budget_exceeded',
            evt.type + ' pushes paid (' + nextPaid + ') above budget (' + line.budget + ') for ' + key + '.',
          );
        }

        // Commit replay state only when every constraint is satisfied.
        let fundsAccepted = true;
        let nextFunds;
        const fk = fundKey(evt);
        if (evt.type === 'payment_executed') {
          const available = funds.get(fk) ?? 0n;
          if (amount > available) {
            fail(
              i,
              6,
              'insufficient_funds',
              'payment_executed (' + amount + ') exceeds available source funds (' + available + ') for ' + fk + '.',
            );
            fundsAccepted = false;
          } else {
            nextFunds = available - amount;
          }
        }
        if (signersAccepted && receiptAccepted && chartAccepted && currencyAccepted && withinBudget && fundsAccepted) {
          line.paid = nextPaid;
          usedReceipts.set(hash, i);
          if (evt.type === 'payment_executed') funds.set(fk, nextFunds);
        }
        break;
      }

      default:
        if (!PROOF_OF_SPEND_EVENTS.includes(evt.type)) {
          fail(i, 0, 'unknown_event', `Unsupported Proof of Spend event type "${String(evt.type)}".`);
        }
        break;
    }
  }

  return {
    ok: violations.length === 0,
    checkedEvents: events.length,
    violations,
  };
}
