#!/usr/bin/env node
import { PROOF_OF_SPEND_EVENTS, loadDeployment } from './lib/proof-of-spend.mjs';
import { syncProofOfSpendEvents } from './lib/indexer.mjs';

function usage() {
  console.error(
    'Usage: node index-events.mjs --out <events.jsonl> [--checkpoint <cursor.json>] [--start-ledger <n>] [--events <a,b>] [--limit <n>] [--network testnet|mainnet]',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let outputPath = '';
let checkpointPath = '';
let startLedger;
let limit = 100;
let network = process.env.STELLAR_NETWORK || 'testnet';
let eventNames = PROOF_OF_SPEND_EVENTS;

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--out') {
    outputPath = args[++i] ?? '';
  } else if (arg === '--checkpoint') {
    checkpointPath = args[++i] ?? '';
  } else if (arg === '--start-ledger') {
    const raw = args[++i] ?? '';
    if (!/^[1-9][0-9]*$/.test(raw)) {
      console.error('--start-ledger must be a positive integer.');
      process.exit(1);
    }
    startLedger = Number(raw);
  } else if (arg === '--limit') {
    const raw = args[++i] ?? '';
    if (!/^[1-9][0-9]*$/.test(raw)) {
      console.error('--limit must be a positive integer.');
      process.exit(1);
    }
    limit = Number(raw);
  } else if (arg === '--events') {
    const raw = args[++i] ?? '';
    eventNames = raw.split(',').map((s) => s.trim()).filter(Boolean);
  } else if (arg === '--network') {
    network = args[++i] ?? '';
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!outputPath) {
  console.error('Option --out <events.jsonl> is required.');
  usage();
  process.exit(1);
}

const deployment = loadDeployment(network);
if (!deployment.contractId || !deployment.rpcUrl) {
  console.error(
    `No deployed budget-treasury instance or rpc_url configured for "${deployment.network}".`,
  );
  process.exit(1);
}

const summary = await syncProofOfSpendEvents({
  rpcUrl: deployment.rpcUrl,
  contractId: deployment.contractId,
  eventNames,
  checkpointPath: checkpointPath || `${outputPath}.checkpoint.json`,
  outputPath,
  startLedger,
  limit,
});

console.log(
  JSON.stringify(
    {
      network: deployment.network,
      contract_id: deployment.contractId,
      output: outputPath,
      indexed_count: summary.indexedCount,
      last_ledger: summary.lastLedger,
      total_seen: summary.totalSeen,
    },
    null,
    2,
  ),
);
