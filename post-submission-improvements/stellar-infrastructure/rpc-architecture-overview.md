# Stellar RPC architecture overview

## Role in PACTO

The web demo is read-only and queries Stellar Testnet to display current registry information and inspect historical transaction evidence. RPC is an external network dependency, not part of the Soroban contract's trusted execution logic.

## Conceptual request path

1. The browser loads the static demo.
2. The demo sends read requests to public Testnet infrastructure.
3. RPC returns ledger, contract-state or transaction/event information, depending on the request.
4. The interface presents the response with its observed freshness.
5. A user may independently open the transaction in a public explorer.

## Operational considerations

- A failed RPC request is a read failure, not a contract state transition.
- A cached or delayed response should not be described as the latest ledger state.
- Event retention limits can prevent reconstruction of older history from a single RPC provider.
- A public explorer and RPC provider are independent interfaces; discrepancies should be recorded and investigated.
- The demo's ten-second refresh interval is a UI polling behavior, not a guarantee of network freshness or finality.

## Production boundary

Durable historical reporting may require a separately operated indexer and retention policy. No indexer or new RPC infrastructure is introduced by this document.
