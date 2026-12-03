#!/usr/bin/env node
import { loadEventsFile } from './lib/event-io.mjs';
import { buildTrialBalance, formatTrialBalanceMarkdown } from './lib/ledger.mjs';

function usage() {
  console.error(
    'Usage: node trial-balance.mjs <events.json|events.jsonl> [--format json|markdown] [--treasury-currency USDC]',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let eventsPath = '';
let format = 'json';
let treasuryCurrency = 'USDC';

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--format') {
    format = args[++i] ?? '';
  } else if (arg === '--treasury-currency') {
    treasuryCurrency = args[++i] ?? '';
  } else if (!arg.startsWith('-') && !eventsPath) {
    eventsPath = arg;
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!eventsPath || !treasuryCurrency || (format !== 'json' && format !== 'markdown')) {
  usage();
  process.exit(1);
}

let events;
try {
  events = loadEventsFile(eventsPath);
} catch (err) {
  console.error(`Failed to read events: ${err.message}`);
  process.exit(1);
}

const tb = buildTrialBalance(events, { treasuryCurrency });
if (format === 'markdown') {
  process.stdout.write(formatTrialBalanceMarkdown(tb));
} else {
  console.log(JSON.stringify(tb, null, 2));
}
if (!tb.balanced) {
  process.exit(2);
}
