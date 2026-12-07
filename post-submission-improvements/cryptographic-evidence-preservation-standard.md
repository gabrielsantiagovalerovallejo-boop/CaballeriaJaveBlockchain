# Cryptographic Evidence Preservation Standard

## 1. Purpose

This standard proposes how PACTO-related technical and financial evidence can be preserved with integrity, provenance, and reproducibility. It focuses on records such as source snapshots, build artifacts, deployment manifests, transaction data, and audit materials.

It does not claim that a formal evidence vault, timestamping service, immutable archive, or independent evidence-preservation process currently exists.

## 2. Evidence integrity versus truth

A cryptographic digest can help determine whether a file has changed since the digest was recorded. It does not prove:

- Who originally created the file.
- Whether the source data was truthful.
- Whether collection was complete.
- Whether the timestamp is trustworthy.
- Whether the interpretation is correct.
- Whether the underlying system was secure.

Integrity, authenticity, provenance, completeness, and interpretation must be assessed separately.

## 3. Evidence classes

Potential evidence classes include:

- Source code snapshots and commit identifiers.
- Compiled contract artifacts and build metadata.
- Deployment manifests and network transaction references.
- Contract interface and event specifications.
- Test reports and simulation output.
- Confirmed transaction and ledger records.
- Audit findings and remediation evidence.
- Human verifier decisions and institutional approvals.
- Incident and reconciliation records.

Classify each item by sensitivity and retention needs. Do not place private keys, secret seeds, passwords, recovery phrases, or unnecessary personal identity documents in a public evidence archive.

## 4. Preservation metadata

For each item, record:

| Field | Purpose |
|---|---|
| Evidence identifier | Stable reference |
| Description | What the item represents |
| Source | Repository, network, system, or custodian |
| Collection method | How it was obtained |
| Collection timestamp | When it was captured |
| Event timestamp | When the underlying event occurred |
| Environment | Testnet, Mainnet, local, or other |
| Original filename and format | Identifies the source representation |
| Digest algorithm and value | Supports integrity checks |
| Related commit or transaction | Links to primary evidence |
| Custodian and access class | Defines responsibility |
| Limitations | Missing data, uncertainty, or provider retention |

Use an approved digest algorithm and record its name. Never silently replace a preserved item; create a new version and link it to the prior record.

## 5. Preservation workflow

1. Identify the evidence question and authoritative source.
2. Collect the original item.
3. Record source, time, environment, and acquisition method.
4. Preserve the original in a controlled location.
5. Calculate a digest and record the algorithm.
6. Restrict access according to sensitivity.
7. Create derived copies for analysis.
8. Record transformations and annotations separately.
9. Periodically verify integrity where justified.
10. Retain or dispose of the item according to approved policy.

A digest should be calculated after acquisition and before analytical modification. If the item is transformed, preserve the original and calculate a separate digest for the derivative.

## 6. Reproducibility and provenance

For build evidence, connect source commit, toolchain, dependency versions, build instructions, artifact digest, and deployment reference. A matching digest supports identity of the artifact, but the process must also establish how the artifact was produced.

For on-chain evidence, record network, transaction hash, ledger context, source endpoint, retrieval time, and query scope. RPC provider history may be incomplete or time-limited; an exported query should not be described as a complete permanent archive without validation.

## 7. PACTO-specific evidence labels

Keep these categories separate:

- Source code present in the repository.
- Artifact built locally or by a documented process.
- Transaction simulated without broadcast.
- Transaction submitted to the network.
- Transaction confirmed by network evidence.
- Artifact provenance independently verified.
- Security review or external audit completed.

PACTO's current deployment manifest records active builds with `build_verified: false`. Submitted `fund` evidence includes `--send=no` simulations. These facts must not be upgraded to stronger evidence labels through wording alone.

## 8. Privacy and access

Public blockchain evidence may be linkable to individuals. Off-chain identity evidence, reviewer notes, and personal data require access controls and a lawful purpose. Public repositories should contain only information suitable for public disclosure.

## 9. Adoption checklist

- [ ] Define evidence classes and sensitivity.
- [ ] Choose approved storage and access controls.
- [ ] Standardize collection metadata.
- [ ] Record digest algorithm and value.
- [ ] Preserve originals and version derivatives.
- [ ] Connect source, build, deployment, and transaction evidence.
- [ ] Document RPC and archive completeness limitations.
- [ ] Establish integrity review and retention procedures.

## 10. Status

This is a proposed standard. It does not establish that PACTO currently uses cryptographic timestamping, immutable storage, a trusted archive, or an evidence-management platform.
