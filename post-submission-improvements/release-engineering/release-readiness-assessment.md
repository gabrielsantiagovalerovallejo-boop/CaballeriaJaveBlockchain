# Release readiness assessment

## Purpose

This checklist is intended for a future release review. It does not declare the current Testnet MVP ready for Mainnet.

## Readiness checklist

- [ ] Freeze and identify the source commit.
- [ ] Confirm contract versions and deployment targets.
- [ ] Produce reproducible build records and compare WASM hashes.
- [ ] Resolve or formally accept internal review findings.
- [ ] Obtain an independent security review before Mainnet.
- [ ] Review verifier, admin and treasury signer key custody.
- [ ] Define incident response, recovery and key-rotation procedures.
- [ ] Define privacy, retention and organizational responsibilities.
- [ ] Verify contract storage compatibility and upgrade process.
- [ ] Validate external RPC, anchor and indexer dependencies.
- [ ] Run and archive relevant tests against the release candidate.
- [ ] Confirm documentation, demo and deployment manifest agree.
- [ ] Record explicit approval by accountable project owners.

## Current status context

The repository describes PACTO as a Stellar Testnet MVP. Active deployment entries record `build_verified: false`; internal security reviews are not independent audits; and Mainnet deployment is not claimed.

A release should be marked ready only when each applicable item has dated evidence and an accountable reviewer. An unchecked item must not be silently treated as complete.
