import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildDonorStatement,
  formatDonorStatementCsv,
  formatDonorStatementMarkdown,
} from '../lib/donor-statement.mjs';
import { loadEventsFile } from '../lib/event-io.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.resolve(__dirname, '..', 'donor-statement.mjs');
const SAMPLE_PATH = path.resolve(__dirname, '..', 'fixtures', 'sample-events.json');

test('buildDonorStatement isolates on-ledger and off-ledger donors with exact BigInt totals', () => {
  const sample = loadEventsFile(SAMPLE_PATH);

  const donorB = buildDonorStatement(sample, { source: 'corporate-donor-b' });
  assert.equal(donorB.ok, true);
  assert.equal(donorB.eventCount, 3);
  assert.equal(donorB.currencies.length, 1);
  assert.equal(donorB.currencies[0].currency, 'USDC');
  assert.equal(donorB.currencies[0].budgetedFormatted, '1000.0000000');
  assert.equal(donorB.currencies[0].spentFormatted, '350.0000000');
  assert.equal(donorB.currencies[0].utilizationPct, '35.00%');
  assert.equal(donorB.onLedgerFunding[0].remainingFundsFormatted, '1150.0000000');
  assert.equal(donorB.expenditures.length, 1);
  assert.equal(donorB.expenditures[0].distinctSigners, true);

  const donorA = buildDonorStatement(sample, { source: 'agency-cooperation-a' });
  assert.equal(donorA.ok, true);
  assert.equal(donorA.eventCount, 2);
  assert.equal(donorA.currencies[0].currency, 'COP');
  assert.equal(donorA.onLedgerFunding.length, 0);
  assert.equal(donorA.expenditures.length, 1);
});

test('donor statement excludes non-positive spend events from itemized expenditures', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const validPayment = sample[4];

  sample.push(
    { ...validPayment, proposal_id: 40, amount: '0' },
    { ...validPayment, proposal_id: 41, amount: '-25000000' },
  );

  const stmt = buildDonorStatement(sample, { source: 'corporate-donor-b' });

  assert.equal(stmt.ok, false);
  assert.equal(stmt.expenditures.length, 1);
  assert.ok(stmt.expenditures.every((item) => BigInt(item.amount) > 0n));
  assert.equal(stmt.discrepancies.filter((item) => item.type === 'invalid_amount').length, 2);
});

test('Markdown and CSV exporters format donor statements and escape special characters', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const stmt = buildDonorStatement(sample, { source: 'corporate-donor-b' });

  const md = formatDonorStatementMarkdown(stmt);
  assert.match(md, /# Proof of Spend Donor Statement — corporate-donor-b/);
  assert.match(md, /\| USDC \| 1 \| 1000\.0000000 \| 350\.0000000 \| 650\.0000000 \| 35\.00% \|/);
  assert.match(md, /## On-ledger funding custody/);

  stmt.source = '<img src=x onerror=alert(1)>';
  const escapedMd = formatDonorStatementMarkdown(stmt);
  assert.ok(escapedMd.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(escapedMd.includes('<img src=x onerror=alert(1)>'), false);

  stmt.expenditures[0].proposal_id = '<img src=x onerror=alert(1)>';
  const proposalMd = formatDonorStatementMarkdown(stmt);
  assert.ok(proposalMd.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(proposalMd.includes('<img src=x onerror=alert(1)>'), false);
  stmt.expenditures[0].proposal_id = 4;

  const csv = formatDonorStatementCsv(stmt);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('type,proposal_id,project,source,line,'));
  assert.ok(lines[1].includes('payment_executed,4,soacha-community-kitchen,corporate-donor-b'));
});

test('donor CSV neutralizes formula-like text without changing numeric amounts', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const stmt = buildDonorStatement(sample, { source: 'corporate-donor-b' });
  stmt.expenditures[0].project = '=HYPERLINK("https://attacker.example")';
  stmt.expenditures[0].source = '  +SUM(1,1)';
  stmt.expenditures[0].to = '@malicious';

  const csv = formatDonorStatementCsv(stmt);
  assert.ok(csv.includes(`'=HYPERLINK(""https://attacker.example"")`));
  assert.ok(csv.includes(`"'  +SUM(1,1)"`));
  assert.ok(csv.includes("'@malicious"));
  assert.ok(csv.includes(',3500000000,350.0000000,'));
});

test('buildDonorStatement flags invariant violations inside a donor slice', () => {
  const sample = loadEventsFile(SAMPLE_PATH);
  const tampered = structuredClone(sample);
  // Make proposer == approver on donor B's payment_executed
  tampered[4].approver = tampered[4].proposer;

  const stmt = buildDonorStatement(tampered, { source: 'corporate-donor-b' });
  assert.equal(stmt.ok, false);
  assert.ok(stmt.violations.some((v) => v.code === 'self_approval'));
  assert.equal(stmt.expenditures[0].distinctSigners, false);
});

test('donor-statement.mjs CLI supports json/markdown/csv and returns proper exit codes', () => {
  const jsonOut = execFileSync(
    process.execPath,
    [CLI, SAMPLE_PATH, '--source', 'corporate-donor-b', '--format', 'json'],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(jsonOut);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.source, 'corporate-donor-b');

  const csvOut = execFileSync(
    process.execPath,
    [CLI, SAMPLE_PATH, '--source', 'agency-cooperation-a', '--format', 'csv'],
    { encoding: 'utf8' },
  );
  assert.ok(csvOut.includes('expense_recorded,3,soacha-community-kitchen'));

  // Non-existent source exits 2
  assert.throws(
    () => execFileSync(process.execPath, [CLI, SAMPLE_PATH, '--source', 'nobody'], { stdio: 'pipe' }),
    (err) => err.status === 2,
  );

  // Failing invariant exits 1
  const dir = mkdtempSync(path.join(tmpdir(), 'pos-donor-'));
  try {
    const tampered = structuredClone(loadEventsFile(SAMPLE_PATH));
    tampered[4].approver = tampered[4].proposer;
    const badPath = path.join(dir, 'tampered.json');
    writeFileSync(badPath, JSON.stringify({ events: tampered }), 'utf8');
    assert.throws(
      () => execFileSync(process.execPath, [CLI, badPath, '--source', 'corporate-donor-b'], { stdio: 'pipe' }),
      (err) => err.status === 1,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
