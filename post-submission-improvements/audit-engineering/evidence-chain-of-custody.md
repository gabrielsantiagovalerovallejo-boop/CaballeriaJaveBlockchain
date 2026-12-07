# On-chain evidence chain of custody

## Objective

Provide a documentation protocol for preserving references to public PACTO evidence without changing any contract, transaction or storage behavior.

## Evidence record fields

| Field | Purpose |
|---|---|
| Evidence ID | Stable human-readable reference in an audit report. |
| Network | Identify Stellar Testnet; never infer a network from a shortened ID. |
| Contract ID | Identify the exact deployed instance. |
| Transaction hash | Identify the transaction being reviewed. |
| Ledger | Record the ledger reported by the network. |
| Source reference | Link to the deployment manifest, source commit or report. |
| Captured at | UTC timestamp when the reviewer inspected the evidence. |
| Reviewer | Person responsible for the inspection. |
| Notes | Result, interpretation and known limitations. |

## Handling procedure

1. Obtain identifiers from version-controlled project records or the explorer.
2. Copy the complete transaction hash and contract ID; do not rely on shortened display strings.
3. Record the source URL and inspection date.
4. Preserve the original evidence reference. If a correction is needed, add a new note rather than silently overwriting the prior record.
5. Keep private identity documents and credentials outside this public evidence register.
6. Have a second reviewer independently verify critical references.

## What this does not establish

A chain of custody for public blockchain references does not establish who controlled an off-chain account, whether an identity document was genuine, or whether a real-world donation was delivered. It is a reproducibility practice, not a legal evidence certification.
