#!/usr/bin/env node
/**
 * Generates a deterministic synthetic Proof of Spend dataset and benchmarks the
 * full offline audit pipeline (invariants, report, trial balance, governance).
 *
 * Usage:
 *   node examples/bench-pipeline.mjs [--projects N] [--lines N] [--expenses N] [--payments N] [--json]
 */

import { runPipelineBenchmark } from './lib/benchmark.mjs';

function printHelp() {
  console.log(
    [
      'Usage:',
      '  node examples/bench-pipeline.mjs [options]',
      '',
      'Options:',
      '  --projects N    Number of synthetic projects (default: 5)',
      '  --lines N       Budget lines per project (default: 4)',
      '  --expenses N    Off-ledger expense_recorded events per line (default: 10)',
      '  --payments N    On-ledger payment_executed events per line (default: 5)',
      '  --json          Output structured JSON instead of text summary',
      '  -h, --help      Show this help message',
    ].join('\n'),
  );
}

function parseIntArg(raw, flagName, min) {
  if (!raw || !/^\d+$/.test(raw)) {
    throw new Error(`${flagName} requires an integer >= ${min}.`);
  }
  const n = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(n) || n < min) {
    throw new Error(`${flagName} requires an integer >= ${min}.`);
  }
  return n;
}

function parseArgs(argv) {
  const opts = {
    projects: 5,
    linesPerProject: 4,
    expensesPerLine: 10,
    paymentsPerLine: 5,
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
      case '--json':
        opts.json = true;
        break;
      case '--projects':
        opts.projects = parseIntArg(argv[++i], '--projects', 1);
        break;
      case '--lines':
        opts.linesPerProject = parseIntArg(argv[++i], '--lines', 1);
        break;
      case '--expenses':
        opts.expensesPerLine = parseIntArg(argv[++i], '--expenses', 0);
        break;
      case '--payments':
        opts.paymentsPerLine = parseIntArg(argv[++i], '--payments', 0);
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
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

  const summary = runPipelineBenchmark(opts);

  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log('Proof of Spend Audit Pipeline Benchmark');
    console.log(`  Events processed : ${summary.eventCount}`);
    console.log(`  Journal entries  : ${summary.journalEntryCount}`);
    console.log(`  Lines / Sources  : ${summary.lineCount} / ${summary.sourceCount}`);
    console.log(`  Generate time    : ${summary.generateMs} ms`);
    console.log(`  Pipeline time    : ${summary.pipelineMs} ms (${summary.eventsPerSec} events/s)`);
    console.log(
      `  Stage timings    : invariants=${summary.stages.invariantsMs}ms report=${summary.stages.reportMs}ms trialBalance=${summary.stages.trialBalanceMs}ms governance=${summary.stages.governanceMs}ms`,
    );
    console.log(`  Audit status     : ${summary.ok ? 'PASS' : 'FAIL'} (balanced=${summary.balanced})`);
  }

  process.exit(summary.ok ? 0 : 1);
}

main();
