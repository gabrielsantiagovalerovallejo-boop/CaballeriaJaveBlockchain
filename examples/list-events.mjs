#!/usr/bin/env node
import {
  PROOF_OF_SPEND_EVENTS,
  fetchProofOfSpendEvents,
  loadDeployment,
} from './lib/proof-of-spend.mjs';

function usage() {
  console.error(
    'Usage: node list-events.mjs [--event <name>] [--start-ledger <n>] [--limit <n>] [--network testnet|mainnet]',
  );
  console.error(`Events: ${PROOF_OF_SPEND_EVENTS.join(', ')}`);
}

const args = process.argv.slice(2);

function parsePositiveInteger(value, option) {
  if (!/^[0-9]+$/.test(value)) {
    throw new Error(`${option} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${option} must be a positive safe integer.`);
  }
  return parsed;
}

if (args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(0);
}

let eventName = 'expense_recorded';
let startLedger;
let limit = 25;
let network = process.env.STELLAR_NETWORK || 'testnet';

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--event') {
    eventName = args[++i] ?? '';
  } else if (arg === '--start-ledger') {
    startLedger = parsePositiveInteger(args[++i] ?? '', '--start-ledger');
  } else if (arg === '--limit') {
    limit = parsePositiveInteger(args[++i] ?? '', '--limit');
  } else if (arg === '--network') {
    network = args[++i] ?? '';
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

const deployment = loadDeployment(network);
if (!deployment.contractId || !deployment.rpcUrl) {
  console.error(
    `No deployed budget-treasury instance or rpc_url configured for "${deployment.network}".`,
  );
  process.exit(1);
}

const { events, startLedger: usedStart, latestLedger } = await fetchProofOfSpendEvents({
  rpcUrl: deployment.rpcUrl,
  contractId: deployment.contractId,
  startLedger,
  eventName,
  limit,
});

console.log(
  JSON.stringify(
    {
      network: deployment.network,
      contract_id: deployment.contractId,
      event: eventName,
      start_ledger: usedStart,
      latest_ledger: latestLedger,
      count: events.length,
      events,
    },
    null,
    2,
  ),
);
