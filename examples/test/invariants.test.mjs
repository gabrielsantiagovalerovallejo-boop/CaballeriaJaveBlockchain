import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { verifyProofOfSpendInvariants } from '../lib/invariants.mjs';
import { REPO_ROOT } from '../lib/proof-of-spend.mjs';

const HASH_A = 'aa'.repeat(32);
const HASH_B = 'bb'.repeat(32);

describe('verifyProofOfSpendInvariants', () => {
  it('passes on the bundled sample-events.json fixture', () => {
    const fixture = JSON.parse(
      readFileSync(resolve(REPO_ROOT, 'examples/fixtures/sample-events.json'), 'utf8'),
    );
    const res = verifyProofOfSpendInvariants(fixture.events);
    assert.equal(res.ok, true);
    assert.equal(res.checkedEvents, fixture.events.length);
    assert.deepEqual(res.violations, []);
  });


  it('rejects array entries instead of silently treating them as unknown events', () => {
    const res = verifyProofOfSpendInvariants([[]]);
    assert.equal(res.ok, false);
    assert.deepEqual(res.violations, [{
      index: 0,
      invariant: 0,
      code: 'invalid_event',
      message: 'Event entry must be an object.',
    }]);
  });

  it('rejects missing project, source and line identifiers before building state keys', () => {
    const res = verifyProofOfSpendInvariants([
      { type: 'project_funded', project: 'p1', amount: '100' },
      {
        type: 'budget_set', project: 'p1', source: 's1', chart: 'CO_PUC',
        currency: 'COP', budget: '100', proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p1', source: 's1', line: ' ',
        amount: '10', receipt_hash: HASH_A, proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), [
      'missing_identifiers',
      'missing_identifiers',
      'missing_identifiers',
    ]);
  });

  it('rejects unknown event types instead of silently ignoring them', () => {
    const res = verifyProofOfSpendInvariants([{ type: 'expense_recordd', amount: '10' }]);
    assert.equal(res.ok, false);
    assert.deepEqual(res.violations, [{
      index: 0,
      invariant: 0,
      code: 'unknown_event',
      message: 'Unsupported Proof of Spend event type "expense_recordd".',
    }]);
  });

  it('rejects budget changes that omit either signer', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        currency: 'COP',
        budget: '50000000',
        proposer: 'G1',
      },
      {
        type: 'budget_set',
        project: 'p2',
        line: 'l2',
        source: 's2',
        chart: 'CO_PUC',
        currency: 'COP',
        budget: '50000000',
        approver: 'G2',
      },
    ]);

    assert.equal(res.ok, false);
    assert.equal(res.violations.filter((v) => v.code === 'missing_signers').length, 2);
  });


  it('keeps composite project, source and line identifiers collision-safe', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set', project: 'p:a', source: 'b', line: 'c',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p:a', source: 'b', line: 'c',
        chart: 'CO_PUC', amount: '70', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'budget_set', project: 'p', source: 'a:b', line: 'c',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 'a:b', line: 'c',
        chart: 'CO_PUC', amount: '70', receipt_hash: HASH_B,
        proposer: 'G1', approver: 'G2',
      },
      { type: 'project_funded', project: 'p:a', source: 'b', amount: '100' },
      {
        type: 'budget_set', project: 'p', source: 'a:b', line: 'payment',
        chart: 'CO_PUC', currency: 'USDC', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'payment_executed', project: 'p', source: 'a:b', line: 'payment',
        chart: 'CO_PUC', amount: '50', receipt_hash: 'cc'.repeat(32),
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.equal(res.ok, false);
    assert.deepEqual(res.violations.map((v) => v.code), ['insufficient_funds']);
  });

  it('catches self-approval, zero receipts, duplicate receipts and chart mismatches', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        currency: 'COP',
        budget: '50000000',
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'expense_recorded',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'IFRS',
        amount: '20000000',
        receipt_hash: '00'.repeat(32),
        proposer: 'G1',
        approver: 'G1',
      },
      {
        type: 'expense_recorded',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        amount: '10000000',
        receipt_hash: HASH_A,
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'expense_recorded',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        amount: '50000000',
        receipt_hash: HASH_A,
        proposer: 'G1',
        approver: 'G2',
      },
    ]);

    assert.equal(res.ok, false);
    const codes = new Set(res.violations.map((v) => v.code));
    assert.ok(codes.has('self_approval'));
    assert.ok(codes.has('receipt_required'));
    assert.ok(codes.has('chart_mismatch'));
    assert.ok(codes.has('receipt_already_used'));
    assert.ok(codes.has('budget_exceeded'));
  });

  it('rejects spend events in a currency different from their budget line', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'USDC', amount: '20', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '90', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), ['currency_mismatch']);
  });

  it('preserves the last valid line state after a rejected budget update', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '60', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'USDC', budget: '50',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '30', receipt_hash: HASH_B,
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), [
      'budget_below_paid',
      'currency_changed_after_spend',
    ]);
  });

  it('does not establish a budget line from a self-approved budget event', () => {
    const res = verifyProofOfSpendInvariants([
      { type: 'budget_set', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', currency: 'COP', budget: '100', proposer: 'G1', approver: 'G1' },
      { type: 'expense_recorded', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', amount: '10', receipt_hash: HASH_A, proposer: 'G1', approver: 'G2' },
    ]);
    assert.deepEqual(res.violations.map((violation) => violation.code), ['self_approval', 'line_not_found']);
  });
  it('does not count rejected over-budget expenses toward later totals', () => {
    const res = verifyProofOfSpendInvariants([
      { type: 'budget_set', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', currency: 'COP', budget: '100', proposer: 'G1', approver: 'G2' },
      { type: 'expense_recorded', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', amount: '80', receipt_hash: HASH_A, proposer: 'G1', approver: 'G2' },
      { type: 'expense_recorded', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', amount: '30', receipt_hash: HASH_B, proposer: 'G1', approver: 'G2' },
      { type: 'expense_recorded', project: 'p', source: 's', line: 'l', chart: 'CO_PUC', amount: '20', receipt_hash: HASH_B, proposer: 'G1', approver: 'G2' },
    ]);
    assert.deepEqual(res.violations.map((violation) => violation.code), ['budget_exceeded']);
  });
  it('does not let an overdrawn payment create a negative source balance', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'project_funded', project: 'p', source: 's', amount: '100',
      },
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', budget: '1000',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'payment_executed', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', amount: '150', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'payment_executed', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', amount: '50', receipt_hash: HASH_B,
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), [
      'insufficient_funds',
    ]);
  });

  it('catches budget_below_paid, currency change after spend, and insufficient funds', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        currency: 'USDC',
        budget: '100000000',
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'project_funded',
        project: 'p1',
        source: 's1',
        amount: '80000000',
      },
      {
        type: 'payment_executed',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        amount: '40000000',
        receipt_hash: HASH_B,
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'payment_executed',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        amount: '60000000',
        receipt_hash: 'cc'.repeat(32),
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        currency: 'COP',
        budget: '30000000',
        proposer: 'G1',
        approver: 'G2',
      },
    ]);

    assert.equal(res.ok, false);
    const codes = new Set(res.violations.map((v) => v.code));
    assert.ok(codes.has('insufficient_funds'));
    assert.ok(codes.has('budget_below_paid'));
    assert.ok(codes.has('currency_changed_after_spend'));
  });
  it('rejects whitespace signers without reserving the spend receipt', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '10', receipt_hash: HASH_A,
        proposer: '   ', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '10', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), ['missing_signers']);
  });

  it('does not reserve a receipt hash for an expense on an unknown budget line', () => {
    const res = verifyProofOfSpendInvariants([
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'missing',
        chart: 'CO_PUC', amount: '10', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', currency: 'COP', amount: '10', receipt_hash: HASH_A,
        proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.deepEqual(res.violations.map((violation) => violation.code), [
      'line_not_found',
    ]);
  });

});
