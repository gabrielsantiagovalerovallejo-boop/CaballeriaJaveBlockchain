#!/usr/bin/env node
import { diffProofOfSpendSnapshots } from './lib/diff.mjs';
import { loadEventsFile } from './lib/event-io.mjs';

function usage() {
  console.error('Usage: node diff-events.mjs <before.json|jsonl> <after.json|jsonl>');
}

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(0);
}
if (args.length !== 2) {
  usage();
  process.exit(1);
}

let beforeEvents;
let afterEvents;
try {
  beforeEvents = loadEventsFile(args[0]);
  afterEvents = loadEventsFile(args[1]);
} catch (err) {
  console.error(`Failed to load snapshots: ${err.message}`);
  process.exit(1);
}

const diff = diffProofOfSpendSnapshots(beforeEvents, afterEvents);
console.log(JSON.stringify(diff, null, 2));
if (!diff.ok) {
  process.exit(2);
}
