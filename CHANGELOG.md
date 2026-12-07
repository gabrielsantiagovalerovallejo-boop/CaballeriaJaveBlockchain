# Changelog

All notable changes are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Documentation
- Establish **PACTO** as the canonical project name and the KYC/KYB hackathon solution by Juanda y Santi.
- Rewrite the root README and submission guide to explain the problem, value proposition, actors, end-to-end SEP-10 / SEP-12 / Soroban flow, treasury authorization rule, public demo, Testnet evidence and disclosed limitations.
- Add a central PACTO project overview and reorganize the documentation index around evaluator, developer and operator journeys.
- Align the pitch, Legacy Ledger introduction, web application README and live-demo guide with the PACTO project identity.
- Preserve the distinction between the PACTO KYC/KYB trust layer and the inherited/integrated Proof of Spend budget-execution components.
- Keep the historical evidence boundaries explicit: Testnet only, unverified WASM provenance, manual historical registry decisions, simulated funding-gate checks and human-reviewed SEP-12-to-address binding.

### Existing implementation context

The repository includes the Soroban `kyc-registry` and KYC-gated `budget-treasury`, SEP-10 / SEP-12 clients, audit utilities, and a read-only production web demo. This documentation consolidation does not change contracts, deployment artifacts, tests, or the live Vercel application.
