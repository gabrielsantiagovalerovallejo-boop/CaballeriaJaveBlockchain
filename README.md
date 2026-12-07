# Truway Soroban Contracts

[![CI](https://github.com/santimaxx/CaballeriaJaveBlockchain/actions/workflows/ci.yml/badge.svg)](https://github.com/santimaxx/CaballeriaJaveBlockchain/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Docs](https://img.shields.io/badge/docs-truway.gitbook.io-1E42D8.svg)](https://truway.gitbook.io/docs)

Truway is building **Proof of Spend**, an open standard and Soroban reference implementation for accountable budget execution on Stellar. It records how funds are allocated, spent and paid: by project, budget line and funding source, with member approvals and supporting-document evidence. Funders, auditors and oversight bodies can independently inspect the resulting on-chain record.

The current implementation combines the budget-treasury accounting contract with the kyc-registry. The treasury's accounting fund entrypoint requires an active donor KYC approval and an active KYB approval for the foundation configured at deployment. KYC/KYB is therefore an authorization control within the wider budget-execution system, not the whole product.

> **Status: pre-release, testnet only.** `budget-treasury` runs on testnet (see
> [`deployments/testnet.json`](deployments/testnet.json)). Interfaces may change before `v1.0.0`.

> **Submission guide:** start with [`SUBMISSION.md`](SUBMISSION.md) for the project summary, live demo instructions, deployed contract IDs, public evidence and delivery limitations. The [Legacy Ledger project introduction](docs/legacy-ledger-introduction.md) explains the real-world context and ecosystem alignment.

## Proof of Spend

A payment on Stellar proves that money moved. [Proof of Spend](docs/proof-of-spend.md)
(`proof-of-spend/1`) proves what it bought: against which budget line, from which funder, booked
to which account, backed by which document and approved by whom. Any contract can implement it,
and anyone can rebuild a budget execution report or a general ledger from the events alone.

## Demo web en vivo — KYC/KYB

<https://caballeriajaveblockchain-santimaxx.vercel.app>

**[Abrir demo en producción →](https://caballeriajaveblockchain-santimaxx.vercel.app)** · [Guía de la demo](docs/web-demo.md)

La interfaz pública de verificación está en [web/](web/) y se presenta bajo la marca **PACTO**, desarrollada por **Juanda y Santi** para el reto KYC/KYB. La versión pública [desplegada en Vercel](https://caballeriajaveblockchain-santimaxx.vercel.app) incluye el símbolo de apretón de manos y los reconocimientos a Truway, Stellar y The BAF Network, además de:

- Banner **EN VIVO** y consulta automática cada 10 segundos, además de actualización manual.
- Reloj local/UTC, ledger actual, antigüedad de la última lectura y cuenta regresiva.
- Tarjetas independientes para KYC del donante y KYB de la fundación, más el resultado conjunto de `is_pair_verified`.
- Sección “Compruébalo tú mismo” para verificar las seis transacciones históricas, consultar sus detalles y contrastar el estado actual.
- Prueba con cualquier dirección Stellar pública o generación local de una dirección nueva.

La guía completa de funcionamiento, verificación y despliegue está en [docs/web-demo.md](docs/web-demo.md); los archivos específicos de la aplicación están descritos en [web/README.md](web/README.md).

**Ejecutar localmente** (requiere Python 3 e internet):

```bash
cd web
python3 -m http.server 8080
```

Abre [http://localhost:8080](http://localhost:8080). Mantén la terminal abierta mientras se utiliza la página y pulsa `Ctrl+C` para detener el servidor. Se recomienda servirla por HTTP local en lugar de abrir el HTML directamente con doble clic.

**Flujo de demostración:** consulta el estado inicial, muestra el detalle KYC/KYB y verifica las seis transacciones históricas. Si un verificador autorizado cambia un estado en Testnet, espera el siguiente ciclo o pulsa **Actualizar** para observar el nuevo resultado.

La página es de **solo lectura**: usa Stellar SDK en el navegador para consultar `get_verification` e `is_pair_verified` mediante simulaciones RPC. No requiere wallet ni claves, no firma ni envía transacciones y no ejecuta `fund`. El banner indica que ambas verificaciones cumplen la condición del registro; no significa que se haya transferido dinero. Si el RPC o el CDN no están disponibles, la consulta mostrará un error. La explicación técnica completa está en [`docs/web-demo.md`](docs/web-demo.md).


## Contracts

| Contract | Status | What it does | Reference |
|---|---|---|---|
| `budget-treasury` | Active, Stellar Testnet (v0.5.0, deployed 2026-12-06) | Proof of Spend treasury with budget lines, proposals, two-member approval, expenses/payments and a mandatory donor-KYC + configured-foundation-KYB gate on fund | [README](contracts/budget-treasury/README.md) |
| `kyc-registry` | Active, Stellar Testnet (deployed 2026-12-06) | On-chain KYC/KYB status registry with expiry, revocation, primary verifier and authorised delegates | [README](contracts/kyc-registry/README.md) |
| `fund-tracker` | Legacy | Budget allocated to each project, attested by the platform | [README](contracts/fund-tracker/README.md) |
| `expense-anchor` | Legacy | Expenses anchored by the platform with the hash of their receipt | [README](contracts/expense-anchor/README.md) |
| `sbt-badge` | Legacy | Non-transferable reputation badges | [README](contracts/sbt-badge/README.md) |

The language and tooling rationale is documented in
[Languages and implementation technologies](docs/languages-and-technologies.md).

The KYC/KYB implementation walkthrough and challenge evidence map are in
[`docs/kyc-kyb.md`](docs/kyc-kyb.md),
[`docs/kyc-kyb-evaluation-matrix.md`](docs/kyc-kyb-evaluation-matrix.md), and the
[project pitch](docs/pitch-kyc-kyb.md).

## KYC/KYB verification — completed Stellar Testnet delivery

### 1. Scope and delivery status

The repository's primary deliverable is the **Proof of Spend** budget-execution contract, complemented by a donor KYC / foundation KYB registry that gates the treasury's accounting fund entrypoint. The active Testnet deployment is recorded in deployments/testnet.json: budget-treasury v0.5.0 and kyc-registry, both deployed on 2026-12-06. The treasury is configured for the foundation subject recorded in that manifest and requires the donor/foundation pair to be verified before fund can execute.

The KYC/KYB demonstration also includes SEP-10 authentication and SEP-12 submissions for fictional donor and foundation profiles, a read-only browser demo, registry approval/revocation evidence and automated tests. The anchor's SEP-12 response and the on-chain verifier decision are distinct steps: the historical demo decisions were written with set_status; the repository additionally provides the reviewed kyc_attest helper for a controlled provider-to-registry workflow. This remains a **Stellar Testnet demonstration**, not a production identity-verification service, mainnet deployment or claim of legal compliance.

### 2. System architecture and execution flow

The workflow separates the anchor's customer-verification record from the on-chain authorization used by the treasury:

1. **Anchor service discovery and authentication.** The client discovers the anchor service configuration and authenticates a Stellar account with `testanchor.stellar.org` using SEP-10. It validates the challenge response and anchor signature, signs with the local testnet account, and obtains the JWT required for authenticated customer requests.
2. **Customer submission and status.** Fictional donor and foundation customer profiles are submitted through SEP-12. The anchor returned `ACCEPTED` for both submissions. The customer records, customer IDs, JWTs, names and identity documents remain off-chain.
3. **Registry attestation.** Donor KYC and foundation KYB are represented as separate records in `kyc-registry`. For the recorded demonstration, verifier decisions were written directly with `set_status`; the anchor's SEP-12 response was **not automatically synchronized** to the registry through `kyc_attest`.
4. **Treasury authorization.** The KYC-gated `budget-treasury` checks the donor's KYC status and the foundation's KYB status through the registry's pair-verification interface before accepting its accounting `fund` operation. Both counterparties must be verified and their approvals must be active and unexpired. A failed check returns `Error #18` (`CounterpartyNotVerified`).

SEP-10 establishes control of a Stellar account; it does not, by itself, establish the account holder's legal identity. Binding an SEP-12 customer case to a Stellar address therefore remains an off-chain, human-reviewed operation in this demonstration.

### 3. Testnet deployment inventory

| Contract | Contract ID | Current deployment record |
|---|---|---|
| `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` | [`deployments/testnet.json`](deployments/testnet.json) |
| KYC-gated `budget-treasury` v0.5.0 | `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR` | [`deployments/testnet.json`](deployments/testnet.json) |

The deployment manifest at [`deployments/testnet.json`](deployments/testnet.json) records the deployment metadata, including contract identifiers, WASM hashes, source revisions and configuration. Both currently deployed artifacts are marked `build_verified: false` and have no SEP-55 release attestation. They are local Testnet builds, not provenance-verified release artifacts. The manifest is the source of truth for current IDs, hashes, source revisions and configuration.

### 4. On-chain verification lifecycle

The following Testnet transactions provide the public evidence for the recorded KYC/KYB state changes.

| Verification subject | State transition | Transaction |
|---|---|---|
| Donor KYC | Approved | [View transaction](https://stellar.expert/explorer/testnet/tx/6140557ccc454ddf919945edbb3c9c88b03e161f5589bdce967093d36d639eaf) |
| Foundation KYB | Approved | [View transaction](https://stellar.expert/explorer/testnet/tx/22fc76f41924eabc19829a28db9ce0d57431feffb22178f722a75ca79181a52f) |
| Foundation KYB | Revoked | [View transaction](https://stellar.expert/explorer/testnet/tx/df6bf2104cfd68e6519b4ad0a154fca5afb1ff15db6b419aef733dc4de484ec8) |
| Foundation KYB | Re-approved | [View transaction](https://stellar.expert/explorer/testnet/tx/daaa2788ff8028a20e01a890d0345dbaaf45b3b42204b06aa66b77ddda005f98) |
| Donor KYC | Revoked | [View transaction](https://stellar.expert/explorer/testnet/tx/84f0ab7cb879ea795312e8b74cfb758eee804ccb0e6c138274d3e1b7f32c8ee5) |
| Donor KYC | Re-approved | [View transaction](https://stellar.expert/explorer/testnet/tx/f8c40298f3d37b1bc7642b59e4ccac1ccb18933fa59a45365880c29a3599c4fb) |

These records demonstrate that donor KYC and foundation KYB are maintained as distinct verification states and that each can be revoked and subsequently approved again.

### 5. Treasury funding-gate validation

The recorded funding-gate checks used Stellar CLI simulations with `--send=no`; **those checks did not broadcast funding transactions**. The active v0.5.0 Testnet treasury is configured with the KYC gate, but this documentation does not claim that a real donor funding transaction was broadcast.

| Donor KYC | Foundation KYB | Simulated result |
|---|---|---|
| Approved and active | Approved and active | `fund` succeeds |
| Revoked | Approved and active | Rejected: `Error #18` — `CounterpartyNotVerified` |
| Approved and active | Revoked | Rejected: `Error #18` — `CounterpartyNotVerified` |

The results confirm that the funding gate requires both sides of the donor–foundation relationship to be verified. The contract also checks that the donor and foundation are distinct addresses.

**Enforcement boundary:** this control applies to the treasury's accounting `fund` entrypoint. Soroban cannot intercept arbitrary direct token transfers sent to the treasury address; such transfers are not treated as project funding by this gated operation.

### 6. Protocol, registry and security implementation

The repository implementation includes the following capabilities:

- SEP-1 anchor service discovery for `KYC_SERVER`, including the documented `TRANSFER_SERVER` fallback.
- SEP-10 challenge validation, anchor-signature verification, local account signing and JWT handling.
- SEP-12 customer creation/update, status polling, `NEEDS_INFO` requirements discovery, optional binary file upload, metadata reconciliation and authenticated customer deletion.
- Provider-outcome mapping to registry states, with tooling for reviewed approval, rejection, revocation, expiry and read-back checks.
- Separate `Kyc` and `Kyb` records; primary-verifier and authorised-delegate controls; two-step primary-verifier rotation; public decision events and signer attribution.
- HTTPS-only provider communication, disabled redirects, bounded request/response sizes, request timeouts, strict response parsing, file-signature checks and generic errors that avoid exposing private provider responses.
- A `User-Agent` header in the anchor clients to support requests through the anchor's Cloudflare protection.

**Privacy boundary:** the on-chain registry stores the Stellar subject address, verification type, status and expiry. SEP-12 customer IDs, JWTs, names, identity documents and other personal data remain off-chain and must not be committed to Git. Stellar addresses, verification types, statuses, expiries, verifier addresses and historical events are public ledger data.

### 7. Automated test results

The test results recorded for this delivery are:

- **43 Rust tests passing**
- **152 Python tests passing**

The repository documents `make ci` as its local quality gate and `make test-kyc` as the KYC-focused test command. The counts above are the results recorded for the completed project run; they are not a claim that every future GitHub Actions run is passing.

### 8. Limitations and operational considerations

- **Network scope:** deployments, demo signers and credentials are Testnet-only and must not be reused on Mainnet.
- **Build provenance:** both deployed WASM artifacts have `build_verified: false`; they are not reproducible, provenance-attested SEP-55 release artifacts.
- **Attestation workflow:** the demonstrated registry states were written using `set_status`. Automated synchronization from SEP-12 through `kyc_attest` was not part of the recorded end-to-end run.
- **Funding evidence:** success and rejection were validated using `--send=no` simulations. No `fund` transaction was broadcast as part of these checks.
- **Identity-to-address binding:** associating an SEP-12 customer case with a Stellar address requires a documented, human-reviewed off-chain process. SEP-10 proves account control, not legal identity.
- **Ledger transparency:** revocation changes the active verification state but does not erase historical ledger events or previously recorded public metadata.
- **External data governance:** encryption, access control, retention, backups and deletion of anchor/provider data depend on the external systems; this repository does not establish how those systems are configured.
- **Verifier governance:** operational separation of intake, review and signing is documented, but the contract does not cryptographically enforce independent human review for every attestation.
- **Treasury enforcement:** the KYC/KYB restriction protects the accounting `fund` method, not arbitrary token transfers to the contract address.

For further detail, see the [KYC/KYB implementation walkthrough](docs/kyc-kyb.md), [evaluation matrix](docs/kyc-kyb-evaluation-matrix.md), [operations runbook](docs/kyc-kyb-operations.md), [trust controls](docs/kyc-kyb-trust-controls.md), [data-protection standard](docs/kyc-kyb-data-protection-standard.md), and [KYC registry internal review](audits/2026-12-03-kyc-registry-internal-review.md). The internal review is not an independent security audit.

### 9. Contribution record

This repository is a fork. The [team contribution evidence note](docs/kyc-kyb-team-contributions.md) documents the teammate's KYC/KYB-related work and links to author-filtered repository history. That history records 130 commits by `PilotK300`, covering registry tests, interface/event parity checks, the registry review, ADRs and technical documentation, deployment-manifest validation, status tooling and CI integration. The 130 commits span broader repository work and should not be interpreted as 130 KYC/KYB-specific commits.

The delivery work attributed to `santimaxx` in this project includes deployment and configuration of the Testnet KYC registry and gated treasury, execution of the SEP-10/SEP-12 anchor flow with fictional donor and foundation profiles, the `User-Agent` compatibility change for anchor requests, and execution/documentation of the bilateral funding-gate simulations and verification-state evidence.

Legacy contracts follow the server-attested model of ADR 0002, superseded by
[ADR 0003](docs/adr/0003-members-sign-proof-of-spend.md). They get no new deployments and will be
removed once the platform no longer calls them.

## How it fits together

```
Organisation members (admins, approvers, field operators)
  │  each signs with their own key
  ▼
Truway platform (closed source)
  │  builds transactions, stores documents; deploys but is never a member
  ▼
budget-treasury   propose · approve · reject · fund        (one instance per organisation)
  │
  └── Proof of Spend events ──► funders, auditors, oversight bodies, public explorer
```

Every budget line, expense, payment, membership change and upgrade is proposed by one member and
approved by a different one. By design Truway cannot move funds, approve or upgrade: it is never a
member. Details in [`docs/architecture.md`](docs/architecture.md).

> **On testnet today**, while per-person signing is being built, the members of the demo instance
> are demo signers whose keys the platform holds ([ADR 0003](docs/adr/0003-members-sign-proof-of-spend.md),
> point 4). They are labelled as such in the app and are never used on mainnet.

## Verify a record

No account and no permission are needed. With the [Stellar CLI](https://developers.stellar.org/docs/tools/cli):

```bash
# 1. The contract claims to follow Proof of Spend
stellar contract info meta --contract-id <CONTRACT_ID> --network testnet   # event_schema = proof-of-spend/1

# 2. The supporting document is the one that was approved
shasum -a 256 invoice.pdf                                                   # compare with receipt_hash in the event

# 3. That document backs exactly one record
stellar contract invoke --id <CONTRACT_ID> --network testnet -- receipt_use --receipt_hash <HASH>
```

The current instance is listed in [`deployments/testnet.json`](deployments/testnet.json). The
[documentation site](https://truway.gitbook.io/docs/desarrolladores/arquitectura) has the
architecture, signing and deployment diagrams. To find
events, check the WASM against its source and read the approvals, follow
[`docs/verification-spec.md`](docs/verification-spec.md).

## Known limits

Published on purpose, so nobody has to discover them in the code.

- **A supporting document is single use within one treasury**, not across treasuries. Each
  organisation has its own instance, so the same invoice could be filed in two organisations. A
  shared registry is planned (see the roadmap).
- **`receipt_hash` identifies the file, not the invoice.** Two photos of the same paper invoice
  hash differently. The shared registry will also index electronic invoices by their tax
  authority identifier (the CUFE in Colombia).
- **An expense paid outside the ledger is attested, not proven.** `RecordExpense` proves that two
  members approved it, against which budget line and with which document; not that the bank
  transfer or cash payment happened. `payment_ref` links the external evidence for auditors.
- **Binding an address to a real person happens off the ledger.**
- **Governance is not final:** one admin approver besides the proposer can add members or
  replace the code; there is no timelock, no proposal expiry and no pause yet. Readers see every
  upgrade through `contract_upgraded`, emitted before the code changes.

Findings and their status: [internal review of 2026-11-07](audits/2026-11-07-budget-treasury-internal-review.md).
It is an internal review, not an independent audit.

## Repository layout

```
.
├── contracts/
│   ├── budget-treasury/  Proof of Spend reference implementation
│   ├── kyc-registry/     On-chain KYC/KYB verification registry
│   └── fund-tracker/, expense-anchor/, sbt-badge/   legacy
├── packages/
│   └── common/           truway-common: shared TTL policy and KYC registry interface
├── docs/                 Proof of Spend, KYC/KYB, architecture, events, storage, verification, ADRs
├── deployments/          Contract IDs and WASM hashes per network
├── scripts/              Build, deploy and bindings scripts
├── bindings/             Generated TypeScript client
├── examples/             Read-only Proof of Spend and SEP-12/KYC scripts
├── tests/                Python tests for KYC/SEP-12 and repository scripts
└── audits/               Security reviews and their status
```

## Getting started

Requirements:

- Rust through [rustup](https://rustup.rs). The toolchain and the `wasm32v1-none` target are
  pinned in [`rust-toolchain.toml`](rust-toolchain.toml) and install on first use.
- [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 27 (pinned in CI).

```bash
make test           # unit tests for every contract
make test-kyc       # kyc-registry Rust tests and Python SEP-12/registry tests
make test-examples  # Node.js read-only Proof of Spend example tests
make lint           # rustfmt and clippy, warnings as errors
make build          # release WASM in target/wasm32v1-none/release/
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Design decisions are recorded as ADRs in
[`docs/adr/`](docs/adr/). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Security

Please do not open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md) for how
to report one, and [`audits/`](audits/) for past reviews.

## Roadmap to mainnet

- [x] `budget-treasury`: two signers on every change, budgets per funding source, single-use
  supporting documents, typed errors, events that follow Proof of Spend
- [x] Testnet deployment under Truway-controlled keys, with the deployer outside the treasury
- [x] Internal review of `budget-treasury` ([report](audits/2026-11-07-budget-treasury-internal-review.md))
- [x] Generated TypeScript client and deploy script
- [ ] Per-person signing in the platform (no demo signers)
- [ ] Approval by several admins and a timelock for membership and code changes; proposal
  expiry; pause
- [ ] Shared supporting-document registry across treasuries, indexing electronic invoices by
  their tax authority identifier
- [ ] Proof of Spend `v1.0` with public feedback, and a read-only reference indexer
- [ ] Reproducible builds with source verification (SEP-55)
- [ ] Independent security review
- [ ] Mainnet deployment
- [ ] Removal of the legacy contracts

## Use of AI

We use AI coding assistants to draft code, tests and documentation. Every change is reviewed
and tested by the team before merge. Commits written with substantial AI assistance carry a
`Co-Authored-By` trailer.

## Maintainers

[@emanuelbenavile](https://github.com/emanuelbenavile) · [@angel1901](https://github.com/angel1901) ·
[@jairoamayac](https://github.com/jairoamayac)

## License

[Apache-2.0](LICENSE).
