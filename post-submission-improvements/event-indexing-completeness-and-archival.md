# Event Indexing Completeness and Archival Framework

## 1. Purpose

This document proposes controls for systems that may index Soroban contract events for reporting, monitoring, or audit support. It focuses on completeness, ordering, deduplication, schema interpretation, and long-term preservation.

It is a proposed design reference. It does not claim that PACTO currently operates a dedicated event indexer or permanent event archive.

## 2. Event data is not self-explanatory

An event must be interpreted in context: network, contract identifier, transaction, ledger, event type, topics, data payload, and the contract version that emitted it. A display label or parsed summary should not replace the original event reference.

## 3. Indexing requirements

A future indexer should define:

- Network and contract scope.
- Starting ledger or deployment boundary.
- Event filters and supported schemas.
- Pagination and cursor handling.
- Ordering and duplicate detection.
- Reprocessing and recovery behavior.
- Checkpoint persistence.
- Handling of removed, unavailable, or malformed data.
- Schema versioning and backward compatibility.
- Reconciliation against authoritative transaction references.

## 4. Completeness controls

Completeness should be measured against a defined ledger range and event scope. Record checkpoints, gaps, retries, query errors, and provider limitations. A successful indexing job is not sufficient evidence that all events were captured.

Where possible, reconcile indexed events against known transactions, contract invocations, and ledger ranges. Report coverage and unresolved gaps explicitly.

## 5. Deduplication and ordering

Use stable network-derived identifiers where available, such as transaction and event position references. Do not deduplicate only by event payload because two legitimate events may have identical data.

Preserve original ordering metadata. If records arrive late or are reprocessed, update the derived view without erasing the original acquisition history.

## 6. Schema evolution

For each contract version, document event names, topics, payload fields, and semantic meaning. Changes to event schemas should include compatibility analysis for consumers and indexers.

Do not infer a historical event's meaning from the current source code if the emitting contract version is unknown.

## 7. Archival and retention

A long-term archive should record source provider, retrieval date, network, ledger coverage, query parameters, original response format, integrity metadata, and known gaps. Retention and access must reflect privacy and operational requirements.

An archive is only as complete as its acquisition and verification process. A local copy does not become authoritative merely because it is retained indefinitely.

## 8. PACTO-specific boundaries

PACTO documentation notes RPC event-history retention limitations. Any future indexer or archive must be treated as a separate capability until implemented and tested. Do not claim that the current demo provides complete historical event search.

## 9. Adoption checklist

- [ ] Define index scope and authoritative network.
- [ ] Specify checkpoint and pagination behavior.
- [ ] Establish duplicate and ordering rules.
- [ ] Version event schemas.
- [ ] Monitor gaps and failed retrievals.
- [ ] Reconcile against known transaction references.
- [ ] Preserve original data and acquisition metadata.
- [ ] Publish archive completeness limitations.

## 10. Status

This framework does not implement an indexer, guarantee event completeness, or establish an immutable archive.
