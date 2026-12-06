import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fetchNetworkHealth } from '../lib/rpc-health.mjs';

describe('fetchNetworkHealth', () => {
  it('returns protocol version, latest ledger and retention days for healthy RPC', async () => {
    const mockFetch = async (_url, opts) => {
      const { method } = JSON.parse(opts.body);
      if (method === 'getHealth') {
        return {
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: {
              status: 'healthy',
              latestLedger: 200_000,
              oldestLedger: 79_040,
              ledgerRetentionWindow: 120_960,
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { sequence: 200_000, protocolVersion: 29 },
        }),
      };
    };

    const res = await fetchNetworkHealth({
      rpcUrl: 'https://rpc.example.org',
      fetchImpl: mockFetch,
    });

    assert.equal(res.healthy, true);
    assert.equal(res.protocolVersion, 29);
    assert.equal(res.latestLedger, 200_000);
    assert.equal(res.oldestLedger, 79_040);
    assert.equal(res.retentionLedgers, 120_960);
    assert.equal(res.approxRetentionDays, 7);
  });

  it('rejects mismatched JSON-RPC envelopes and ambiguous result/error payloads', async () => {
    for (const payload of [
      { jsonrpc: '1.0', id: 1, result: { status: 'healthy' } },
      { jsonrpc: '2.0', id: 2, result: { status: 'healthy' } },
      { jsonrpc: '2.0', id: 1, result: {}, error: { code: -1, message: 'ambiguous' } },
      { jsonrpc: '2.0', id: 1, error: { code: 'bad', message: 'malformed' } },
    ]) {
      await assert.rejects(
        () => fetchNetworkHealth({
          rpcUrl: 'https://rpc.example.org',
          fetchImpl: async () => ({ ok: true, json: async () => payload }),
        }),
        /JSON-RPC 2\.0|id does not match|exactly one|malformed error object/,
      );
    }
  });

  it('ignores unsafe, non-positive and inconsistent ledger metadata', async () => {
    const mockFetch = async (_url, opts) => {
      const { method } = JSON.parse(opts.body);
      if (method === 'getHealth') {
        return {
          ok: true,
          json: async () => ({
            jsonrpc: '2.0',
            id: 1,
            result: {
              status: 'healthy',
              latestLedger: Number.MAX_SAFE_INTEGER + 1,
              oldestLedger: 200,
              ledgerRetentionWindow: Number.MAX_SAFE_INTEGER + 1,
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: { sequence: Number.MAX_SAFE_INTEGER + 1, protocolVersion: 29 },
        }),
      };
    };

    const result = await fetchNetworkHealth({
      rpcUrl: 'https://rpc.example.org',
      fetchImpl: mockFetch,
    });
    assert.equal(result.latestLedger, null);
    assert.equal(result.oldestLedger, 200);
    assert.equal(result.retentionLedgers, null);
    assert.equal(result.approxRetentionDays, null);
  });

  it('does not report a negative retention window for reversed ledger bounds', async () => {
    const mockFetch = async (_url, opts) => {
      const { method } = JSON.parse(opts.body);
      return {
        ok: true,
        json: async () => ({
          jsonrpc: '2.0',
          id: 1,
          result: method === 'getHealth'
            ? { status: 'healthy', oldestLedger: 500, latestLedger: 400 }
            : { sequence: 400, protocolVersion: 29 },
        }),
      };
    };

    const result = await fetchNetworkHealth({
      rpcUrl: 'https://rpc.example.org',
      fetchImpl: mockFetch,
    });
    assert.equal(result.latestLedger, 400);
    assert.equal(result.oldestLedger, 500);
    assert.equal(result.retentionLedgers, null);
    assert.equal(result.approxRetentionDays, null);
  });

  it('marks unhealthy RPC statuses and rejects HTTP or JSON-RPC errors', async () => {
    const unhealthyFetch = async (_url, opts) => {
      const { method } = JSON.parse(opts.body);
      if (method === 'getHealth') {
        return {
          ok: true,
          json: async () => ({ jsonrpc: '2.0', id: 1, result: { status: 'syncing' } }),
        };
      }
      return {
        ok: true,
        json: async () => ({ jsonrpc: '2.0', id: 1, result: { sequence: 10, protocolVersion: 29 } }),
      };
    };

    const res = await fetchNetworkHealth({
      rpcUrl: 'https://rpc.example.org',
      fetchImpl: unhealthyFetch,
    });
    assert.equal(res.healthy, false);
    assert.equal(res.status, 'syncing');

    await assert.rejects(
      () =>
        fetchNetworkHealth({
          rpcUrl: 'https://rpc.example.org',
          fetchImpl: async () => ({ ok: false, status: 503 }),
        }),
      /HTTP 503/,
    );
  });
});
