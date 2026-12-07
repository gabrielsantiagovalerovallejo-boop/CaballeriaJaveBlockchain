# Technical Control Evidence Mapping Matrix

## 1. Purpose

This matrix proposes a disciplined way to connect a stated control to its implementation location, test evidence, operational evidence, limitations, and accountable owner. It helps prevent documentation from being mistaken for proof that a control works.

This is a documentation framework. It does not assert that every listed control exists or has been tested.

## 2. Evidence levels

Use explicit evidence labels:

- **Documented:** described in project material.
- **Implemented:** present in source or deployed configuration, with scope identified.
- **Tested:** exercised by a defined test with a recorded result.
- **Observed:** supported by operational evidence from a real execution.
- **Independently reviewed:** assessed by a reviewer outside the implementation author.
- **Externally audited:** covered by a documented independent audit engagement.

These labels are not interchangeable. A test passing does not establish operational effectiveness, and a document does not establish implementation.

## 3. Mapping template

| Field | Required content |
|---|---|
| Control ID | Stable identifier |
| Control objective | Risk the control is intended to reduce |
| Control statement | What should happen |
| Implementation location | Source, contract, configuration, or process |
| Responsible owner | Role accountable for operation |
| Test reference | Test name and result, if any |
| Operational evidence | Transaction, log, review, or record |
| Limitations | Scope exclusions and assumptions |
| Status | Documented, implemented, tested, observed, reviewed |
| Review date | When the mapping was last validated |

## 4. PACTO example boundaries

The following are important scope distinctions to preserve:

- The treasury `fund` path checks `is_pair_verified` for donor KYC and foundation KYB approval/currentness.
- Direct token transfers may bypass the `fund` path.
- SEP-10 proves account control, not legal identity.
- SEP-12 anchor responses require human review before an on-chain decision in the documented workflow.
- Historical approvals used `set_status`; SEP-12 responses were not automatically synchronized through `kyc_attest`.
- Submitted `fund` evidence includes simulations with `--send=no`, not broadcast funding transactions.
- The demo is read-only and the project is on Stellar Testnet.
- The deployment manifest records active builds with `build_verified: false`.
- RPC event history may be subject to provider retention limits.

These examples show why a control mapping must include both positive behavior and explicit exclusions.

## 5. Evidence quality questions

For every evidence item, ask:

- Does it refer to the correct commit, contract, network, and environment?
- Is it reproducible or independently corroborated?
- Does it show the full control path or only one function?
- Does it distinguish simulation from broadcast execution?
- Does it establish current behavior or only historical behavior?
- Are limitations and missing data disclosed?

## 6. Review cadence and change triggers

Review mappings after material code, contract, configuration, dependency, or policy changes. Revalidate evidence references when deployment identifiers or test procedures change.

## 7. Reporting

A summary should report controls by evidence level, unresolved gaps, exceptions, owners, and review dates. Avoid a single percentage that treats all evidence categories as equivalent.

## 8. Adoption checklist

- [ ] Define control identifiers and owners.
- [ ] Map controls to actual source and configuration.
- [ ] Link tests and operational evidence separately.
- [ ] Record exclusions and limitations.
- [ ] Apply consistent evidence labels.
- [ ] Review mappings after material changes.
- [ ] Publish unresolved gaps without overstating assurance.

## 9. Status

This matrix is proposed. It does not certify control effectiveness, replace an audit, or establish that the project has completed all mapped tests.
