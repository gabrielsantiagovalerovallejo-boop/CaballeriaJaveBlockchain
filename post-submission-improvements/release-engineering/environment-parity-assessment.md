# Environment parity assessment

## Environments in scope

| Environment | Purpose | Important distinction |
|---|---|---|
| Local development | Build, test and inspect source | Local configuration and credentials are not deployment evidence. |
| Stellar Testnet | Current contract demonstration | Public test network; balances and assets are not production funds. |
| Mainnet | Potential future production environment | No PACTO Mainnet deployment is claimed. |
| Vercel demo | Public read-only interface | Reads Testnet; it is not a contract execution environment. |

## Parity dimensions to compare

- Source commit and contract version.
- Rust, Soroban SDK and build toolchain versions.
- WASM hash and artifact provenance.
- Contract IDs and network passphrases.
- RPC and explorer endpoints.
- Token contract IDs and configured foundation subject.
- Secrets and signer custody arrangements.
- Frontend build revision and data-source configuration.

## Current evidence boundary

The deployment manifest records the active Testnet instances and marks their builds `build_verified: false`. The public demo is a read-only interface. Do not infer that local, Vercel and on-chain artifacts are byte-for-byte identical without corresponding build and deployment evidence.

## Future use

Before any environment promotion, compare the dimensions above and record differences explicitly. This document does not change environment configuration.
