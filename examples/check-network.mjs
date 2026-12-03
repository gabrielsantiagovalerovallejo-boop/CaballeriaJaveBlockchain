#!/usr/bin/env node
import { loadDeployment } from './lib/proof-of-spend.mjs';
import { fetchNetworkHealth } from './lib/rpc-health.mjs';

function usage() {
  console.error('Usage: node check-network.mjs [--network testnet|mainnet]');
}

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(0);
}

let network = process.env.STELLAR_NETWORK || 'testnet';
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--network') {
    const val = args[++i];
    if (!val || val.startsWith('-')) {
      console.error('Option --network requires "testnet" or "mainnet".');
      usage();
      process.exit(1);
    }
    network = val;
  } else {
    console.error(`Unknown argument: ${args[i]}`);
    usage();
    process.exit(1);
  }
}

let deployment;
try {
  deployment = loadDeployment(network);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

if (!deployment.rpcUrl) {
  console.error(`No rpc_url configured for "${deployment.network}".`);
  process.exit(1);
}

try {
  const health = await fetchNetworkHealth({ rpcUrl: deployment.rpcUrl });
  console.log(
    JSON.stringify(
      {
        network: deployment.network,
        rpc_url: deployment.rpcUrl,
        contract_id: deployment.contractId,
        event_schema: deployment.eventSchema,
        ...health,
      },
      null,
      2,
    ),
  );
  if (!health.healthy) {
    process.exit(2);
  }
} catch (err) {
  console.error(`Network health check failed: ${err.message}`);
  process.exit(1);
}
