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

const takeValue = (flag) => {
  const value = args[++i];
  if (!value || value.startsWith('--')) {
    console.error(`${flag} requires a value.`);
    process.exit(1);
  }
  return value;
};

const parseIntFlag = (raw, flag) => {
  if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    console.error(`${flag} must be a non-negative integer.`);
    process.exit(1);
  }
  return Number(raw);
};

let i = 0;
for (i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--type') {
    criteria.types = takeValue('--type').split(',').map((s) => s.trim()).filter(Boolean);
    if (criteria.types.length === 0) {
      console.error('--type requires at least one event name.');
      process.exit(1);
    }
  } else if (arg === '--project') {
    criteria.project = takeValue('--project');
  } else if (arg === '--source') {
    criteria.source = takeValue('--source');
  } else if (arg === '--line') {
    criteria.line = takeValue('--line');
  } else if (arg === '--currency') {
    criteria.currency = takeValue('--currency');
  } else if (arg === '--chart') {
    criteria.chart = takeValue('--chart');
  } else if (arg === '--signer') {
    criteria.signer = takeValue('--signer');
  } else if (arg === '--min-ledger') {
    criteria.minLedger = parseIntFlag(takeValue('--min-ledger'), '--min-ledger');
  } else if (arg === '--max-ledger') {
    criteria.maxLedger = parseIntFlag(takeValue('--max-ledger'), '--max-ledger');
  } else if (arg === '--min-amount') {
    const raw = takeValue('--min-amount');
    if (!/^[0-9]+$/.test(raw)) {
      console.error('--min-amount must be a non-negative integer.');
      process.exit(1);
    }
    criteria.minAmount = BigInt(raw);
  } else if (arg === '--max-amount') {
    const raw = takeValue('--max-amount');
    if (!/^[0-9]+$/.test(raw)) {
      console.error('--max-amount must be a non-negative integer.');
      process.exit(1);
    }
    criteria.maxAmount = BigInt(raw);
  } else if (arg === '--format') {
    format = takeValue('--format');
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

let matched;
try {
  matched = filterProofOfSpendEvents(events, criteria);
} catch (err) {
  console.error(`Invalid query: ${err.message}`);
  process.exit(1);
}
process.stdout.write(serializeEvents(matched, format));
