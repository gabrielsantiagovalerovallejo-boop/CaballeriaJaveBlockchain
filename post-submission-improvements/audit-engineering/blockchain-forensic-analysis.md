# Blockchain forensic analysis methodology

## Purpose

This guide describes a repeatable, read-only method for examining PACTO evidence on Stellar Testnet. It does not introduce a forensic tool or claim that an investigation has been performed.

## Evidence sources

1. The active and retired deployment records in [testnet.json](../../../deployments/testnet.json).
2. Transaction hashes and links recorded in the deployment manifest and project documentation.
3. Stellar Expert transaction pages and public Stellar RPC responses.
4. Soroban contract state and events, interpreted against the deployed contract version.
5. Repository source at the commit associated with the deployment, where that association is recorded.

## Investigation sequence

1. Record the question, network, contract ID, transaction hash and investigation date.
2. Confirm that the contract ID belongs to the active deployment rather than a retired instance.
3. Open the transaction on a Testnet explorer and record its success/failure, ledger and operation context.
4. Compare the observed operation with the relevant contract interface and event reference.
5. Where state is relevant, query the current contract state separately; do not assume current state equals historical state.
6. Record any unavailable RPC history, missing source provenance or ambiguity.
7. Preserve links and identifiers so another reviewer can repeat the inspection.

## Interpretation safeguards

- A successful transaction proves that the network accepted the transaction; it does not prove the truth of an off-chain identity claim.
- A simulation or rejected transaction is not a confirmed on-chain state change.
- An event is evidence emitted by contract execution, not proof that an off-chain payment or physical delivery occurred.
- Current state may have changed since a historical transaction.
- Retired deployments must not be used as evidence for the active integrated KYC/KYB path.

## Investigation record

For each case capture: question, network, contract ID, transaction hash, ledger, result, relevant event, source commit (if known), explorer/RPC link, interpretation and limitations.
