const LEDGERS_PER_DAY = 17_280;

async function rpcJson(rpcUrl, method, fetchImpl) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required to query Soroban RPC.');
  }
  const res = await fetchImpl(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method }),
  });
  if (!res.ok) {
    throw new Error(`Soroban RPC ${method} returned HTTP ${res.status}.`);
  }
  const body = await res.json();
  if (!body || typeof body !== 'object') {
    throw new Error(`Soroban RPC ${method} returned an invalid JSON payload.`);
  }
  if (body.error) {
    throw new Error(`Soroban RPC ${method} error (${body.error.code}): ${body.error.message}`);
  }
  if (!body.result || typeof body.result !== 'object') {
    throw new Error(`Soroban RPC ${method} response is missing result.`);
  }
  return body.result;
}

/**
 * Queries Soroban RPC `getHealth` and `getLatestLedger` and computes the event/ledger
 * retention window exposed by the RPC provider.
 */
export async function fetchNetworkHealth({ rpcUrl, fetchImpl = globalThis.fetch }) {
  if (!rpcUrl || typeof rpcUrl !== 'string') {
    throw new Error('Missing rpcUrl for network health check.');
  }

  const health = await rpcJson(rpcUrl, 'getHealth', fetchImpl);
  const latest = await rpcJson(rpcUrl, 'getLatestLedger', fetchImpl);

  const latestLedger = Number.isInteger(latest.sequence) ? latest.sequence : health.latestLedger ?? null;
  const oldestLedger = Number.isInteger(health.oldestLedger) ? health.oldestLedger : null;
  const retentionLedgers =
    Number.isInteger(health.ledgerRetentionWindow)
      ? health.ledgerRetentionWindow
      : latestLedger !== null && oldestLedger !== null
        ? Math.max(0, latestLedger - oldestLedger)
        : null;

  return {
    healthy: health.status === 'healthy',
    status: health.status ?? 'unknown',
    protocolVersion: latest.protocolVersion ?? null,
    latestLedger,
    oldestLedger,
    retentionLedgers,
    approxRetentionDays:
      retentionLedgers !== null ? Number((retentionLedgers / LEDGERS_PER_DAY).toFixed(2)) : null,
  };
}
