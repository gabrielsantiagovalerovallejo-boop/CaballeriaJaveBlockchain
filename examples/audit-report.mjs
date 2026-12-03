#!/usr/bin/env node
import { buildComplianceAudit, formatComplianceMarkdown } from './lib/compliance.mjs';
import { loadEventsFile } from './lib/event-io.mjs';

function usage() {
  console.error(
    'Usage: node audit-report.mjs <events.json|events.jsonl> [--format json|markdown] [--admin <G...> ...]',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let eventsPath = '';
let format = 'json';
const initialAdmins = [];

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--format') {
    format = args[++i] ?? '';
  } else if (arg === '--admin') {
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

if (!eventsPath || (format !== 'json' && format !== 'markdown')) {
  usage();
  process.exit(1);
}

let events;
try {
  events = loadEventsFile(eventsPath);
} catch (err) {
  console.error(`Failed to load events: ${err.message}`);
  process.exit(1);
}

const audit = buildComplianceAudit(events, { initialAdmins });
if (format === 'markdown') {
  process.stdout.write(formatComplianceMarkdown(audit));
} else {
  console.log(JSON.stringify(audit, null, 2));
}

if (!audit.ok) {
  process.exit(2);
}
