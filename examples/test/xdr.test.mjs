import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { verifyProofOfSpendInvariants } from '../lib/invariants.mjs';
import { encodeScValSymbol } from '../lib/proof-of-spend.mjs';
import { buildProofOfSpendReport } from '../lib/report.mjs';
import { decodeScValBase64, decodeSorobanEvent, encodeStrKey } from '../lib/xdr.mjs';

function xdrU32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n, 0);
  return b;
}

function xdrI32(n) {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n, 0);
  return b;
}

function xdrBytes(hex) {
  const raw = Buffer.from(hex, 'hex');
  const pad = (4 - (raw.length % 4)) % 4;
  return Buffer.concat([xdrI32(13), xdrU32(raw.length), raw, Buffer.alloc(pad)]);
}

function xdrSymbol(name) {
  const raw = Buffer.from(name, 'ascii');
  const pad = (4 - (raw.length % 4)) % 4;
  return Buffer.concat([xdrI32(15), xdrU32(raw.length), raw, Buffer.alloc(pad)]);
}

function xdrU64(n) {
  const b = Buffer.alloc(12);
  b.writeInt32BE(6, 0);
  b.writeBigUInt64BE(BigInt(n), 4);
  return b;
}

function xdrI128(n) {
  const val = BigInt(n);
  const hi = val >> 64n;
  const lo = BigInt.asUintN(64, val);
  const b = Buffer.alloc(20);
  b.writeInt32BE(11, 0);
  b.writeBigInt64BE(hi, 4);
  b.writeBigUInt64BE(lo, 12);
  return b;
}

function xdrAccountAddress(zeroByteFill) {
  return Buffer.concat([xdrI32(18), xdrI32(0), xdrI32(0), Buffer.alloc(32, zeroByteFill)]);
}

function xdrContractAddress(zeroByteFill) {
  return Buffer.concat([xdrI32(18), xdrI32(1), Buffer.alloc(32, zeroByteFill)]);
}

function xdrMap(entries) {
  const chunks = [xdrI32(17), xdrU32(1), xdrU32(entries.length)];
  for (const [k, v] of entries) {
    chunks.push(xdrSymbol(k), v);
  }
  return Buffer.concat(chunks);
}

describe('Soroban XDR ScVal decoder', () => {
  it('decodes the documented expense_recorded ScVal symbol topic', () => {
    assert.equal(decodeScValBase64('AAAADwAAABBleHBlbnNlX3JlY29yZGVk'), 'expense_recorded');
    assert.equal(decodeScValBase64(encodeScValSymbol('budget_set')), 'budget_set');
  });

  it('decodes signed 128-bit amounts, u64, bytes, bool and void', () => {
    assert.equal(decodeScValBase64(xdrI128(450_000_000_000n).toString('base64')), '450000000000');
    assert.equal(decodeScValBase64(xdrI128(-123_456_789n).toString('base64')), '-123456789');
    assert.equal(decodeScValBase64(xdrU64(42).toString('base64')), 42);
    assert.equal(decodeScValBase64(xdrBytes('deadbeef').toString('base64')), 'deadbeef');
    assert.equal(decodeScValBase64(Buffer.concat([xdrI32(0), xdrU32(1)]).toString('base64')), true);
    assert.equal(decodeScValBase64(xdrI32(2).toString('base64')), null);
  });

  it('decodes account and contract StrKey addresses with exact CRC-16 checksums', () => {
    // Zero-filled 32-byte Ed25519 account and contract addresses have well-known StrKeys
    assert.equal(
      decodeScValBase64(xdrAccountAddress(0).toString('base64')),
      'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    );
    assert.equal(
      decodeScValBase64(xdrContractAddress(0).toString('base64')),
      'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
    );
    assert.equal(
      encodeStrKey(6 << 3, Buffer.alloc(32, 0)),
      'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
    );
  });

  it('decodes raw Soroban RPC budget_set and expense_recorded events into report & invariant tools', () => {
    const projectHex = '11'.repeat(32);
    const lineHex = '22'.repeat(32);
    const sourceHex = '33'.repeat(32);
    const receiptHex = '44'.repeat(32);

    const budgetRpcEvent = {
      ledger: 1000,
      txHash: 'tx-budget',
      contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
      topic: [encodeScValSymbol('budget_set'), xdrBytes(projectHex).toString('base64')],
      value: xdrMap([
        ['line', xdrBytes(lineHex)],
        ['source', xdrBytes(sourceHex)],
        ['chart', xdrSymbol('CO_PUC')],
        ['account', xdrSymbol('5135')],
        ['currency', xdrSymbol('COP')],
        ['budget', xdrI128(700_000_0000000n)],
        ['proposal_id', xdrU64(1)],
        ['proposer', xdrAccountAddress(1)],
        ['approver', xdrAccountAddress(2)],
      ]).toString('base64'),
    };

    const expenseRpcEvent = {
      ledger: 1005,
      txHash: 'tx-expense',
      contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
      topic: [encodeScValSymbol('expense_recorded'), xdrBytes(projectHex).toString('base64')],
      value: xdrMap([
        ['line', xdrBytes(lineHex)],
        ['source', xdrBytes(sourceHex)],
        ['proposal_id', xdrU64(2)],
        ['amount', xdrI128(45_000_0000000n)],
        ['currency', xdrSymbol('COP')],
        ['chart', xdrSymbol('CO_PUC')],
        ['account', xdrSymbol('513595')],
        ['receipt_hash', xdrBytes(receiptHex)],
        ['proposer', xdrAccountAddress(1)],
        ['approver', xdrAccountAddress(2)],
        ['line_paid', xdrI128(45_000_0000000n)],
        ['line_budget', xdrI128(700_000_0000000n)],
      ]).toString('base64'),
    };

    const decoded = [decodeSorobanEvent(budgetRpcEvent), decodeSorobanEvent(expenseRpcEvent)];
    assert.equal(decoded[0].type, 'budget_set');
    assert.equal(decoded[1].type, 'expense_recorded');
    assert.equal(decoded[1].receipt_hash, receiptHex);
    assert.notEqual(decoded[1].proposer, decoded[1].approver);

    const inv = verifyProofOfSpendInvariants(decoded);
    assert.equal(inv.ok, true);

    const report = buildProofOfSpendReport(decoded);
    assert.equal(report.lines[0].paidFormatted, '45000.0000000');
    assert.equal(report.lines[0].remainingFormatted, '655000.0000000');
    assert.deepEqual(report.discrepancies, []);
  });

  it('does not let event payload keys overwrite RPC envelope or indexed topics', () => {
    const projectHex = '11'.repeat(32);
    const decoded = decodeSorobanEvent({
      ledger: 1000,
      txHash: 'tx-real',
      contractId: 'C' + 'A'.repeat(55),
      topic: [encodeScValSymbol('budget_set'), xdrBytes(projectHex).toString('base64')],
      value: xdrMap([
        ['type', xdrSymbol('proposal_rejected')],
        ['ledger', xdrU64(9999)],
        ['txHash', xdrSymbol('tx-spoofed')],
        ['contractId', xdrSymbol('C-spoofed')],
        ['project', xdrSymbol('project-spoofed')],
      ]).toString('base64'),
    });

    assert.equal(decoded.type, 'budget_set');
    assert.equal(decoded.ledger, 1000);
    assert.equal(decoded.txHash, 'tx-real');
    assert.equal(decoded.contractId, 'C' + 'A'.repeat(55));
    assert.equal(decoded.project, projectHex);
  });

  it('rejects non-canonical base64 and trailing XDR bytes', () => {
    assert.throws(() => decodeScValBase64('AAAA!'), /canonical base64/);
    const withTrailing = Buffer.concat([xdrI32(2), Buffer.from([0, 0, 0, 0])]).toString('base64');
    assert.throws(() => decodeScValBase64(withTrailing), /trailing XDR data/);
  });

  it('rejects non-canonical booleans and non-zero XDR padding', () => {
    assert.throws(
      () => decodeScValBase64(Buffer.concat([xdrI32(0), xdrU32(2)]).toString('base64')),
      /Invalid XDR bool value/,
    );
    const paddedBytes = Buffer.concat([xdrI32(13), xdrU32(1), Buffer.from([0xaa, 0x01, 0, 0])]);
    assert.throws(() => decodeScValBase64(paddedBytes.toString('base64')), /Invalid XDR padding/);
  });

  it('rejects duplicate map keys and safely preserves prototype-like keys', () => {
    const duplicate = xdrMap([['kind', xdrSymbol('one')], ['kind', xdrSymbol('two')]]);
    assert.throws(() => decodeScValBase64(duplicate.toString('base64')), /Duplicate XDR map key/);
    const special = xdrMap([['__proto__', xdrSymbol('safe')], ['constructor', xdrSymbol('also_safe')]]);
    const decoded = decodeScValBase64(special.toString('base64'));
    assert.equal(Object.getPrototypeOf(decoded), Object.prototype);
    assert.equal(Object.hasOwn(decoded, '__proto__'), true);
    assert.equal(decoded.__proto__, 'safe');
    assert.equal(decoded.constructor, 'also_safe');
  });

  it('rejects malformed Soroban RPC event envelopes instead of silently dropping topics or data', () => {
    assert.throws(() => decodeSorobanEvent([]), /RPC event object/);
    assert.throws(() => decodeSorobanEvent({ topic: [], value: xdrMap([]).toString('base64') }), /non-empty topic array/);
    assert.throws(() => decodeSorobanEvent({ topic: [encodeScValSymbol('expense_recorded')], value: 123 }), /non-empty base64 value/);
    assert.throws(() => decodeSorobanEvent({ topic: [encodeScValSymbol('expense_recorded')], value: xdrSymbol('not_a_map').toString('base64') }), /must decode to a ScVal map/);
  });

  it('rejects empty or truncated XDR inputs cleanly', () => {
    assert.throws(() => decodeScValBase64(''), /non-empty base64/);
    assert.throws(() => decodeScValBase64('AAAA'), /Unexpected end of XDR/);
  });
});
