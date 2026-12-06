#!/usr/bin/env node
import { loadEventsFile } from './lib/event-io.mjs';
import { filterProofOfSpendEvents, serializeEvents } from './lib/query.mjs';

function usage() {
  console.error(
    'Usage: node query-events.mjs <events.json|jsonl> [--type a,b] [--project <id>] [--source <id>] [--line <id>] [--currency <code>] [--chart <code>] [--signer <addr>] [--min-ledger <n>] [--max-ledger <n>] [--min-amount <stroops>] [--max-amount <stroops>] [--format json|jsonl]',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let filePath = '';
let format = 'json';
const criteria = {};

const parseIntFlag = (raw, flag) => {
  if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    console.error(`${flag} must be a non-negative integer.`);
    process.exit(1);
  }
  return Number(raw);
};

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--type') {
    criteria.types = (args[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  } else if (arg === '--project') {
    criteria.project = args[++i] ?? '';
  } else if (arg === '--source') {
    criteria.source = args[++i] ?? '';
  } else if (arg === '--line') {
    criteria.line = args[++i] ?? '';
  } else if (arg === '--currency') {
    criteria.currency = args[++i] ?? '';
  } else if (arg === '--chart') {
    criteria.chart = args[++i] ?? '';
  } else if (arg === '--signer') {
    criteria.signer = args[++i] ?? '';
  } else if (arg === '--min-ledger') {
    criteria.minLedger = parseIntFlag(args[++i] ?? '', '--min-ledger');
  } else if (arg === '--max-ledger') {
    criteria.maxLedger = parseIntFlag(args[++i] ?? '', '--max-ledger');
  } else if (arg === '--min-amount') {
    const raw = args[++i] ?? '';
    if (!/^[0-9]+$/.test(raw)) {
      console.error('--min-amount must be a non-negative integer.');
      process.exit(1);
    }
    criteria.minAmount = BigInt(raw);
  } else if (arg === '--max-amount') {
    const raw = args[++i] ?? '';
    if (!/^[0-9]+$/.test(raw)) {
      console.error('--max-amount must be a non-negative integer.');
      process.exit(1);
    }
    criteria.maxAmount = BigInt(raw);
  } else if (arg === '--format') {
    format = args[++i] ?? '';
  } else if (!arg.startsWith('-') && !filePath) {
    filePath = arg;
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!filePath || (format !== 'json' && format !== 'jsonl')) {
  usage();
  process.exit(1);
}

let events;
try {
  events = loadEventsFile(filePath);
} catch (err) {
  console.error(`Failed to load events: ${err.message}`);
  process.exit(1);
}

const matched = filterProofOfSpendEvents(events, criteria);
process.stdout.write(serializeEvents(matched, format));
