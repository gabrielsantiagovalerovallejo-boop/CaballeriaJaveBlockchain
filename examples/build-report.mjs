#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { buildProofOfSpendReport } from './lib/report.mjs';

const args = process.argv.slice(2);
if (args.length !== 1 || args[0] === '-h' || args[0] === '--help') {
  console.error('Usage: node build-report.mjs <events.json>');
  process.exit(args.length === 1 ? 0 : 1);
}

const raw = JSON.parse(readFileSync(args[0], 'utf8'));
const events = Array.isArray(raw) ? raw : raw.events;
const report = buildProofOfSpendReport(events);
console.log(JSON.stringify(report, null, 2));
