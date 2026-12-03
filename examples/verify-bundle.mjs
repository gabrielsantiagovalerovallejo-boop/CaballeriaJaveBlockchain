#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import { verifyAuditBundle } from './lib/bundle.mjs';

function usage() {
  console.error('Usage: node verify-bundle.mjs <events.json> --receipts-dir <directory>');
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let eventsPath = '';
let receiptsDir = '';

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--receipts-dir') {
    const val = args[++i];
    if (!val || val.startsWith('-')) {
      console.error('Option --receipts-dir requires a directory path.');
      usage();
      process.exit(1);
    }
    receiptsDir = val;
  } else if (!arg.startsWith('-') && !eventsPath) {
    eventsPath = arg;
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!eventsPath || !receiptsDir) {
  usage();
  process.exit(1);
}

let events;
try {
  const raw = JSON.parse(readFileSync(eventsPath, 'utf8'));
  events = Array.isArray(raw) ? raw : raw?.events;
  if (!Array.isArray(events)) {
    throw new Error('Events file must be a JSON array or contain an "events" array.');
  }
  if (!statSync(receiptsDir).isDirectory()) {
    throw new Error(`Receipts path "${receiptsDir}" is not a directory.`);
  }
} catch (err) {
  console.error(`Failed to load audit bundle: ${err.message}`);
  process.exit(1);
}

let result;
try {
  result = verifyAuditBundle({ events, receiptsDir });
} catch (err) {
  console.error(`Failed to verify audit bundle: ${err.message}`);
  process.exit(1);
}

console.log(JSON.stringify(result, null, 2));
if (!result.ok) {
  process.exit(2);
}
