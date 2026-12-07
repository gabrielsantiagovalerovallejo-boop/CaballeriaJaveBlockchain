# On-Chain Transaction Evidence Verification Guide

## Purpose and status

This guide proposes a disciplined method for evaluating claims about Stellar transactions associated with PACTO. It distinguishes transaction intent, simulation, submission, ledger inclusion, and application-level interpretation.

It is a reference procedure, not evidence that a particular donation or funding transaction occurred.

## Evidence stages

Do not collapse these stages into a single statement:

1. Constructed: a transaction envelope or invocation was prepared.
2. Simulated: the network or tooling evaluated the operation without submission.
3. Submitted: a transaction was sent to the network.
4. Included: a ledger record confirms inclusion.
5. Successful: the finalized transaction result indicates success.
6. Interpreted: the relevant operation and emitted events were decoded correctly.
7. Reconciled: the transaction was matched to the relevant business record.

A claim should name the highest stage supported by evidence.

## Verification procedure

- Confirm the network and passphrase context.
- Identify the transaction hash and ledger reference.
- Retrieve the transaction from an appropriate network source.
- Verify inclusion and final result.
- Inspect operations, contract invocation details, and relevant events.
- Confirm the contract identifier and method semantics for the emitting version.
- Compare amounts, asset identifiers, source and destination accounts.
- Record provider, retrieval time, and any missing historical data.
- Link the evidence to a case or accounting reference without exposing sensitive data.

## PACTO-specific boundaries

The documented fund checks include simulations with send disabled, not broadcast funding transactions. The demo is read-only. Do not present screenshots, prepared transaction data, or simulation output as proof of funds transferred.

The fund verification check does not prove that every possible token transfer is gated; direct token transfers may bypass that application path.

## Evidence limitations

RPC providers may have different event retention, indexing delays, and pagination behavior. A missing event in one provider response is not conclusive proof that no event occurred. Corroborate material claims where possible.

## Suggested evidence record

Record network, transaction hash, ledger, source account, destination, asset, amount, contract and method, final result, event references, retrieval source, retrieval time, and reconciliation status.

## Status note

This guide does not certify a transaction, create an archive, or establish that PACTO has processed live donations.