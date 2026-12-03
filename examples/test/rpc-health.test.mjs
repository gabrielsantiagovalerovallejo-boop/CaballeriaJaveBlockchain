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
