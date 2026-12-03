#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import {
  buildProofOfSpendReport,
  formatJournalCsv,
  formatReportMarkdown,
} from './lib/report.mjs';

function usage() {
  console.error('Usage: node build-report.mjs <events.json> [--format json|markdown|csv]');
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

let filePath = '';
let format = 'json';

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--format') {
    const val = args[++i];
    if (!val) {
      console.error('Option --format requires a value (json, markdown, csv).');
      process.exit(1);
    }
    format = val;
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

if (format !== 'json' && format !== 'markdown' && format !== 'csv') {
  console.error(`Unsupported format "${format}". Expected json, markdown or csv.`);
  process.exit(1);
}

let raw;
try {
  raw = JSON.parse(readFileSync(filePath, 'utf8'));
} catch (err) {
  console.error(`Failed to read events from "${filePath}": ${err.message}`);
  process.exit(1);
}

const events = Array.isArray(raw) ? raw : raw?.events;
let report;
try {
  report = buildProofOfSpendReport(events);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

if (format === 'markdown') {
  process.stdout.write(formatReportMarkdown(report));
} else if (format === 'csv') {
  process.stdout.write(formatJournalCsv(report));
} else {
  console.log(JSON.stringify(report, null, 2));
}
