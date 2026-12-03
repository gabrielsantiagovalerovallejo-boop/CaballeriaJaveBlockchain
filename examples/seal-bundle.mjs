#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createBundleManifest, verifyBundleManifest } from './lib/seal.mjs';

function usage() {
  console.error(
    'Usage:\n' +
      '  node seal-bundle.mjs seal <events.json|jsonl> --receipts-dir <dir> --out <bundle-manifest.json>\n' +
      '  node seal-bundle.mjs verify <bundle-manifest.json>',
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
  usage();
  process.exit(args.length === 0 ? 1 : 0);
}

const mode = args[0];

if (mode === 'verify') {
  const manifestPath = args[1];
  if (!manifestPath || args.length !== 2) {
    usage();
    process.exit(1);
  }
  try {
    const res = verifyBundleManifest(manifestPath);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(2);
  } catch (err) {
    console.error(`Failed to verify manifest: ${err.message}`);
    process.exit(1);
  }
} else if (mode === 'seal') {
  let eventsPath = '';
  let receiptsDir = '';
  let outPath = '';
  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--receipts-dir') {
      receiptsDir = args[++i] ?? '';
    } else if (arg === '--out') {
      outPath = args[++i] ?? '';
    } else if (!arg.startsWith('-') && !eventsPath) {
      eventsPath = arg;
    } else {
      console.error(`Unknown argument: ${arg}`);
      usage();
      process.exit(1);
    }
  }
  if (!eventsPath || !receiptsDir || !outPath) {
    usage();
    process.exit(1);
  }
  try {
    const manifest = createBundleManifest({
      baseDir: dirname(outPath),
      eventsPath,
      receiptsDir,
    });
    writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify({ sealed: outPath, bundleHash: manifest.bundleHash, receipts: manifest.receipts.length }, null, 2));
  } catch (err) {
    console.error(`Failed to seal bundle: ${err.message}`);
    process.exit(1);
  }
} else {
  console.error(`Unknown subcommand "${mode}". Expected "seal" or "verify".`);
  usage();
  process.exit(1);
}
