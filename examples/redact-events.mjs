#!/usr/bin/env node
/**
 * Redacts human-readable `project`, `line`, and `source` identifiers in a Proof of
 * Spend event stream into deterministic 64-char SHA-256 hex digests (matching on-chain
 * BytesN<32> identifiers) for privacy-preserving public sharing and audits.
 *
 * Usage:
 *   node examples/redact-events.mjs <events.json|jsonl> [--salt <str>] [--mapping-out <map.json>] [--format json|jsonl] [--out <file>]
 */

import { writeFileSync } from 'node:fs';
import { loadEventsFile } from './lib/event-io.mjs';
import { serializeEvents } from './lib/query.mjs';
import { redactProofOfSpendEvents } from './lib/redact.mjs';

function printHelp() {
  console.log(
    [
      'Usage:',
      '  node examples/redact-events.mjs <events.json|jsonl> [options]',
      '',
      'Options:',
      '  --salt <str>           Optional domain-separation salt prepended before hashing',
      '  --mapping-out <path>   Write plaintext-to-hash mapping JSON to a private file',
      '  --format json|jsonl    Output format (default: json)',
      '  --out <path>           Write redacted events to file instead of stdout',
      '  -h, --help             Show this help message',
    ].join('\n'),
  );
}

function requireValue(argv, index, flag) {
  const val = argv[index];
  if (val === undefined) {
    throw new Error(`${flag} requires a value.`);
  }
  return val;
}

function parseArgs(argv) {
  const opts = {
    input: null,
    salt: '',
    mappingOut: null,
    format: 'json',
    out: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--salt':
        opts.salt = requireValue(argv, ++i, '--salt');
        break;
      case '--mapping-out':
        opts.mappingOut = requireValue(argv, ++i, '--mapping-out');
        break;
      case '--format': {
        const fmt = requireValue(argv, ++i, '--format');
        if (fmt !== 'json' && fmt !== 'jsonl') {
          throw new Error(`--format must be "json" or "jsonl", got "${fmt}".`);
        }
        opts.format = fmt;
        break;
      }
      case '--out':
        opts.out = requireValue(argv, ++i, '--out');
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

  try {
    const events = loadEventsFile(opts.input);
    const { events: redacted, mapping } = redactProofOfSpendEvents(events, { salt: opts.salt });
    const output = serializeEvents(redacted, opts.format);

    if (opts.mappingOut) {
      writeFileSync(
        opts.mappingOut,
        `${JSON.stringify({ saltUsed: opts.salt.length > 0, mapping }, null, 2)}\n`,
        'utf8',
      );
    }

    if (opts.out) {
      writeFileSync(opts.out, output, 'utf8');
    } else {
      process.stdout.write(output);
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }
}

main();
