import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXAMPLES_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(EXAMPLES_DIR, '..', '..');

const SCV_SYMBOL = 15;
const HEX_SHA256_RE = /^[0-9a-f]{64}$/;

export const PROOF_OF_SPEND_EVENTS = Object.freeze([
  'budget_set',
  'expense_recorded',
  'payment_executed',
  'project_funded',
  'proposal_created',
  'proposal_executed',
  'proposal_rejected',
  'member_added',
  'member_removed',
  'contract_upgraded',
]);

/**
 * Loads deployment metadata for `budget-treasury` from `deployments/<network>.json`,
 * applying optional environment overrides (`STELLAR_RPC_URL`, `BUDGET_TREASURY_CONTRACT_ID`).
 */
export function loadDeployment(network = process.env.STELLAR_NETWORK || 'testnet', env = process.env) {
  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error(`Unsupported network "${network}". Expected "testnet" or "mainnet".`);
  }

  const manifestPath = resolve(REPO_ROOT, 'deployments', `${network}.json`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const treasury = manifest.contracts?.['budget-treasury'] ?? {};

  return {
    network: manifest.network,
    networkPassphrase: manifest.network_passphrase,
    rpcUrl: env.STELLAR_RPC_URL || manifest.rpc_url || null,
    contractId: env.BUDGET_TREASURY_CONTRACT_ID || treasury.contract_id || null,
    wasmHash: treasury.wasm_hash || null,
    eventSchema: treasury.event_schema || null,
  };
}

/**
 * Computes the lowercase hex SHA-256 digest of a Buffer or Uint8Array.
 */
export function hashBytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Computes the lowercase hex SHA-256 digest of a local supporting document.
 */
export function hashFile(filePath) {
  const fd = openSync(filePath, 'r');
  const hash = createHash('sha256');
  const buffer = Buffer.allocUnsafe(64 * 1024);
  try {
    let bytesRead;
    do {
      bytesRead = readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead > 0) hash.update(buffer.subarray(0, bytesRead));
    } while (bytesRead > 0);
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

/**
 * Normalizes and validates a 32-byte SHA-256 hex digest (optional 0x prefix).
 */
export function normalizeSha256Hex(value) {
  const cleaned = String(value).trim().toLowerCase().replace(/^0x/, '');
  if (!HEX_SHA256_RE.test(cleaned)) {
    throw new Error('Expected a 64-character hex SHA-256 hash.');
  }
  return cleaned;
}

/**
 * Verifies a local supporting document against an expected `receipt_hash`.
 */
export function verifyReceiptHash(filePath, expectedHash) {
  const actualHash = hashFile(filePath);
  const normalizedExpected = normalizeSha256Hex(expectedHash);
  return {
    match: actualHash === normalizedExpected,
    actualHash,
    expectedHash: normalizedExpected,
  };
}

/**
 * Encodes an ASCII symbol name into a base64 Soroban XDR `ScVal::Symbol`
 * (discriminant 15 + 4-byte length + bytes + 4-byte XDR zero padding).
 */
export function encodeScValSymbol(name) {
  if (!name || !/^[A-Za-z0-9_]{1,32}$/.test(name)) {
    throw new Error(`Invalid Soroban symbol "${name}".`);
  }
  const strBytes = Buffer.from(name, 'ascii');
  const paddedLen = Math.ceil(strBytes.length / 4) * 4;
  const buf = Buffer.alloc(8 + paddedLen);
  buf.writeInt32BE(SCV_SYMBOL, 0);
  buf.writeUInt32BE(strBytes.length, 4);
  strBytes.copy(buf, 8);
  return buf.toString('base64');
}

/**
 * Builds a Soroban JSON-RPC 2.0 `getEvents` payload filtered by Proof of Spend event name.
 */
/**
 * Builds a Soroban JSON-RPC getEvents request for any valid contract event symbol.
 */
export function buildGetContractEventsRequest({
  contractId,
  startLedger,
  eventName,
  limit = 50,
  cursor,
}) {
  if (typeof contractId !== 'string' || contractId.trim().length === 0) {
    throw new Error('Missing contractId for getEvents request.');
  }
  if (typeof eventName !== 'string' || !/^[a-z][a-z0-9_]{0,31}$/.test(eventName)) {
    throw new Error('eventName must be a valid Soroban symbol.');
  }
  if (cursor !== undefined && (typeof cursor !== 'string' || cursor.trim() === '')) {
    throw new Error('cursor must be a non-empty string when provided.');
  }
  if (cursor !== undefined && startLedger !== undefined) {
    throw new Error('cursor pagination cannot be combined with startLedger.');
  }
  if (cursor === undefined && (!Number.isSafeInteger(startLedger) || startLedger <= 0)) {
    throw new Error('startLedger must be a positive safe integer.');
  }
  if (!Number.isSafeInteger(limit) || limit <= 0 || limit > 1000) {
    throw new Error('limit must be an integer between 1 and 1000.');
  }
  return {
    jsonrpc: '2.0',
    id: 1,
    method: 'getEvents',
    params: {
      ...(cursor !== undefined ? {} : { startLedger }),
      filters: [
        {
          type: 'contract',
          contractIds: [contractId],
          topics: [[encodeScValSymbol(eventName), '*']],
        },
      ],
      pagination: { ...(cursor !== undefined ? { cursor } : {}), limit },
    },
  };
}

/**
 * Builds a getEvents request restricted to the published Proof of Spend schema.
 */
export function buildGetEventsRequest(args) {
  const eventName = args.eventName ?? 'expense_recorded';
  if (!PROOF_OF_SPEND_EVENTS.includes(eventName)) {
    throw new Error(`Unsupported Proof of Spend event "${eventName}".`);
  }
  return buildGetContractEventsRequest({ ...args, eventName });
}

async function rpcCall(rpcUrl, body, fetchImpl) {
  const res = await fetchImpl(rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Soroban RPC returned HTTP ${res.status}`);
  }
  const payload = await res.json();
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Soroban RPC response must be a JSON object.');
  }
  if (payload.jsonrpc !== '2.0') {
    throw new Error('Soroban RPC response must use JSON-RPC 2.0.');
  }
  if (payload.id !== body.id) {
    throw new Error('Soroban RPC response id does not match request.');
  }
  const hasError = Object.hasOwn(payload, 'error');
  const hasResult = Object.hasOwn(payload, 'result');
  if (hasError === hasResult) {
    throw new Error('Soroban RPC response must contain exactly one of result or error; missing a result object on success.');
  }
  if (hasError) {
    const rpcError = payload.error;
    if (
      !rpcError
      || typeof rpcError !== 'object'
      || Array.isArray(rpcError)
      || !Number.isInteger(rpcError.code)
      || typeof rpcError.message !== 'string'
      || rpcError.message.trim() === ''
    ) {
      throw new Error('Soroban RPC response contains a malformed error object.');
    }
    throw new Error(`Soroban RPC error (${rpcError.code}): ${rpcError.message}`);
  }
  if (!payload.result || typeof payload.result !== 'object' || Array.isArray(payload.result)) {
    throw new Error('Soroban RPC response is missing a valid result object.');
  }
  return payload.result;
}

/**
 * Queries events from any Soroban contract without requiring an account.
 */
export async function fetchContractEvents({
  rpcUrl,
  contractId,
  eventName,
  startLedger,
  limit = 50,
  lookbackLedgers = 17_280,
  cursor,
  fetchImpl = globalThis.fetch,
}) {
  if (!rpcUrl) {
    throw new Error('Missing rpcUrl for Soroban RPC query.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetchImpl must be a function.');
  }
  if (!Number.isSafeInteger(lookbackLedgers) || lookbackLedgers <= 0) {
    throw new Error('lookbackLedgers must be a positive safe integer.');
  }
  if (cursor !== undefined && startLedger !== undefined) {
    throw new Error('cursor pagination cannot be combined with startLedger.');
  }
  let effectiveStart = startLedger;
  if (effectiveStart === undefined && cursor === undefined) {
    const latest = await rpcCall(
      rpcUrl,
      { jsonrpc: '2.0', id: 1, method: 'getLatestLedger' },
      fetchImpl,
    );
    if (!Number.isSafeInteger(latest?.sequence) || latest.sequence <= 0) {
      throw new Error('Soroban RPC getLatestLedger response is missing a valid sequence.');
    }
    effectiveStart = Math.max(1, latest.sequence - lookbackLedgers);
  }
  const req = buildGetContractEventsRequest({
    contractId, startLedger: effectiveStart, eventName, limit, cursor,
  });
  const result = await rpcCall(rpcUrl, req, fetchImpl);
  if (!Object.hasOwn(result, 'events') || !Array.isArray(result.events)) {
    throw new Error('Soroban RPC getEvents response must contain an events array.');
  }
  if (result.cursor !== undefined &&
      (typeof result.cursor !== 'string' || result.cursor.trim() === '')) {
    throw new Error('Soroban RPC getEvents response contains an invalid cursor.');
  }
  if (!Number.isSafeInteger(result.latestLedger) || result.latestLedger <= 0) {
    throw new Error('Soroban RPC getEvents response contains an invalid latestLedger.');
  }
  if (effectiveStart !== undefined && result.latestLedger < effectiveStart) {
    throw new Error('Soroban RPC getEvents latestLedger precedes the requested start ledger.');
  }
  if (result.events.some((event) => !event || typeof event !== 'object' || Array.isArray(event))) {
    throw new Error('Soroban RPC getEvents response contains a malformed event.');
  }
  return {
    startLedger: effectiveStart,
    latestLedger: result.latestLedger,
    cursor: result.cursor ?? null,
    events: result.events,
  };
}

/**
 * Queries Proof of Spend events from a Soroban RPC endpoint without needing an account.
 */
export async function fetchProofOfSpendEvents({
  rpcUrl,
  contractId,
  startLedger,
  eventName = 'expense_recorded',
  limit = 50,
  lookbackLedgers = 17_280,
  cursor,
  fetchImpl = globalThis.fetch,
}) {
  if (!rpcUrl) {
    throw new Error('Missing rpcUrl for Soroban RPC query.');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetchImpl must be a function.');
  }
  if (!Number.isSafeInteger(lookbackLedgers) || lookbackLedgers <= 0) {
    throw new Error('lookbackLedgers must be a positive safe integer.');
  }

  if (cursor !== undefined && startLedger !== undefined) {
    throw new Error('cursor pagination cannot be combined with startLedger.');
  }
  let effectiveStart = startLedger;
  if (effectiveStart === undefined && cursor === undefined) {
    const latest = await rpcCall(
      rpcUrl,
      { jsonrpc: '2.0', id: 1, method: 'getLatestLedger' },
      fetchImpl,
    );
    if (!Number.isSafeInteger(latest?.sequence) || latest.sequence <= 0) {
      throw new Error('Soroban RPC getLatestLedger response is missing a valid sequence.');
    }
    effectiveStart = Math.max(1, latest.sequence - lookbackLedgers);
  }
  const req = buildGetEventsRequest({
    contractId,
    startLedger: effectiveStart,
    eventName,
    limit,
    cursor,
  });
  const result = await rpcCall(rpcUrl, req, fetchImpl);
  if (!Object.hasOwn(result, 'events') || !Array.isArray(result.events)) {
    throw new Error('Soroban RPC getEvents response must contain an events array.');
  }
  const events = result.events;
  if (result.cursor !== undefined &&
      (typeof result.cursor !== 'string' || result.cursor.trim() === '')) {
    throw new Error('Soroban RPC getEvents response contains an invalid cursor.');
  }
  if (!Number.isSafeInteger(result.latestLedger) || result.latestLedger <= 0) {
    throw new Error('Soroban RPC getEvents response contains an invalid latestLedger.');
  }
  return {
    startLedger: effectiveStart,
    latestLedger: result.latestLedger ?? null,
    cursor: result.cursor ?? null,
    events,
  };
}
