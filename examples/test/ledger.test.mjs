import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { buildTrialBalance, formatTrialBalanceMarkdown } from '../lib/ledger.mjs';
import { REPO_ROOT } from '../lib/proof-of-spend.mjs';

const tbScript = resolve(REPO_ROOT, 'examples/trial-balance.mjs');
const sampleFixture = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');

describe('buildTrialBalance', () => {
  it('produces a balanced multi-currency double-entry trial balance on the sample fixture', () => {
    const raw = JSON.parse(readFileSync(sampleFixture, 'utf8'));
    const tb = buildTrialBalance(raw.events, { treasuryCurrency: 'USDC' });

    assert.equal(tb.balanced, true);
    assert.equal(tb.journalEntryCount, 3);
    assert.equal(tb.totals.length, 2);

    const usdcTreasury = tb.accounts.find(
      (a) => a.currency === 'USDC' && a.account === 'treasury_asset',
    );
    assert.equal(usdcTreasury.debitsFormatted, '1500.0000000');
    assert.equal(usdcTreasury.creditsFormatted, '350.0000000');
    assert.equal(usdcTreasury.netBalanceFormatted, '1150.0000000');
    assert.equal(usdcTreasury.entryCount, 2);

    const md = formatTrialBalanceMarkdown(tb);
    assert.match(md, /- \*\*Balanced:\*\* YES/);
    assert.match(md, /\| USDC \| 1850\.0000000 \| 1850\.0000000 \| YES \|/);
  });

  it('escapes untrusted currency, chart and account values in Markdown tables', () => {
    const tb = buildTrialBalance([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CUSTOM|CHART', account: '5135', currency: 'COP|USD',
        budget: '100', proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', proposal_id: 1, project: 'p', source: 's', line: 'l',
        chart: 'CUSTOM|CHART', account: '5135|supplies\nfood<script>', currency: 'COP|USD',
        amount: '10', receipt_hash: 'ab'.repeat(32), proposer: 'G1', approver: 'G2',
      },
    ]);
    const md = formatTrialBalanceMarkdown(tb);

    assert.ok(md.includes('COP\\|USD'));
    assert.ok(md.includes('CUSTOM\\|CHART'));
    assert.ok(md.includes('5135\\|supplies<br>food&lt;script&gt;'));
    assert.equal(md.includes('<script>'), false);
    assert.equal(md.includes('COP|USD'), false);
  });

  it('handles empty event arrays cleanly', () => {
    const tb = buildTrialBalance([]);
    assert.equal(tb.balanced, true);
    assert.equal(tb.journalEntryCount, 0);
    assert.deepEqual(tb.accounts, []);
    assert.match(formatTrialBalanceMarkdown(tb), /_No journal entries recorded\._/);
  });
});

describe('trial-balance CLI', () => {
  it('supports JSON and Markdown output and rejects unsupported formats', () => {
    const jsonRes = spawnSync(process.execPath, [tbScript, sampleFixture], { encoding: 'utf8' });
    assert.equal(jsonRes.status, 0);
    assert.equal(JSON.parse(jsonRes.stdout).balanced, true);

    const mdRes = spawnSync(process.execPath, [tbScript, sampleFixture, '--format', 'markdown'], {
      encoding: 'utf8',
    });
    assert.equal(mdRes.status, 0);
    assert.match(mdRes.stdout, /^# Proof of Spend General Ledger Trial Balance/m);

    const badRes = spawnSync(process.execPath, [tbScript, sampleFixture, '--format', 'xml'], {
      encoding: 'utf8',
    });
    assert.equal(badRes.status, 1);
  });
});
