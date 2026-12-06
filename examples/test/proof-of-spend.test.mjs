import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import {
  buildGetContractEventsRequest,
  buildGetEventsRequest,
  encodeScValSymbol,
  fetchContractEvents,
  fetchProofOfSpendEvents,
  hashBytes,
  loadDeployment,
  normalizeSha256Hex,
  REPO_ROOT,
  verifyReceiptHash,
} from '../lib/proof-of-spend.mjs';

describe('list-events CLI argument validation', () => {
  const script = resolve(REPO_ROOT, 'examples/list-events.mjs');

  it('rejects partially numeric limits instead of silently truncating them', () => {
    const result = spawnSync(process.execPath, [script, '--limit', '10items'], {
      encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--limit must be a positive integer/);
  });

  it('rejects zero and negative ledger values', () => {
    for (const value of ['0', '-5']) {
      const result = spawnSync(process.execPath, [script, '--start-ledger', value], {
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /--start-ledger must be a positive (safe )?integer/);
    }
  });
});

describe('loadDeployment', () => {
  it('loads the recorded testnet budget-treasury deployment', () => {
    const dep = loadDeployment('testnet', {});
    assert.equal(dep.network, 'testnet');
    assert.equal(dep.rpcUrl, 'https://soroban-testnet.stellar.org');
    assert.equal(dep.eventSchema, 'proof-of-spend/1');
    assert.match(dep.contractId, /^C[A-Z0-9]{55}$/);
  });

  it('loads the mainnet manifest with null placeholders before launch', () => {
    const dep = loadDeployment('mainnet', {});
    assert.equal(dep.network, 'mainnet');
    assert.equal(dep.contractId, null);
    assert.equal(dep.rpcUrl, null);
  });

  it('applies environment overrides when provided', () => {
    const dep = loadDeployment('testnet', {
      STELLAR_RPC_URL: 'https://rpc.example.org',
      BUDGET_TREASURY_CONTRACT_ID: 'CEXAMPLECONTRACT',
    });
    assert.equal(dep.rpcUrl, 'https://rpc.example.org');
    assert.equal(dep.contractId, 'CEXAMPLECONTRACT');
  });

  it('rejects unsupported network names', () => {
    assert.throws(() => loadDeployment('futurenet', {}), /Unsupported network/);
  });
});

describe('receipt hashing and verification', () => {
  it('hashes bytes deterministically with SHA-256', () => {
    // Standard FIPS 180-4 SHA-256 vector for "abc"
    assert.equal(
      hashBytes(Buffer.from('abc', 'utf8')),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('hashes large files incrementally without changing the SHA-256 result', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-pos-stream-hash-'));
    try {
      const file = join(dir, 'large-receipt.bin');
      const bytes = Buffer.alloc(1024 * 1024 + 137, 0x5a);
      writeFileSync(file, bytes);
      assert.equal(verifyReceiptHash(file, hashBytes(bytes)).match, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('verifies matching and tampered supporting documents', () => {
    const dir = mkdtempSync(join(tmpdir(), 'truway-pos-'));
    try {
      const invoice = join(dir, 'invoice.pdf');
      writeFileSync(invoice, 'sample invoice payload');
      const expected = hashBytes(Buffer.from('sample invoice payload', 'utf8'));

      const ok = verifyReceiptHash(invoice, `0x${expected.toUpperCase()}`);
      assert.equal(ok.match, true);
      assert.equal(ok.actualHash, expected);

      writeFileSync(invoice, 'tampered invoice payload');
      const tampered = verifyReceiptHash(invoice, expected);
      assert.equal(tampered.match, false);
      assert.notEqual(tampered.actualHash, expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects malformed SHA-256 hex digests', () => {
    assert.throws(() => normalizeSha256Hex('not-a-hash'), /64-character hex/);
  });
});

describe('encodeScValSymbol', () => {
  it('matches the documented XDR base64 topic for expense_recorded', () => {
    // Documented in docs/verification-spec.md
    assert.equal(encodeScValSymbol('expense_recorded'), 'AAAADwAAABBleHBlbnNlX3JlY29yZGVk');
  });

  it('zero-pads symbols whose length is not a multiple of 4 bytes', () => {
    const raw = Buffer.from(encodeScValSymbol('budget_set'), 'base64');
    assert.equal(raw.readInt32BE(0), 15);
    assert.equal(raw.readUInt32BE(4), 10);
    assert.equal(raw.length, 20); // 8 header + 10 bytes + 2 padding
    assert.equal(raw.subarray(8, 18).toString('ascii'), 'budget_set');
    assert.deepEqual([...raw.subarray(18)], [0, 0]);
  });

  it('rejects empty or non-ASCII symbol names', () => {
    assert.throws(() => encodeScValSymbol(''), /Invalid Soroban symbol/);
    assert.throws(() => encodeScValSymbol('bad-symbol'), /Invalid Soroban symbol/);
  });
});

describe('getEvents RPC helpers', () => {
  it('builds a valid JSON-RPC 2.0 getEvents request', () => {
    const req = buildGetEventsRequest({
      contractId: 'CTEST123',
      startLedger: 5000,
      eventName: 'expense_recorded',
      limit: 10,
    });
    assert.equal(req.method, 'getEvents');
    assert.equal(req.params.startLedger, 5000);
    assert.deepEqual(req.params.filters[0], {
      type: 'contract',
      contractIds: ['CTEST123'],
      topics: [['AAAADwAAABBleHBlbnNlX3JlY29yZGVk', '*']],
    });
    assert.deepEqual(req.params.pagination, { limit: 10 });
  });

  it('builds a generic KYC registry verification_updated event filter', () => {
    const req = buildGetContractEventsRequest({
      contractId: 'CKYC123',
      startLedger: 7000,
      eventName: 'verification_updated',
      limit: 25,
    });
    assert.equal(req.method, 'getEvents');
    assert.equal(req.params.startLedger, 7000);
    assert.deepEqual(req.params.filters[0], {
      type: 'contract',
      contractIds: ['CKYC123'],
      topics: [[encodeScValSymbol('verification_updated'), '*']],
    });
  });

  it('fetches generic contract events without requiring a wallet', async () => {
    const calls = [];
    const mockFetch = async (_url, opts) => {
      const body = JSON.parse(opts.body);
      calls.push(body);
      if (body.method === 'getLatestLedger') {
        return { ok: true, json: async () => ({
          jsonrpc: '2.0', id: 1, result: { sequence: 50_000 },
        }) };
      }
      return { ok: true, json: async () => ({
        jsonrpc: '2.0', id: 1,
        result: { latestLedger: 50_000, events: [{ id: 'kyc-event-1' }] },
      }) };
    };
    const result = await fetchContractEvents({
      rpcUrl: 'https://rpc.example.org',
      contractId: 'CKYC123',
      eventName: 'verification_updated',
      lookbackLedgers: 500,
      fetchImpl: mockFetch,
    });
    assert.equal(calls.length, 2);
    assert.equal(calls[1].params.filters[0].topics[0][0],
      encodeScValSymbol('verification_updated'));
    assert.equal(result.startLedger, 49_500);
    assert.equal(result.events[0].id, 'kyc-event-1');
  });

  it('builds cursor pagination requests without startLedger', () => {
    const req = buildGetEventsRequest({
      contractId: 'CTEST123',
      cursor: 'opaque-next-page-token',
      eventName: 'expense_recorded',
      limit: 10,
    });
    assert.equal('startLedger' in req.params, false);
    assert.deepEqual(req.params.pagination, { cursor: 'opaque-next-page-token', limit: 10 });
  });

  it('rejects unsafe ledger and pagination integers in the library API', () => {
    for (const startLedger of [1.5, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(
        () => buildGetEventsRequest({ contractId: 'CTEST123', startLedger }),
        /startLedger must be a positive safe integer/,
      );
    }
    for (const limit of [1.5, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(
        () => buildGetEventsRequest({ contractId: 'CTEST123', startLedger: 1, limit }),
        /limit must be an integer between 1 and 1000/,
      );
    }
  });

  it('rejects event names outside the published Proof of Spend schema', () => {
    for (const eventName of ['unknown_event', '', 'ExpenseRecorded']) {
      assert.throws(
        () => buildGetEventsRequest({
          contractId: 'CTEST123',
          startLedger: 1,
          eventName,
        }),
        /Unsupported Proof of Spend event/,
      );
    }
  });

  it('rejects blank contract identifiers', () => {
    for (const contractId of ['', '   ', null]) {
      assert.throws(
        () => buildGetEventsRequest({ contractId, startLedger: 1 }),
        /Missing contractId/,
      );
    }
  });

  it('fetches latest ledger when startLedger is omitted and queries events', async () => {
    const calls = [];
    const mockFetch = async (_url, opts) => {
      const body = JSON.parse(opts.body);
      calls.push(body);
      if (body.method === 'getLatestLedger') {
        return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: { sequence: 20_000 } }) };
      }
      return {
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { latestLedger: 20_000, events: [{ id: 'evt-1' }] },
        }),
      };
    };

    const res = await fetchProofOfSpendEvents({
      rpcUrl: 'https://rpc.example.org',
      contractId: 'CTEST123',
      eventName: 'payment_executed',
      lookbackLedgers: 1_000,
      fetchImpl: mockFetch,
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, 'getLatestLedger');
    assert.equal(calls[1].params.startLedger, 19_000);
    assert.equal(res.events.length, 1);
    assert.equal(res.latestLedger, 20_000);
  });

  it('rejects invalid lookback windows before making RPC calls', async () => {
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      throw new Error('RPC should not be called');
    };

    for (const lookbackLedgers of [0, -1, 1.5, NaN]) {
      await assert.rejects(
        () => fetchProofOfSpendEvents({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          lookbackLedgers,
          fetchImpl: mockFetch,
        }),
        /lookbackLedgers must be a positive safe integer/,
      );
    }
    assert.equal(calls, 0);
  });

  it('rejects a malformed latest-ledger response', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: { sequence: '20000' } }),
    });

    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        fetchImpl: mockFetch,
      }),
      /missing a valid sequence/,
    );
  });

  it('rejects unsafe latest-ledger sequence values', async () => {
    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        fetchImpl: async () => ({
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: { sequence: Number.MAX_SAFE_INTEGER + 1 },
          }),
        }),
      }),
      /missing a valid sequence/,
    );
  });

  it('rejects a missing fetch implementation', async () => {
    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        fetchImpl: null,
      }),
      /fetchImpl must be a function/,
    );
  });

  it('rejects successful HTTP responses without a JSON-RPC result', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1 }),
    });

    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: mockFetch,
      }),
      /missing a result object/,
    );
  });

  it('rejects getEvents responses with a non-array events field', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({ jsonrpc: '2.0', id: 1, result: { events: {} } }),
    });

    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: mockFetch,
      }),
      /must contain an events array/,
    );
  });

  it('rejects getEvents responses that omit events instead of treating them as empty', async () => {
    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: async () => ({
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100 } }),
        }),
      }),
      /must contain an events array/,
    );
  });

  it('rejects empty pagination cursors instead of treating them as end-of-stream', async () => {
    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: async () => ({
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { latestLedger: 100, events: [], cursor: '  ' } }),
        }),
      }),
      /invalid cursor/,
    );
  });

  it('rejects invalid latestLedger values in getEvents responses', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: { latestLedger: 'not-a-ledger', events: [] },
      }),
    });

    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: mockFetch,
      }),
      /invalid latestLedger/,
    );
  });

  it('rejects responses with the wrong JSON-RPC version or request id', async () => {
    for (const payload of [
      { jsonrpc: '1.0', id: 1, result: { latestLedger: 100, events: [] } },
      { jsonrpc: '2.0', id: 2, result: { latestLedger: 100, events: [] } },
    ]) {
      await assert.rejects(
        () => fetchProofOfSpendEvents({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          startLedger: 1,
          fetchImpl: async () => ({ ok: true, json: async () => payload }),
        }),
        payload.jsonrpc !== '2.0' ? /must use JSON-RPC 2.0/ : /id does not match request/,
      );
    }
  });

  it('rejects malformed JSON-RPC error objects and ambiguous result/error responses', async () => {
    const payloads = [
      { jsonrpc: '2.0', id: 1, error: 'server failed' },
      { jsonrpc: '2.0', id: 1, error: { code: 'bad', message: 'server failed' } },
      { jsonrpc: '2.0', id: 1, result: {}, error: { code: -1, message: 'server failed' } },
      { jsonrpc: '2.0', id: 1, result: [] },
    ];
    for (const payload of payloads) {
      await assert.rejects(
        () => fetchProofOfSpendEvents({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          startLedger: 1,
          fetchImpl: async () => ({ ok: true, json: async () => payload }),
        }),
        /malformed error object|exactly one of result or error|valid result object/,
      );
    }
  });

  it('rejects non-object JSON-RPC payloads', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => null,
    });

    await assert.rejects(
      () => fetchProofOfSpendEvents({
        rpcUrl: 'https://rpc.example.org',
        contractId: 'CTEST123',
        startLedger: 1,
        fetchImpl: mockFetch,
      }),
      /must be a JSON object/,
    );
  });

  it('surfaces JSON-RPC errors clearly', async () => {
    const mockFetch = async () => ({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        error: { code: -32600, message: 'startLedger too old' },
      }),
    });

    await assert.rejects(
      () =>
        fetchProofOfSpendEvents({
          rpcUrl: 'https://rpc.example.org',
          contractId: 'CTEST123',
          startLedger: 1,
          fetchImpl: mockFetch,
        }),
      /startLedger too old/,
    );
  });
});
