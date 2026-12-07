# Artifact provenance documentation

## Current deployment evidence

The deployment manifest is the source of truth for contract IDs, WASM hashes, source commit references and deployment metadata. The active Testnet entries currently identify:

- `budget-treasury` v0.5.0
- `kyc-registry`

Both active entries record `build_verified: false` and no release attestation. They are described as local Testnet builds, not SEP-55-attested release artifacts.

## Provenance fields

For each future artifact, reviewers should be able to identify:

1. Repository and source commit.
2. Contract name and declared version.
3. Build environment and toolchain versions.
4. Build command and relevant feature flags.
5. Resulting WASM SHA-256 hash.
6. Network and deployed contract ID.
7. Deployment transaction and ledger, where available.
8. Independent verification or attestation status.

## Verification principle

A source commit reference alone does not prove that a deployed WASM binary was built from that source. A matching hash and reproducible build process provide stronger evidence; an attestation should identify its signer and verification procedure.

## Current limitation

Do not describe the active builds as independently reproducible or attested unless new evidence is added to the deployment manifest. This page documents the provenance standard and the current manifest's stated limitation; it does not certify the binaries.
