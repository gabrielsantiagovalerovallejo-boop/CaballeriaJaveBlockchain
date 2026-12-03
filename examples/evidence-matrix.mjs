#!/usr/bin/env node
/**
 * Builds an Evidence Coverage Matrix matching `expense_recorded` and `payment_executed`
 * events against supporting documents on disk, flagging missing receipts, orphan files,
 * and duplicate-content files.
 *
 * Usage:
 *   node examples/evidence-matrix.mjs <events.json|jsonl> --receipts-dir <dir> [--format json|markdown] [--allow-orphans]
 */

import { loadEventsFile } from './lib/event-io.mjs';
import { buildEvidenceMatrix, formatEvidenceMatrixMarkdown } from './lib/evidence-matrix.mjs';

function printHelp() {
  console.log(
    [
      'Usage:',
      '  node examples/evidence-matrix.mjs <events.json|jsonl> --receipts-dir <dir> [options]',
      '',
      'Options:',
      '  --receipts-dir <dir>    Directory containing supporting receipt documents (required)',
      '  --format json|markdown  Output format (default: json)',
      '  --allow-orphans         Exit 0 even if unreferenced orphan files exist in receipts dir',
      '  -h, --help              Show this help message',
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
    receiptsDir: null,
    format: 'json',
    allowOrphans: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--receipts-dir':
        opts.receiptsDir = requireVal(argv, ++i, '--receipts-dir');
        break;
      case '--format': {
        const fmt = requireVal(argv, ++i, '--format');
        if (fmt !== 'json' && fmt !== 'markdown') {
          throw new Error(`--format must be "json" or "markdown", got "${fmt}".`);
        }
        opts.format = fmt;
        break;
      }
      case '--allow-orphans':
        opts.allowOrphans = true;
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

  if (!opts.input || !opts.receiptsDir) {
    console.error('Error: both <events.json|jsonl> and --receipts-dir <dir> are required.');
    printHelp();
    process.exit(2);
  }

  let matrix;
  try {
    const events = loadEventsFile(opts.input);
    matrix = buildEvidenceMatrix(events, opts.receiptsDir);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  if (opts.format === 'markdown') {
    process.stdout.write(formatEvidenceMatrixMarkdown(matrix));
  } else {
    console.log(JSON.stringify(matrix, null, 2));
  }

  const ok = matrix.missingCount === 0 && (opts.allowOrphans || matrix.orphanCount === 0);
  process.exit(ok ? 0 : 1);
}

main();
