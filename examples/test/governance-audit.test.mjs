import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { auditGovernanceEvents } from '../lib/governance-audit.mjs';

describe('auditGovernanceEvents', () => {
  it('rejects malformed and unsupported event entries instead of skipping them', () => {
    assert.throws(
      () => auditGovernanceEvents([{ type: 'member_added' }, []]),
      /Invalid Proof of Spend event at index 1: expected an object/,
    );
    assert.throws(
      () => auditGovernanceEvents([{ type: 'member_added' }, { type: 'proposal_exectued' }]),
      /Invalid Proof of Spend event at index 1: unsupported event type/,
    );
  });

  it('requires initialAdmins to be an array of non-empty addresses', () => {
    assert.throws(() => auditGovernanceEvents([], { initialAdmins: 'GA1' }), /initialAdmins must be an array/);
    assert.throws(() => auditGovernanceEvents([], { initialAdmins: ['GA1', ''] }), /initialAdmins must be an array/);
  });

  it('fails the initial snapshot when fewer than two distinct admins exist', () => {
    for (const initialAdmins of [['GA1'], ['GA1', 'GA1']]) {
      const res = auditGovernanceEvents([], { initialAdmins });

      assert.equal(res.ok, false);
      assert.equal(res.quorumHeld, false);
      assert.ok(res.findings.some((finding) => finding.code === 'quorum_lost'));
      assert.equal(res.findings[0].index, -1);
    }
  });

  it('rejects invalid member roles and blank member addresses without changing the roster', () => {
    const res = auditGovernanceEvents(
      [
        { type: 'member_added', member: 'GA3', role: 'Owner' },
        { type: 'member_added', member: '   ', role: 'Operator' },
        { type: 'member_removed', member: '' },
      ],
      { initialAdmins: ['GA1', 'GA2'] },
    );

    assert.equal(res.ok, false);
    assert.deepEqual(res.findings.map((finding) => finding.code), [
      'invalid_member_role',
      'invalid_member',
      'invalid_member',
    ]);
    assert.deepEqual(res.members, { GA1: 'Admin', GA2: 'Admin' });
    assert.deepEqual(res.roleCounts, { admins: 2, approvers: 0, operators: 0, total: 2 });
    assert.equal(res.quorumHeld, true);
  });

  it('tracks member roles, quorum, proposals and post-upgrade event count cleanly', () => {
    const res = auditGovernanceEvents(
      [
        { type: 'proposal_created', id: 1, proposer: 'GA1', kind: 'add_mbr' },
        { type: 'member_added', member: 'GOP1', role: 'Operator' },
        { type: 'proposal_executed', id: 1, kind: 'add_mbr', proposer: 'GA1', approver: 'GA2' },
        { type: 'proposal_created', id: 2, proposer: 'GOP1', kind: 'expense' },
        { type: 'proposal_rejected', id: 2, rejected_by: 'GA2' },
        {
          type: 'contract_upgraded',
          proposal_id: 3,
          wasm_hash: 'ab'.repeat(32),
          proposer: 'GA1',
          approver: 'GA2',
          ledger: 5000,
        },
        { type: 'proposal_created', id: 4, proposer: 'GOP1', kind: 'expense' },
      ],
      { initialAdmins: ['GA1', 'GA2'] },
    );

    assert.equal(res.ok, true);
    assert.equal(res.quorumHeld, true);
    assert.deepEqual(res.roleCounts, { admins: 2, approvers: 0, operators: 1, total: 3 });
    assert.equal(res.proposals.length, 3);
    assert.equal(res.proposals[0].status, 'Executed');
    assert.equal(res.proposals[1].status, 'Rejected');
    assert.equal(res.proposals[2].status, 'Pending');
    assert.equal(res.upgrades.length, 1);
    assert.equal(res.postUpgradeEventCount, 1);
  });

  it('flags quorum loss, self-approval, orphan execution and double decisions', () => {
    const res = auditGovernanceEvents(
      [
        { type: 'member_removed', member: 'GA2' },
        { type: 'proposal_executed', id: 99, kind: 'budget', proposer: 'GA1', approver: 'GA1' },
        { type: 'proposal_rejected', id: 99, rejected_by: 'GA1' },
      ],
      { initialAdmins: ['GA1', 'GA2'] },
    );

    assert.equal(res.ok, false);
    assert.equal(res.quorumHeld, false);
    const codes = new Set(res.findings.map((f) => f.code));
    assert.ok(codes.has('quorum_lost'));
    assert.ok(codes.has('orphan_execution'));
    assert.ok(codes.has('self_approval'));
    assert.ok(codes.has('double_decision'));
  });
});
