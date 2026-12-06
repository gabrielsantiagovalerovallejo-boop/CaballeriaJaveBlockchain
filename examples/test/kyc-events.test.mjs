import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadKycDeployment, main } from '../kyc-events.mjs';

describe('KYC registry event CLI', () => {
  it('loads RPC and contract overrides without exposing secrets', () => {
    const deployment = loadKycDeployment('testnet', {
      STELLAR_RPC_URL: 'https://rpc.example.org',
      KYC_REGISTRY_CONTRACT_ID: 'CEXAMPLE',
    });
    assert.equal(deployment.network, 'testnet');
    assert.equal(deployment.rpcUrl, 'https://rpc.example.org');
    assert.equal(deployment.contractId, 'CEXAMPLE');
  });

  it('rejects an unsupported network', () => {
    assert.throws(
      () => loadKycDeployment('futurenet', {}),
      /Unsupported network/,
    );
  });

  it('queries and prints verification_updated events without a wallet', async () => {
    const calls = [];
    const output = [];
    const originalWrite = process.stdout.write;
    process.stdout.write = (chunk) => {
      output.push(String(chunk));
      return true;
    };
    try {
      const result = await main(
        ['--network', 'testnet', '--contract-id', 'CEXAMPLE',
          '--start-ledger', '100', '--limit', '10'],
        {
          STELLAR_RPC_URL: 'https://rpc.example.org',
          KYC_REGISTRY_CONTRACT_ID: '',
        },
        async (_url, options) => {
          const body = JSON.parse(options.body);
          calls.push(body);
          return {
            ok: true,
            json: async () => ({
              jsonrpc: '2.0',
              id: body.id,
              result: {
                latestLedger: 200,
                events: [{ id: 'verification-event-1' }],
              },
            }),
          };
        },
      );
      assert.equal(result, 0);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].params.startLedger, 100);
      assert.equal(
        calls[0].params.filters[0].topics[0][0].length > 0,
        true,
      );
      const parsed = JSON.parse(output.join(''));
      assert.equal(parsed.event, 'verification_updated');
      assert.equal(parsed.contract_id, 'CEXAMPLE');
      assert.equal(parsed.count, 1);
      assert.equal(parsed.events[0].id, 'verification-event-1');
    } finally {
      process.stdout.write = originalWrite;
    }
  });

  it('rejects a limit above the Soroban RPC maximum before network access', async () => {
    let calls = 0;
    const result = await main(
      ['--network', 'testnet', '--contract-id', 'CEXAMPLE', '--limit', '1001'],
      { STELLAR_RPC_URL: 'https://rpc.example.org' },
      async () => { calls += 1; throw new Error('should not call RPC'); },
    );
    assert.equal(result, 1);
    assert.equal(calls, 0);
  });
});
