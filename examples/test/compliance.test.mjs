import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { buildComplianceAudit, formatComplianceMarkdown } from '../lib/compliance.mjs';
import { REPO_ROOT } from '../lib/proof-of-spend.mjs';

const auditScript = resolve(REPO_ROOT, 'examples/audit-report.mjs');
const sampleFixture = resolve(REPO_ROOT, 'examples/fixtures/sample-events.json');

describe('buildComplianceAudit', () => {
  it('computes per-currency utilization percentages and PASS verdict on valid events', () => {
    const audit = buildComplianceAudit([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        account: '5135',
        currency: 'USDC',
        budget: '2000000000',
        proposer: 'G1',
        approver: 'G2',
      },
      {
        type: 'expense_recorded',
        proposal_id: 2,
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'CO_PUC',
        account: '5135',
        currency: 'USDC',
        amount: '500000000',
        receipt_hash: 'aa'.repeat(32),
        proposer: 'G1',
        approver: 'G2',
        line_paid: '500000000',
        line_budget: '2000000000',
      },
    ]);

    assert.equal(audit.verdict, 'PASS');
    assert.equal(audit.ok, true);
    assert.equal(audit.currencies.length, 1);
    assert.equal(audit.currencies[0].utilization, '25.00%');
    const md = formatComplianceMarkdown(audit);
    assert.match(md, /- \*\*Verdict:\*\* PASS/);
    assert.match(md, /\| USDC \| 1 \| 200\.0000000 \| 50\.0000000 \| 150\.0000000 \| 25\.00% \|/);
  });

  it('escapes untrusted currency labels in the execution summary table', () => {
    const audit = buildComplianceAudit([
      {
        type: 'budget_set', project: 'p', line: 'l', source: 's',
        chart: 'CO_PUC', account: '5135', currency: 'COP|USD',
        budget: '100', proposer: 'G1', approver: 'G2',
      },
    ]);

    const md = formatComplianceMarkdown(audit);
    assert.ok(md.includes('COP\\|USD'));
    assert.equal(md.includes('| COP|USD |'), false);
  });

  it('fails compliance when an event uses an unregistered chart of accounts', () => {
    const audit = buildComplianceAudit([
      {
        type: 'budget_set',
        project: 'p1',
        line: 'l1',
        source: 's1',
        chart: 'UNREGISTERED_CHART',
        account: '5135',
        currency: 'COP',
        budget: '100000000',
        proposer: 'G1',
        approver: 'G2',
      },
    ]);

    assert.equal(audit.ok, false);
    assert.equal(audit.verdict, 'FAIL');
    assert.deepEqual(audit.reportChecks.unknownCharts, ['UNREGISTERED_CHART']);
  });

  it('renders report discrepancies and duplicate receipts in Markdown findings', () => {
    const hash = 'ab'.repeat(32);
    const audit = buildComplianceAudit([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', account: '5135', currency: 'COP', budget: '100',
        proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', proposal_id: '10<img src=x onerror=alert(1)>', project: 'p', source: 's', line: 'l',
        chart: 'IFRS', account: '5135', currency: 'COP', amount: '10',
        receipt_hash: hash, proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', proposal_id: 11, project: 'p', source: 's', line: 'l',
        chart: 'CO_PUC', account: '5135', currency: 'COP', amount: '10',
        receipt_hash: hash, proposer: 'G1', approver: 'G2',
      },
    ]);

    assert.equal(audit.verdict, 'FAIL');
    assert.equal(audit.reportChecks.discrepancyCount, 1);
    assert.equal(audit.reportChecks.duplicateReceiptCount, 1);
    assert.equal(audit.reportChecks.discrepancies[0].type, 'chart_mismatch');
    assert.equal(audit.reportChecks.duplicateReceipts[0].duplicate_proposal_id, 11);
    const md = formatComplianceMarkdown(audit);
    assert.match(md, /\[Report \/ chart_mismatch\]/);
    assert.match(md, /\[Report \/ duplicate_receipt\]/);
    assert.ok(md.includes('proposal #10&lt;img src=x onerror=alert(1)&gt;'));
    assert.equal(md.includes('<img src=x onerror=alert(1)>'), false);
    assert.match(md, /proposal #11/);
    assert.match(md, /project p \/ source s \/ line l/);
  });

  it('identifies the affected project, source and line for running-total findings', () => {
    const audit = buildComplianceAudit([
      {
        type: 'budget_set', project: 'community|kitchen', source: 'donor-a',
        line: 'food supplies', chart: 'CO_PUC', account: '5135',
        currency: 'COP', budget: '100', proposer: 'G1', approver: 'G2',
      },
      {
        type: 'expense_recorded', proposal_id: 20, project: 'community|kitchen',
        source: 'donor-a', line: 'food supplies', chart: 'CO_PUC',
        account: '5135', currency: 'COP', amount: '10',
        receipt_hash: 'cd'.repeat(32), line_paid: '9',
        proposer: 'G1', approver: 'G2',
      },
    ]);

    const md = formatComplianceMarkdown(audit);
    assert.match(md, /line_paid_mismatch/);
    assert.ok(md.includes('project community\\|kitchen / source donor-a / line food supplies'));
  });

  it('escapes unregistered chart names in Markdown output', () => {
    const audit = buildComplianceAudit([
      {
        type: 'budget_set', project: 'p', source: 's', line: 'l',
        chart: 'UNKNOWN|CHART<img src=x onerror=alert(1)>', account: '1', currency: 'COP',
        budget: '100', proposer: 'G1', approver: 'G2',
      },
    ]);

    const md = formatComplianceMarkdown(audit);
    assert.match(md, /Report discrepancies:\*\* 0/);
    assert.match(md, /Unregistered charts:\*\* 1/);
    assert.ok(md.includes('UNKNOWN\\|CHART&lt;img src=x onerror=alert(1)&gt;'));
    assert.equal(md.includes('<img src=x onerror=alert(1)>'), false);
  });

  it('escapes untrusted member identifiers in governance finding messages', () => {
    const audit = buildComplianceAudit(
      [{ type: 'member_removed', member: 'G|1\r- forged finding' }],
      { initialAdmins: ['G1', 'G2'] },
    );

    const md = formatComplianceMarkdown(audit);
    assert.ok(md.includes('G\\|1 - forged finding'));
    assert.equal(md.includes('\r- forged finding'), false);
  });

  it('produces FAIL verdict with grouped invariant and governance findings', () => {
    const audit = buildComplianceAudit(
      [
        { type: 'member_removed', member: 'G2' },
        {
          type: 'budget_set',
          project: 'p1',
          line: 'l1',
          source: 's1',
          chart: 'CO_PUC',
          account: '5135',
          currency: 'COP',
          budget: '100',
          proposer: 'G1',
          approver: 'G1',
        },
      ],
      { initialAdmins: ['G1', 'G2'] },
    );

    assert.equal(audit.verdict, 'FAIL');
    assert.equal(audit.ok, false);
    assert.equal(audit.invariants.byInvariant.invariant_1, 1);
    assert.equal(audit.governance.findings.length, 1);
    const md = formatComplianceMarkdown(audit);
    assert.match(md, /## Findings/);
    assert.match(md, /self_approval/);
    assert.match(md, /quorum_lost/);
  });
});

describe('audit-report CLI', () => {
  it('exits 0 on valid sample fixture in JSON and Markdown and exits 2 on failing JSONL', () => {
    const okRes = spawnSync(process.execPath, [auditScript, sampleFixture, '--format', 'markdown'], {
      encoding: 'utf8',
    });
    assert.equal(okRes.status, 0);
    assert.match(okRes.stdout, /\*\*Verdict:\*\* PASS/);

    const dir = mkdtempSync(join(tmpdir(), 'truway-audit-'));
    try {
      const badJsonl = join(dir, 'bad.jsonl');
      writeFileSync(
        badJsonl,
        '{"type":"budget_set","project":"p","line":"l","source":"s","chart":"CO_PUC","account":"5135","currency":"COP","budget":"100","proposer":"G1","approver":"G1"}\n',
      );
      const failRes = spawnSync(process.execPath, [auditScript, badJsonl], { encoding: 'utf8' });
      assert.equal(failRes.status, 2);
      const parsed = JSON.parse(failRes.stdout);
      assert.equal(parsed.verdict, 'FAIL');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('exits 1 for usage and event-file input errors', () => {
    const usageRes = spawnSync(process.execPath, [auditScript], { encoding: 'utf8' });
    assert.equal(usageRes.status, 1);
    assert.match(usageRes.stderr, /Usage:/);

    const dir = mkdtempSync(join(tmpdir(), 'truway-audit-input-'));
    try {
      const missingFile = join(dir, 'missing.json');
      const inputRes = spawnSync(process.execPath, [auditScript, missingFile], {
        encoding: 'utf8',
      });
      assert.equal(inputRes.status, 1);
      assert.match(inputRes.stderr, /Failed to load events:/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

});
