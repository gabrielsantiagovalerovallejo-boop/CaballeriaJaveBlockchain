#!/usr/bin/env node
import { loadEventsFile } from './lib/event-io.mjs';
import { auditGovernanceEvents } from './lib/governance-audit.mjs';

function usage() {
  console.error('Usage: node audit-governance.mjs <events.json|events.jsonl> [--admin <G...> ...]');
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let eventsPath = '';
const initialAdmins = [];

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--admin') {
    const val = args[++i];
    if (!val || val.startsWith('-')) {
      console.error('Option --admin requires a Stellar address.');
      process.exit(1);
    }
    initialAdmins.push(val);
  } else if (!arg.startsWith('-') && !eventsPath) {
    eventsPath = arg;
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(1);
  }
}

if (!eventsPath) {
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

const result = auditGovernanceEvents(events, { initialAdmins });
console.log(JSON.stringify(result, null, 2));
if (!result.ok) {
  process.exit(2);
}
