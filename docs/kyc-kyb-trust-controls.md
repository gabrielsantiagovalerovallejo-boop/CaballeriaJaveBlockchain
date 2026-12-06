# KYC/KYB privacy and trust controls

This control profile complements the [operations runbook](kyc-kyb-operations.md),
[threat model](kyc-kyb-threat-model.md) and
[case-to-ledger reconciliation checklist](kyc-kyb-reconciliation-checklist.md).
It is an implementation and operating standard for this challenge, not a legal
certification or independent security audit.

## 1. What a donor or foundation can verify independently

A public reviewer can use the Stellar ledger and read-only tools to verify:

- the registry contract address and network being queried;
- the subject Stellar address and whether the record is KYC (`Kyc`) or KYB
  (`Kyb`);
- the latest recorded status and expiry ledger;
- whether an approval is currently active (`current_ledger < expires_at_ledger`);
- which verifier address signed the status update;
- whether the transaction and `verification_updated` event came from the
  expected registry contract;
- the verifier permission history (`verifier_granted`, `verifier_revoked`)
  and primary-verifier handoff events.

The registry deliberately does **not** prove a person's civil identity, the
legal existence of a foundation, the correctness of an anchor's decision, or
that the reviewer examined genuine documents. Those claims depend on the
trusted anchor, the protected case system, the review process and the identity
of the verifier organisation. Public ledger evidence must not be presented as
proof of more than it establishes.

### Bilateral verification workflow

A donor and a foundation can independently check the counterpart's current
registry status without asking the other party for identity documents or
sharing a secret key. The repository includes a read-only pair checker:

```bash
python -m examples.kyc_trust_check "$KYC_REGISTRY_ID" \
  --donor "$DONOR_STELLAR_ADDRESS" \
  --foundation "$FOUNDATION_STELLAR_ADDRESS" \
  --network testnet
```

The command calls `is_pair_verified` once through Stellar CLI with
`--send=no`. The contract reads donor `Kyc` and foundation `Kyb` in the same
invocation and evaluates both against one ledger snapshot, avoiding a mixed
result if a record changes between two separate queries. It reports
`BOTH ACTIVE` only when both records are currently approved and unexpired. If either is false, missing, expired, revoked or otherwise inactive,
the pair result is `INCOMPLETE`; the boolean query intentionally does not guess
which non-active state applies. A CLI error, timeout or unrecognised output
fails closed and produces no trust result. It does not submit transactions,
request SEP-10 credentials, or print personal data.

Before an `Approved` decision is written, `examples/kyc_attest.py` now parses
the SEP-10 compact JWT claims (`sub`, HTTPS `iss`, `iat` and `exp`) and requires its
`sub` account to equal the exact `--subject` address. A missing, malformed, expired, unsigned (`alg=none`) or
mismatched token is rejected before the provider is queried or a registry
transaction is considered. The anchor still validates the JWT signature when
it receives the Bearer token through SEP-12; local claim parsing is not a
replacement for signature verification. This closes the easy operator-error
path where a valid SEP-12 session for one wallet could be attached to a
different on-chain subject. This registry workflow currently binds one Stellar
`G...` account per case; it does not model muxed-account `M...` subjects or
`G...:memo` shared-account identities as distinct people. Do not onboard pooled
or omnibus donors through this path unless the identity model is extended to
preserve the SEP-10 subaccount/memo distinction end to end.

The parties should also verify that the addresses supplied to the read-only
pair checker are the same addresses bound to the reviewed donor and legal
foundation cases. That binding remains an off-chain compliance control and
must be confirmed before publishing the association. After checking identity
status, the donor can
independently audit the foundation's financial execution using the
[Proof of Spend donor statement](donor-auditing.md): reconcile the funding
source, budget, on-ledger balance, payments, distinct approvers and supporting
receipt hashes. The identity check and financial audit answer different
questions and neither substitutes for the other.

New `budget-treasury` instances bind one KYC registry contract and one
foundation SEP-10 account at construction. Every `fund` call passes the
authenticated donor address and configured foundation address to
`is_pair_verified`; funding is rejected unless donor KYC and foundation KYB
are both approved and unexpired in the same ledger snapshot. The gate has no
permissionless bypass and cannot be disabled after deployment. The registry
and foundation binding are immutable for that treasury instance; changing
either requires a separately deployed treasury and an approved migration.

The existing Testnet treasury recorded in `deployments/testnet.json` was
deployed before this gate was added and is retained only as a historical demo
instance. It is not evidence of the integrated KYC-gated funding path. Do not
reuse it as a trusted deployment; deploy a new treasury against the current
KYC registry first.

The gate applies to the accounting `fund` entrypoint. Soroban cannot intercept
an external token contract's direct transfer to the treasury address; such a
transfer does not create a project/source allocation or `project_funded`
event. It must be treated as unallocated surplus, not as an accepted donation
for a project. Reconcile the token balance against all `project_funded` events
and source balances before reporting funded totals.

## 2. Required separation of duties

For each donor KYC or foundation KYB decision:

1. An intake operator creates a case and records the provider customer ID in
   the restricted case system.
2. A reviewer independently checks the anchor result, required evidence,
   address binding and the relevant donor/foundation legal identity.
3. A different authorised verifier submits the on-chain decision whenever
   staffing permits. The verifier records the reviewer's approval reference
   and the policy version in the restricted case system.
4. A second operator reconciles the transaction, event, subject, kind, status,
   expiry and signer against the case before the decision is communicated.
5. A compliance owner periodically reviews verifier permissions, upcoming
   expiries, revocations and exceptions.

A Stellar signature proves that the corresponding account authorised a
transaction. It does not prove that two different humans participated. Do not
claim enforced dual control unless the verifier account's actual signing
threshold or smart-account policy requires it.

### Stronger verifier custody

For deployments that require enforced separation, use a verifier account with
a documented multi-signature threshold or an audited Soroban smart account
whose `__check_auth` policy requires independent approvals. Soroban
`require_auth` supports account authorization; the contract does not implement
a second-reviewer workflow itself. The current `kyc_attest.py` helper assumes
one Stellar CLI source-account alias and does not collect multiple external
signatures, so a threshold-controlled signer requires a compatible signing
and submission workflow before it can be used operationally.

Never share a verifier seed between reviewers. Keep primary and delegate keys
under separate custody, grant delegates only the permissions they need, and
reconcile every access change to its emitted event.

## 3. Public verification receipt

For each published decision, provide a privacy-reviewed receipt containing
only:

- network and registry contract ID;
- subject Stellar address, if the subject has consented to public linkage;
- subject kind (`Kyc` or `Kyb`);
- status and expiry ledger;
- verifier public address;
- transaction hash, event ID and ledger sequence;
- a public policy/version identifier that contains no case-specific details.

The receipt must not contain names, emails, phone numbers, addresses, document
numbers, dates of birth, provider customer IDs, file IDs, document hashes,
reviewer notes, SEP-10 JWTs or secret seeds. Do not publish an unsalted hash of
a low-entropy personal field as a substitute for removing it: such values can
often be guessed.

Keep the mapping from receipt to internal case reference in the restricted
case system. A public receipt is an index to ledger evidence, not a substitute
for the protected case file. A public subject address plus its KYC/KYB status
may itself be personal data; publish it only after privacy and legal approval.

## 4. Privacy lifecycle

- Collect only fields required by the anchor and the organisation's policy.
- Use short-lived SEP-10 bearer tokens; never place tokens or signing seeds in
  command-line arguments, source code, repository files, screenshots or logs.
- Keep identity files and customer-to-address bindings in an access-controlled
  case system. The repository's `private-kyc/` ignore rule is a safeguard,
  not a substitute for access control or review before commit.
- Restrict file access by role, encrypt storage and backups, record access, and
  set a retention schedule with legal-hold exceptions.
- Use the SEP-12 deletion helper only after authorisation. A successful DELETE
  response is evidence that the provider accepted the request; it does not
  prove that backups, file objects or independently held case records were
  erased.
- Revoke an on-chain approval when policy requires it. Revocation prevents the
  current approval from being treated as active, but cannot erase the public
  address, previous events or transaction history.
- Never use real donor or foundation identity evidence in repository fixtures
  or public challenge demonstrations.

## 5. Fail-closed decision rules

| Input or condition | Required result |
|---|---|
| SEP-12 `ACCEPTED` plus reviewer approval and confirmed address binding | Eligible for an `Approved` record with a future expiry |
| `PROCESSING`, `NEEDS_INFO`, unknown status or malformed response | Never approve; clear a stale approval to `Unverified` when synchronizing |
| `REJECTED` | Record `Rejected` after reviewer confirmation |
| Provider unavailable or timeout | Do not create a new approval; escalate and apply revocation policy |
| Approval expired | Treat as not verified until a new review and attestation |
| Customer-to-address binding uncertain | Stop; do not submit a registry transaction |
| Verifier signer mismatch or inactive permission | Stop before broadcasting |
| Exact status/expiry read-back fails | Treat the operation as unconfirmed and reconcile before retrying |
| Stellar CLI broadcast times out | Treat ledger outcome as unknown; inspect transaction history and query `has_record` before retrying |

The revocation helper verifies the exact `Revoked` status and zero expiry with
`has_record` (expected `true`), not `is_verified` (expected `false`). The
latter alone cannot distinguish a revoked record from rejected, unverified,
missing or expired state.

## 6. References

- [Stellar Soroban authorization](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization)
- [Stellar signatures and multisig](https://developers.stellar.org/docs/learn/fundamentals/transactions/signatures-multisig)
- [Stellar events](https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/events)
- [SEP-10](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0010.md)
- [SEP-12](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0012.md)
- [SEP-53: Sign and Verify Messages](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md)


## 7. Exact guarantee provided by the treasury

The project chooses **enforced financial gating**, not merely an informational
public lookup. On every call to the accounting `budget-treasury.fund`
entrypoint, Soroban checks the authenticated donor's active `Kyc` record and
the immutable foundation subject's active `Kyb` record through one
`is_pair_verified` invocation. The registry returns false if either record
is missing, non-approved, revoked, expired, or if donor and foundation are
the same Stellar address. The treasury then returns
`CounterpartyNotVerified` before transferring tokens or updating source
balances.

This guarantee is limited to the `fund` entrypoint of a treasury deployed
from the gated contract version. It does not intercept direct token transfers,
does not retroactively protect legacy treasury instances, and does not prove
civil identity or the correctness of the provider's review. A successful pair
query is an on-chain status assertion by the configured verifier, not a legal
opinion.

The foundation address is fixed at treasury construction. The deployment
operator must obtain and retain the foundation's signed authorization to bind
that exact address to the treasury, verified out of band before deployment.
The current contract constructor does not itself collect a separate foundation
signature; this is an operational deployment control and must not be described
as an on-chain consent proof. A change of foundation requires a new treasury
instance and a controlled migration.

## 8. Verifier governance baseline

The primary verifier is the governance authority for granting/revoking
delegates and rotating the primary key. Day-to-day attestations should be
submitted by named delegate keys after an independent reviewer has approved
the case. The primary key must not be used as the routine case-attestation key.
The contract currently permits the primary verifier to call `set_status`, so
this separation is an organisational policy unless the deployed signer
threshold or a future contract policy enforces it.

Before deployment, maintain a restricted verifier identity register with:
legal organisation name, jurisdiction and registration reference, compliance
contact, public signer address, signer role (primary/delegate), named
custodians, approval authority, activation date, last review date and
revocation/recovery contact. Independently validate the organisation and
custody of the public address. Publish only a privacy-approved organisation
identifier or policy reference; never publish personal identity documents or
private contact details. The Stellar address identifies the signing account,
not the human operator.

Production baseline: use an organisation-controlled multisignature account
with at least a 2-of-3 threshold and separately controlled signers for
compliance, security and recovery. Do not share seeds. Keep primary
governance and delegate attestation keys under different custody; use
hardware-backed or managed signing where available; require MFA and dual
approval for key export, rotation and recovery. The current CLI examples use
a single source-account alias and do not implement a multi-party signing
ceremony; do not claim threshold enforcement until the transaction workflow
has been tested with the chosen signer.

A lost or suspected-compromised delegate is revoked by the primary and all
decisions from that key are reviewed. A lost or compromised primary is
recovered by the documented organisational recovery authority and the
two-step on-chain successor handoff; if the primary cannot authorize that
handoff, deploy a new registry and migrate consumers under a formally
approved incident plan. Rehearse both paths on Testnet and retain transaction
and event references.
