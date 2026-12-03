#!/usr/bin/env node
/**
 * Validates a Proof of Spend JSON or JSONL event stream against the `proof-of-spend/1`
 * structural schema and Stellar StrKey (CRC-16) address checksums.
 *
 * Usage:
 *   node examples/validate-events.mjs <events.json|jsonl> [--no-strict-addresses] [--json]
 */

import { loadEventsFile } from './lib/event-io.mjs';
import { validateEventStream } from './lib/validate-events.mjs';

function printHelp() {
  console.log(
    [
      'Usage:',
      '  node examples/validate-events.mjs <events.json|jsonl> [options]',
      '',
      'Options:',
      '  --no-strict-addresses  Skip Stellar StrKey CRC-16 checksum validation on addresses',
      '  --json                 Output structured JSON validation report',
      '  -h, --help             Show this help message',
    ].join('\n'),
  );
}

function parseArgs(argv) {
  const opts = {
    input: null,
    strictAddresses: true,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--no-strict-addresses':
        opts.strictAddresses = false;
        break;
      case '--json':
        opts.json = true;
        break;
      default:
        if (arg.startsWith('-')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (opts.input !== null) {
          throw new Error(`Unexpected extra positional argument: ${arg}`);
        }
        opts.input = arg;
        break;
    }
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  if (!opts.input) {
    console.error('Error: missing required <events.json|jsonl> argument.');
    printHelp();
    process.exit(2);
  }

  let result;
  try {
    const events = loadEventsFile(opts.input);
    result = validateEventStream(events, { strictAddresses: opts.strictAddresses });
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log(`PASS: validated ${result.checkedEvents} Proof of Spend event(s) with 0 schema errors.`);
  } else {
    console.error(`FAIL: ${result.errors.length} schema error(s) in ${result.checkedEvents} event(s):`);
    for (const err of result.errors) {
      console.error(`  [event #${err.index}] ${err.field} (${err.code}): ${err.message}`);
    }
  }

  process.exit(result.ok ? 0 : 1);
}

main();
