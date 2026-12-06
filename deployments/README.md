# Deployments

One manifest per network. A manifest is the source of truth for which contract instances
belong to this repository.

| File | Network |
|---|---|
| [testnet.json](testnet.json) | Stellar testnet |
| [mainnet.json](mainnet.json) | Stellar mainnet (public network) |

Fields per contract instance:

| Field | Meaning |
|---|---|
| `contract_id` | Deployed contract address (`C...`) |
| `wasm_hash` | SHA-256 of the installed WASM; rebuild `source_commit` to check it |
| `source_commit` | Commit of this repository the WASM was built from |
| `version` | Optional crate version deployed (e.g. `0.4.0`) |
| `deployed_at` | Deployment date (ISO 8601) |
| `deployer`, `deployed_by` | Account or process that paid for the deployment. It is not a member of the treasury |
| `admins` | Admin addresses passed to the treasury constructor |
| `primary_verifier` | Primary verifier address passed to the KYC registry constructor |
| `token`, `token_symbol` | Asset the treasury holds and its code |
| `event_schema` | Standard declared in the contract meta |
| `build_verified` | `true` when deployed from a SEP-55 attested release WASM (`--wasm`), `false` for local builds |
| `release` | Release tag that produced and attested the WASM (`null` for local builds) |
| `purpose`, `evidence` | Optional: why the instance exists, and transactions that show it working |
| `superseded_by` | Set on entries moved to `retired`, pointing to the replacement `contract_id` |

`scripts/deploy.sh` writes treasury fields; `scripts/deploy-kyc-registry.sh` builds and deploys
the KYC registry with the primary verifier's own CLI identity and records `primary_verifier`.
Both scripts move a previous instance under the same name to `retired`, with `superseded_by`.

**Policy:** only instances deployed under Truway-controlled keys are listed. Instances under
`retired`, and any deployed before this repository existed, must not be used.
