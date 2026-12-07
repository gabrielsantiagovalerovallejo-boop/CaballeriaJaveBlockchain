# Documentation

For a concise evaluator-facing overview, see the repository [submission guide](../SUBMISSION.md).

The repository documentation is organised around **Proof of Spend**, the Soroban reference contracts, the KYC/KYB funding control and the tools used to inspect the public record.

**Live KYC/KYB demo:** [Open the deployed application](https://caballeriajaveblockchain-santimaxx.vercel.app).

## Project and architecture

- [Legacy Ledger — project introduction](legacy-ledger-introduction.md): real-world context, KYC/KYB track, scope and alignment with the event ecosystem.

| Document | Status | What it covers |
|---|---|---|
| [proof-of-spend.md](proof-of-spend.md) | Draft 2 | Open standard: identifiers, events, invariants, report reconstruction and chart registry |
| [architecture.md](architecture.md) | Current | Proof of Spend system architecture, KYC/KYB funding gate, trust boundaries and limitations |
| [events.md](events.md) | Current | Event definitions for the contracts |
| [storage-and-ttl.md](storage-and-ttl.md) | Current | Storage layout and TTL policy for `budget-treasury` and `kyc-registry` |
| [verification-spec.md](verification-spec.md) | Current | How anyone can verify a record without an account |
| [schemas/](schemas/) | Draft | JSON Schemas for `proof-of-spend/1` event bundles and deployment manifests |
| [adr/](adr/) | Living | Architecture Decision Records |

## Audit and operations

| Document | Status | What it covers |
|---|---|---|
| [cli-tools.md](cli-tools.md) | Current | Offline/RPC audit CLIs and repository verifiers |
| [donor-auditing.md](donor-auditing.md) | Current | Audit playbook for grant agencies, funders and external auditors |
| [kyc-kyb-operations.md](kyc-kyb-operations.md) | Current | Donor KYC, organisation KYB, verifier decisions, expiry, revocation, privacy and reconciliation |
| [kyc-kyb-threat-model.md](kyc-kyb-threat-model.md) | Current | Trust boundaries, abuse cases and production deployment gates |
| [kyc-kyb-reconciliation-checklist.md](kyc-kyb-reconciliation-checklist.md) | Current | Periodic reconciliation of verifier access, decisions, expiries and provider controls |
| [kyc-kyb-data-protection-standard.md](kyc-kyb-data-protection-standard.md) | Current | Protection requirements for off-chain identity and case data |

## KYC/KYB examples and project presentation

| Document | Status | What it covers |
|---|---|---|
| [kyc-kyb.md](kyc-kyb.md) | Example and implementation guide | SEP-10 authentication, SEP-12 customer lifecycle, reviewed registry attestation and revocation |
| [kyc-testnet.md](kyc-testnet.md) | Testnet walkthrough | Deploy, approve, query and revoke demo verification; treasury funding gate |
| [kyc-kyb-evaluation-matrix.md](kyc-kyb-evaluation-matrix.md) | Challenge evidence | Rubric mapping, live-demo evidence and external completion gates |
| [pitch-kyc-kyb.md](pitch-kyc-kyb.md) | Presentation | Project summary, implemented scope, Testnet status, privacy boundaries and demo script |
| [languages-and-technologies.md](languages-and-technologies.md) | Reference | Language distribution and responsibilities of Rust, Python, TypeScript, Shell and Make |
| [web-demo.md](web-demo.md) | User guide | Read-only KYC/KYB browser demo and local execution |

Per-contract interface references live beside the code in each `contracts/<name>/README.md`.
Security reviews are in [`../audits/`](../audits/). The documentation site also contains
English and Spanish guides and diagrams: [truway.gitbook.io/docs](https://truway.gitbook.io/docs).

## License

The repository includes the full [Apache License, Version 2.0](../LICENSE). See the root [README](../README.md) for the project license reference.
