# RPC Provider Data Assurance Framework

## 1. Purpose

This framework proposes how PACTO operators and reviewers should assess the reliability, completeness, and limitations of Stellar RPC data sources. It recognizes that RPC services are dependencies and that event-history retention may be limited.

This is a proposed framework, not a claim that PACTO currently operates multiple RPC providers, a permanent archive, or a high-availability data platform.

## 2. Data-source inventory

For each provider or endpoint, record:

- Provider and endpoint identity.
- Network and environment.
- Data types queried.
- Authentication and access model.
- Retention and pagination behavior.
- Rate limits and service constraints.
- Availability and incident communication.
- Data export or archival capabilities.
- Contractual and privacy considerations.
- Operational owner and fallback options.

Do not expose API credentials in public documentation or logs.

## 3. Assurance dimensions

Assess each source for:

1. **Authenticity:** is the endpoint the intended provider?
2. **Network correctness:** does it return the expected network?
3. **Completeness:** are the requested ledgers, transactions, and events fully represented?
4. **Consistency:** do repeated queries and corroborating sources agree?
5. **Freshness:** how far behind current network state is the data?
6. **Retention:** how long is historical data available?
7. **Availability:** what happens during outage or throttling?
8. **Interpretability:** are event schemas and contract identifiers understood?

A successful API response alone does not prove historical completeness.

## 4. Query evidence

A future evidence record should preserve query scope, filters, pagination details, retrieval time, provider, network, returned ledger range, and any errors or omissions. For critical claims, corroborate transaction and ledger references using additional authoritative network evidence where practical.

## 5. Event-history limitations

RPC event history may have provider-specific retention windows. A query returning no event does not necessarily prove that the event never occurred. It may be outside the retention window, excluded by filters, or unavailable due to pagination or indexing behavior.

For long-term audit needs, define a separately governed archival process and validate its coverage against known transaction and ledger references.

## 6. Failure handling

Define how clients behave during timeout, rate limiting, stale response, partial pagination, malformed data, provider outage, and network mismatch. Critical financial or identity decisions should not rely on a stale or incomplete view without an explicit limitation and review.

## 7. PACTO-specific considerations

The project uses Stellar Testnet and is an MVP. Any displayed status or event history should identify its network context and data source. Do not represent a provider query as an immutable project-owned archive unless that archive has actually been built and verified.

## 8. Adoption checklist

- [ ] Inventory RPC providers and endpoints.
- [ ] Record network identity and query scope.
- [ ] Document retention, pagination, and rate limits.
- [ ] Define freshness and completeness checks.
- [ ] Establish outage and fallback behavior.
- [ ] Preserve query metadata for material evidence.
- [ ] Validate archival completeness if long-term retention is required.
- [ ] Review provider changes and incidents.

## 9. Status

This framework does not claim that PACTO has redundant RPC infrastructure, guaranteed service levels, or a complete historical event archive.
