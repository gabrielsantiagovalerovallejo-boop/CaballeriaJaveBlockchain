#!/usr/bin/env node
import { loadDeployment, hashFile, verifyReceiptHash } from './lib/proof-of-spend.mjs';

function usage() {
  console.error(
    'Usage: node verify-receipt.mjs <document-path> [--expected <sha256>] [--network testnet|mainnet]',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let filePath = '';
let expected = '';
let network = process.env.STELLAR_NETWORK || 'testnet';

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--expected') {
    expected = args[++i] ?? '';
  } else if (arg === '--network') {
    network = args[++i] ?? '';
  } else if (!arg.startsWith('-') && !filePath) {
    filePath = arg;
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!filePath) {
  usage();
  process.exit(1);
}

const deployment = loadDeployment(network);

if (expected) {
  const result = verifyReceiptHash(filePath, expected);
  console.log(`File:         ${filePath}`);
  console.log(`Actual hash:  ${result.actualHash}`);
  console.log(`Expected:     ${result.expectedHash}`);
  console.log(`Match:        ${result.match ? 'YES' : 'NO'}`);
  if (!result.match) {
    process.exit(2);
  }
} else {
  const receiptHash = hashFile(filePath);
  console.log(`File:         ${filePath}`);
  console.log(`receipt_hash: ${receiptHash}`);
  if (deployment.contractId) {
    console.log('\nCheck on-chain single-use record with Stellar CLI:');
    console.log(
      `  stellar contract invoke --id ${deployment.contractId} --network ${deployment.network} -- receipt_use --receipt_hash ${receiptHash}`,
    );
  }
}
