# Documentation

For the evaluator-facing overview, start with the [submission guide](../SUBMISSION.md) or the root [README](../README.md).

The repository documentation is organised around **Proof of Spend**, the Soroban reference contracts, the KYC/KYB funding control, the public browser demo and the tools used to inspect the public record.

**Live KYC/KYB demo — PACTO:** [Open the deployed application](https://caballeriajaveblockchain-santimaxx.vercel.app). The public interface uses the PACTO identity and credits Truway, Stellar and The BAF Network in its footer.

## Project and architecture

- [Legacy Ledger — project introduction](legacy-ledger-introduction.md): real-world context, KYC/KYB track, scope and ecosystem alignment.

| Document | Status | What it covers |
|---|---|---|
| [Proof of Spend](proof-of-spend.md) | Draft 2 | Open standard: identifiers, events, invariants, report reconstruction and chart registry |
| [Architecture](architecture.md) | Current | Proof of Spend system architecture, KYC/KYB funding gate, trust boundaries and limitations |
| [Events](events.md) | Current | Event definitions for the contracts |
| [Storage and TTL](storage-and-ttl.md) | Current | Storage layout and TTL policy for budget-treasury and kyc-registry |
| [Verification specification](verification-spec.md) | Current | How anyone can verify a record without an account |
| [Schemas](schemas/) | Draft | JSON Schemas for proof-of-spend/1 event bundles and deployment manifests |
| [Architecture decision records](adr/) | Living | Decisions governing the architecture and trust model |

## Audit and operations

| Document | Status | What it covers |
|---|---|---|
| [CLI tools](cli-tools.md) | Current | Offline/RPC audit CLIs and repository verifiers |
| [Donor auditing](donor-auditing.md) | Current | Audit playbook for grant agencies, funders and external auditors |
| [KYC/KYB operations](kyc-kyb-operations.md) | Current | Donor KYC, organisation KYB, verifier decisions, expiry, revocation, privacy and reconciliation |
| [KYC/KYB threat model](kyc-kyb-threat-model.md) | Current | Trust boundaries, abuse cases and production deployment gates |
| [Reconciliation checklist](kyc-kyb-reconciliation-checklist.md) | Current | Periodic reconciliation of verifier access, decisions, expiries and provider controls |
| [Data-protection standard](kyc-kyb-data-protection-standard.md) | Current | Protection requirements for off-chain identity and case data |
| [Evaluation matrix](kyc-kyb-evaluation-matrix.md) | Current | Challenge rubric, implemented evidence and remaining external completion gates |

## KYC/KYB implementation and presentation

| Document | Status | What it covers |
|---|---|---|
| [KYC/KYB implementation guide](kyc-kyb.md) | Current | SEP-10 authentication, SEP-12 customer lifecycle, reviewed registry attestation and revocation |
| [Testnet walkthrough](kyc-testnet.md) | Current | Deploy, approve, query and revoke demo verification; treasury funding gate |
| [KYC/KYB pitch](pitch-kyc-kyb.md) | Current | Project summary, implemented scope, Testnet status, privacy boundaries and demo script |
| [Languages and technologies](languages-and-technologies.md) | Reference | Language distribution and responsibilities of Rust, Python, TypeScript, Shell and Make |
| [Web demo guide](web-demo.md) | Current | Browser demo capabilities, verification of six transactions, address testing, local run and Vercel deployment |

## Component documentation

- [Web application README](../web/README.md): exact browser-demo behavior and deployment files.
- [KYC registry](../contracts/kyc-registry/README.md): interface, verifier lifecycle, expiry and events.
- [Budget treasury](../contracts/budget-treasury/README.md): Proof of Spend interface, roles, constraints and funding gate.
- [Bindings](../bindings/README.md): generated TypeScript client.
- [Examples and audit CLIs](../examples/README.md): SEP-10/SEP-12 helpers and Proof of Spend read-only tools.
- [Deployment manifests](../deployments/README.md): network records and provenance fields.
- [Internal reviews](../audits/README.md): internal findings and remediation status.

The documentation site also contains English and Spanish guides and diagrams: [truway.gitbook.io/docs](https://truway.gitbook.io/docs).

## License

The repository includes the full [Apache License, Version 2.0](../LICENSE). See the root [README](../README.md) for the project license reference.
