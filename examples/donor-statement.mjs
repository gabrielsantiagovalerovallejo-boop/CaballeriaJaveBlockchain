#!/usr/bin/env node
/**
 * Generates an isolated, verifiable Donor / Funder Statement for a single funding
 * `source` from a Proof of Spend JSON or JSONL event stream.
 *
 * Usage:
 *   node examples/donor-statement.mjs <events.json|jsonl> --source <source> [--project <project>] [--format json|markdown|csv]
 */

import {
  buildDonorStatement,
  formatDonorStatementCsv,
  formatDonorStatementMarkdown,
} from './lib/donor-statement.mjs';
import { loadEventsFile } from './lib/event-io.mjs';

function printHelp() {
  console.log(
    [
      'Usage:',
      '  node examples/donor-statement.mjs <events.json|jsonl> --source <id> [options]',
      '',
      'Options:',
      '  --source <id>               Funding source identifier (required)',
      '  --project <id>              Optional project filter',
      '  --format json|markdown|csv  Output format (default: json)',
      '  -h, --help                  Show this help message',
    ].join('\n'),
  );
}

function requireVal(argv, idx, flag) {
  const v = argv[idx];
  if (v === undefined) throw new Error(`${flag} requires a value.`);
  return v;
}

function parseArgs(argv) {
  const opts = {
    input: null,
    source: null,
    project: null,
    format: 'json',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--source':
        opts.source = requireVal(argv, ++i, '--source');
        break;
      case '--project':
        opts.project = requireVal(argv, ++i, '--project');
        break;
      case '--format': {
        const fmt = requireVal(argv, ++i, '--format');
        if (fmt !== 'json' && fmt !== 'markdown' && fmt !== 'csv') {
          throw new Error(`--format must be "json", "markdown", or "csv", got "${fmt}".`);
        }
        opts.format = fmt;
        break;
      }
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

  if (!opts.input || !opts.source) {
    console.error('Error: both <events.json|jsonl> and --source <id> are required.');
    printHelp();
    process.exit(2);
  }

  let stmt;
  try {
    const events = loadEventsFile(opts.input);
    stmt = buildDonorStatement(events, { source: opts.source, project: opts.project });
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  if (stmt.eventCount === 0) {
    console.error(`Error: no Proof of Spend events matched source "${opts.source}".`);
    process.exit(2);
  }

  if (opts.format === 'markdown') {
    process.stdout.write(formatDonorStatementMarkdown(stmt));
  } else if (opts.format === 'csv') {
    process.stdout.write(formatDonorStatementCsv(stmt));
  } else {
    console.log(JSON.stringify(stmt, null, 2));
  }

  process.exit(stmt.ok ? 0 : 1);
}

main();
