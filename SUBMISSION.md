# Project submission — Truway Proof of Spend + KYC/KYB

**Team:** Juanda y Santi  
**Repository:** [santimaxx/CaballeriaJaveBlockchain](https://github.com/santimaxx/CaballeriaJaveBlockchain)  
**Branch:** main  
**Network:** Stellar Testnet  
**Status:** Pre-release demonstration

## 1. Project summary

Truway's primary deliverable is **Proof of Spend**, a Soroban budget-execution reference implementation. It records project budgets by line and funding source, proposals, approvals by a second member, expenses, payments, supporting-document hashes and auditable on-chain events.

The KYC/KYB registry is an integrated trust control: the active budget-treasury v0.5.0 requires an active donor KYC approval and an active approval for the configured foundation's KYB before its accounting fund entrypoint accepts funding.

## 2. Start here

- [Project overview and technical status](README.md)
- [Legacy Ledger project introduction](docs/legacy-ledger-introduction.md)
- [Documentation index](docs/README.md)
- [System architecture](docs/architecture.md)
- [Proof of Spend specification](docs/proof-of-spend.md)
- [KYC/KYB implementation guide](docs/kyc-kyb.md)
- [KYC/KYB evaluation and evidence matrix](docs/kyc-kyb-evaluation-matrix.md)
- [Live web demo guide](docs/web-demo.md)
- [Web application files](web/README.md)
- [Testnet deployment manifest](deployments/testnet.json)
- [Team contribution evidence](docs/kyc-kyb-team-contributions.md)

## 3. Live read-only demo

**Production URL:** [https://caballeriajaveblockchain-santimaxx.vercel.app](https://caballeriajaveblockchain-santimaxx.vercel.app)

The browser application is maintained in web/ and is presented under the **PACTO** brand, developed by **Juanda y Santi**. Its handshake symbol is embedded in the page assets, and the footer acknowledges Truway, Stellar and The BAF Network. It displays the donor KYC, foundation KYB and pair result from Stellar Testnet. Its current interface includes automatic 10-second refresh, local/UTC clocks, ledger and refresh timing, six historical transaction checks with XDR decoding, and a public-address test tool.

Run locally with Python 3:

    cd web
    python3 -m http.server 8080

Open http://localhost:8080. The application is read-only: it does not connect a wallet, request keys, sign or submit transactions, or call fund/set_status. A permitted status is not evidence that funds moved. See [the detailed demo guide](docs/web-demo.md).

The web directory contains index.html, README.md, vercel.json and .gitignore. The workflow sync-production-demo.yml synchronizes the HTML served by Vercel into web/index.html; auxiliary source-package files are maintained separately in Git.

## 4. Active Testnet contracts

| Contract | Contract ID | Version / role |
|---|---|---|
| budget-treasury | CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR | v0.5.0 — Proof of Spend treasury; KYC gate required |
| kyc-registry | CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX | KYC/KYB status, expiry, revocation and verifier registry |

The deployment manifest is the source of truth for WASM hashes, source revisions, deployer, configuration and deployment date.

## 5. Public Testnet evidence

| Evidence | Transaction |
|---|---|
| Donor KYC approved | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/6140557ccc454ddf919945edbb3c9c88b03e161f5589bdce967093d36d639eaf) |
| Foundation KYB approved | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/22fc76f41924eabc19829a28db9ce0d57431feffb22178f722a75ca79181a52f) |
| Foundation KYB revoked | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/df6bf2104cfd68e6519b4ad0a154fca5afb1ff15db6b419aef733dc4de484ec8) |
| Foundation KYB re-approved | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/daaa2788ff8028a20e01a890d0345dbaaf45b3b42204b06aa66b77ddda005f98) |
| Donor KYC revoked | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/84f0ab7cb879ea795312e8b74cfb758eee804ccb0e6c138274d3e1b7f32c8ee5) |
| Donor KYC re-approved | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/f8c40298f3d37b1bc7642b59e4ccac1ccb18933fa59a45365880c29a3599c4fb) |

The anchor flow used SEP-10 and SEP-12 with fictional donor and foundation profiles; both SEP-12 submissions returned ACCEPTED. The provider response and the on-chain verifier decision are separate: the recorded registry decisions were written with set_status, not automatically synchronized from SEP-12 through kyc_attest during that recorded run.

## 6. Verification and test record

The project README records the completed local test run as **43 Rust tests** and **152 Python tests**. The documented commands are make ci and make test-kyc. These historical counts are not a claim that tests were rerun during this documentation update or that every future GitHub Actions run is passing.

The funding-gate scenarios were checked using Stellar CLI simulations with --send=no: success when both approvals were active, and rejection when either donor KYC or foundation KYB was revoked. These were simulations; no funding transaction was broadcast as part of those checks.

## 7. Important scope and limitations

- Stellar Testnet only; no Mainnet deployment.
- The active treasury gates the accounting fund entrypoint. Soroban cannot intercept arbitrary direct token transfers to the contract address.
- Both active deployment records currently say build_verified: false and have no SEP-55 release attestation.
- SEP-10 proves Stellar account control, not a person's legal identity. The association between a SEP-12 customer case and a Stellar address is an off-chain, human-reviewed step.
- The browser demo is read-only and does not perform a donation or call fund.
- The demo is not a production KYC service, legal-compliance certification or independent security audit.

## 8. Team contribution and repository history

This repository is a fork. See [the team contribution evidence note](docs/kyc-kyb-team-contributions.md) for the documented division of work and author-filtered history. Commit history is supporting evidence of collaboration; it should not imply that every historical commit was made by both team members.

---

**Suggested evaluator path:** read this file, open the root README, inspect the live demo, then consult the deployment manifest and evaluation matrix for implementation details and evidence boundaries.

## 9. Acknowledgements

We would like to thank **Truway** and **JaveBlockchain** for organizing and making this hackathon experience possible, and for giving us the opportunity to learn, build, collaborate and present this project as a team.

We also appreciate the mentors, reviewers and participants who contributed their time, feedback and knowledge throughout the event.

**With gratitude,**  
**Juanda y Santi**

## 10. License

This project is distributed under the **Apache License, Version 2.0**. The complete license text is available in the repository's [LICENSE](LICENSE) file.
