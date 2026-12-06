#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  fetchContractEvents,
  REPO_ROOT,
} from './lib/proof-of-spend.mjs';
import { decodeSorobanEvent } from './lib/xdr.mjs';

const EVENT_NAME = 'verification_updated';

export function loadKycDeployment(
  network = process.env.STELLAR_NETWORK || 'testnet',
  env = process.env,
) {
  if (network !== 'testnet' && network !== 'mainnet') {
    throw new Error(`Unsupported network "${network}". Expected "testnet" or "mainnet".`);
  }
  const manifestPath = resolve(REPO_ROOT, 'deployments', `${network}.json`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (manifest.network !== network) {
    throw new Error(`Deployment manifest network does not match "${network}".`);
  }
  const registry = manifest.contracts?.['kyc-registry'] ?? {};
  return {
    network: manifest.network,
    rpcUrl: env.STELLAR_RPC_URL || manifest.rpc_url || null,
    contractId: env.KYC_REGISTRY_CONTRACT_ID || registry.contract_id || null,
    primaryVerifier: registry.primary_verifier || null,
    eventSchema: registry.event_schema || null,
  };
}

function positiveInteger(value, option) {
  if (!/^[0-9]+$/.test(value)) {
    throw new Error(`${option} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${option} must be a positive safe integer.`);
  }
  return parsed;
}

function usage() {
  console.error(
    'Usage: node kyc-events.mjs [--network testnet|mainnet] [--contract-id C...] [--start-ledger N] [--limit N] [--decode]',
  );
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = globalThis.fetch) {
  let network = env.STELLAR_NETWORK || 'testnet';
  let contractId;
  let startLedger;
  let limit = 100;
  let decode = false;

  try {
    for (let i = 0; i < argv.length; i += 1) {
      const arg = argv[i];
      if (arg === '-h' || arg === '--help') {
        usage();
        return 0;
      }
      if (arg === '--network') {
        network = argv[++i] ?? '';
      } else if (arg === '--contract-id') {
        contractId = argv[++i] ?? '';
      } else if (arg === '--start-ledger') {
        startLedger = positiveInteger(argv[++i] ?? '', '--start-ledger');
      } else if (arg === '--limit') {
        limit = positiveInteger(argv[++i] ?? '', '--limit');
      } else if (arg === '--decode') {
        decode = true;
      } else {
        throw new Error(`Unknown argument: ${arg}`);
      }
    }

    if (limit > 1000) {
      throw new Error('--limit must be between 1 and 1000.');
    }
    const deployment = loadKycDeployment(network, env);
    const selectedContract = contractId || deployment.contractId;
    if (!deployment.rpcUrl) {
      throw new Error(`No Soroban RPC URL configured for "${network}". Set STELLAR_RPC_URL.`);
    }
    if (!selectedContract) {
      throw new Error(
        `No KYC registry deployed for "${network}". Deploy it or pass --contract-id / KYC_REGISTRY_CONTRACT_ID.`,
      );
    }
    const result = await fetchContractEvents({
      rpcUrl: deployment.rpcUrl,
      contractId: selectedContract,
      eventName: EVENT_NAME,
      startLedger,
      limit,
      fetchImpl,
    });
    const events = decode ? result.events.map((event) => decodeSorobanEvent(event)) : result.events;
    process.stdout.write(`${JSON.stringify({
      network: deployment.network,
      contract_id: selectedContract,
      primary_verifier: deployment.primaryVerifier,
      event_schema: deployment.eventSchema,
      event: EVENT_NAME,
      decoded: decode,
      start_ledger: result.startLedger,
      latest_ledger: result.latestLedger,
      count: events.length,
      events,
    }, null, 2)}\n`);
    return 0;
  } catch (error) {
    console.error(error.message);
    usage();
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
