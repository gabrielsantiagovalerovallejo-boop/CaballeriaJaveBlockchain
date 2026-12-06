import { PROOF_OF_SPEND_EVENTS } from './proof-of-spend.mjs';

const MAX_MEMBERS = 32;

/**
 * Reconstructs treasury governance state from Proof of Spend governance events
 * (member roster, quorum, proposal lifecycles, and contract upgrade timeline).
 */
export function auditGovernanceEvents(events, { initialAdmins = [] } = {}) {
  if (!Array.isArray(events)) {
    throw new Error('Expected an array of Proof of Spend events.');
  }
  if (!Array.isArray(initialAdmins) || initialAdmins.some((admin) => typeof admin !== 'string' || admin.trim() === '')) {
    throw new Error('initialAdmins must be an array of non-empty Stellar addresses.');
  }

  const members = new Map();
  for (const admin of initialAdmins) {
    if (admin) members.set(admin, 'Admin');
  }

  const proposals = new Map();
  const upgrades = [];
  const findings = [];
  let upgraded = false;
  let postUpgradeEventCount = 0;

  const checkQuorum = (index) => {
    let admins = 0;
    let deciders = 0;
    for (const role of members.values()) {
      if (role === 'Admin') {
        admins += 1;
        deciders += 1;
      } else if (role === 'Approver') {
        deciders += 1;
      }
    }
    if (members.size > MAX_MEMBERS) {
      findings.push({
        index,
        code: 'too_many_members',
        message: `Member count (${members.size}) exceeds MAX_MEMBERS (${MAX_MEMBERS}).`,
      });
    }
    if (initialAdmins.length > 0 && (admins < 1 || deciders < 2)) {
      findings.push({
        index,
        code: 'quorum_lost',
        message: `Treasury lost quorum (admins=${admins}, deciders=${deciders}).`,
      });
    }
  };

  // Validate the supplied snapshot before replaying events. Without this,
  // a one-admin starting state could return ok=true when the stream is empty.
  if (initialAdmins.length > 0) {
    checkQuorum(-1);
  }

  for (let i = 0; i < events.length; i += 1) {
    const evt = events[i];
    if (!evt || typeof evt !== 'object' || Array.isArray(evt)) {
      throw new Error(`Invalid Proof of Spend event at index ${i}: expected an object.`);
    }
    if (typeof evt.type !== 'string' || !PROOF_OF_SPEND_EVENTS.includes(evt.type)) {
      throw new Error(`Invalid Proof of Spend event at index ${i}: unsupported event type "${String(evt.type)}".`);
    }

    if (upgraded) {
      postUpgradeEventCount += 1;
    }

    switch (evt.type) {
      case 'member_added': {
        if (typeof evt.member !== 'string' || evt.member.trim() === '') {
          findings.push({
            index: i,
            code: 'invalid_member',
            message: 'member_added requires a non-empty member address.',
          });
          break;
        }
        if (!['Admin', 'Approver', 'Operator'].includes(evt.role)) {
          findings.push({
            index: i,
            code: 'invalid_member_role',
            message: `member_added has unsupported role "${String(evt.role)}".`,
          });
          break;
        }
        members.set(evt.member, evt.role);
        checkQuorum(i);
        break;
      }

      case 'member_removed': {
        if (typeof evt.member !== 'string' || evt.member.trim() === '') {
          findings.push({
            index: i,
            code: 'invalid_member',
            message: 'member_removed requires a non-empty member address.',
          });
          break;
        }
        if (initialAdmins.length > 0 && !members.has(evt.member)) {
          findings.push({
            index: i,
            code: 'unknown_member_removed',
            message: `member_removed referenced unknown member ${evt.member}.`,
          });
        }
        members.delete(evt.member);
        checkQuorum(i);
        break;
      }

      case 'proposal_created': {
        if (proposals.has(evt.id)) {
          findings.push({
            index: i,
            code: 'duplicate_proposal_id',
            message: `Proposal ${evt.id} was created more than once.`,
          });
        }
        proposals.set(evt.id, {
          id: evt.id,
          kind: evt.kind ?? null,
          proposer: evt.proposer ?? null,
          status: 'Pending',
          decidedBy: null,
        });
        break;
      }

      case 'proposal_executed': {
        const p = proposals.get(evt.id);
        if (!p) {
          findings.push({
            index: i,
            code: 'orphan_execution',
            message: `Proposal ${evt.id} was executed without a prior proposal_created event.`,
          });
        } else if (p.status !== 'Pending') {
          findings.push({
            index: i,
            code: 'double_decision',
            message: `Proposal ${evt.id} was already ${p.status} before execution.`,
          });
        }
        if (evt.proposer && evt.approver && evt.proposer === evt.approver) {
          findings.push({
            index: i,
            code: 'self_approval',
            message: `Proposal ${evt.id} has identical proposer and approver (${evt.proposer}).`,
          });
        }
        proposals.set(evt.id, {
          id: evt.id,
          kind: evt.kind ?? p?.kind ?? null,
          proposer: evt.proposer ?? p?.proposer ?? null,
          status: 'Executed',
          decidedBy: evt.approver ?? null,
        });
        break;
      }

      case 'proposal_rejected': {
        const p = proposals.get(evt.id);
        if (!p) {
          findings.push({
            index: i,
            code: 'orphan_rejection',
            message: `Proposal ${evt.id} was rejected without a prior proposal_created event.`,
          });
        } else if (p.status !== 'Pending') {
          findings.push({
            index: i,
            code: 'double_decision',
            message: `Proposal ${evt.id} was already ${p.status} before rejection.`,
          });
        }
        proposals.set(evt.id, {
          id: evt.id,
          kind: p?.kind ?? null,
          proposer: p?.proposer ?? null,
          status: 'Rejected',
          decidedBy: evt.rejected_by ?? null,
        });
        break;
      }

      case 'contract_upgraded': {
        if (evt.proposer && evt.approver && evt.proposer === evt.approver) {
          findings.push({
            index: i,
            code: 'self_approved_upgrade',
            message: `Contract upgrade proposal ${evt.proposal_id} has identical proposer and approver.`,
          });
        }
        upgrades.push({
          index: i,
          proposal_id: evt.proposal_id ?? null,
          wasm_hash: evt.wasm_hash ?? null,
          proposer: evt.proposer ?? null,
          approver: evt.approver ?? null,
          ledger: evt.ledger ?? null,
        });
        upgraded = true;
        break;
      }

      default:
        break;
    }
  }

  let admins = 0;
  let approvers = 0;
  let operators = 0;
  for (const role of members.values()) {
    if (role === 'Admin') admins += 1;
    else if (role === 'Approver') approvers += 1;
    else if (role === 'Operator') operators += 1;
  }

  return {
    ok: findings.length === 0,
    members: Object.fromEntries(members),
    roleCounts: { admins, approvers, operators, total: members.size },
    quorumHeld: members.size === 0 ? null : admins >= 1 && admins + approvers >= 2,
    proposals: [...proposals.values()],
    upgrades,
    postUpgradeEventCount,
    findings,
  };
}
