import { auditGovernanceEvents } from './governance-audit.mjs';
import { verifyProofOfSpendInvariants } from './invariants.mjs';
import { buildProofOfSpendReport, formatFixed7 } from './report.mjs';

function pctFixed(paidBigInt, budgetBigInt) {
  if (budgetBigInt <= 0n) return '0.00%';
  const bps = (paidBigInt * 10_000n) / budgetBigInt;
  const whole = bps / 100n;
  const frac = (bps % 100n).toString().padStart(2, '0');
  return `${whole}.${frac}%`;
}

/**
 * Combines budget execution totals, Proof of Spend invariant checks, and
 * governance/upgrade audits into a single compliance report.
 */
export function buildComplianceAudit(events, { initialAdmins = [] } = {}) {
  const report = buildProofOfSpendReport(events);
  const invariants = verifyProofOfSpendInvariants(events);
  const governance = auditGovernanceEvents(events, { initialAdmins });

  const totalsByCurrency = new Map();
  for (const line of report.lines) {
    const currency = line.currency || 'UNKNOWN';
    const cur = totalsByCurrency.get(currency) ?? { budget: 0n, paid: 0n, lineCount: 0 };
    cur.budget += BigInt(line.budget);
    cur.paid += BigInt(line.paid);
    cur.lineCount += 1;
    totalsByCurrency.set(currency, cur);
  }

  const currencySummaries = [...totalsByCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, agg]) => ({
      currency,
      lineCount: agg.lineCount,
      budget: agg.budget.toString(),
      budgetFormatted: formatFixed7(agg.budget),
      paid: agg.paid.toString(),
      paidFormatted: formatFixed7(agg.paid),
      remaining: (agg.budget - agg.paid).toString(),
      remainingFormatted: formatFixed7(agg.budget - agg.paid),
      utilization: pctFixed(agg.paid, agg.budget),
    }));

  const violationsByInvariant = {};
  for (const v of invariants.violations) {
    const key = `invariant_${v.invariant}`;
    violationsByInvariant[key] = (violationsByInvariant[key] ?? 0) + 1;
  }

  const ok =
    invariants.ok &&
    governance.ok &&
    report.discrepancies.length === 0 &&
    report.duplicateReceipts.length === 0 &&
    report.unknownCharts.length === 0;

  return {
    verdict: ok ? 'PASS' : 'FAIL',
    ok,
    eventCount: events.length,
    currencies: currencySummaries,
    invariants: {
      ok: invariants.ok,
      violationCount: invariants.violations.length,
      byInvariant: violationsByInvariant,
      violations: invariants.violations,
    },
    governance: {
      ok: governance.ok,
      quorumHeld: governance.quorumHeld,
      roleCounts: governance.roleCounts,
      upgradeCount: governance.upgrades.length,
      postUpgradeEventCount: governance.postUpgradeEventCount,
      findings: governance.findings,
    },
    reportChecks: {
      discrepancyCount: report.discrepancies.length,
      discrepancies: report.discrepancies,
      duplicateReceiptCount: report.duplicateReceipts.length,
      duplicateReceipts: report.duplicateReceipts,
      unknownCharts: report.unknownCharts,
    },
  };
}

function markdownText(value) {
  return String(value ?? '-')
    .replace(/\\/g, '\\\\')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\|/g, '\\|')
    .replace(/\r\n|\r|\n/g, ' ');
}

function discrepancyLocation(discrepancy) {
  let project = discrepancy.project;
  let source = discrepancy.source;
  let line = discrepancy.line;

  if (discrepancy.key) {
    try {
      const key = JSON.parse(discrepancy.key);
      if (Array.isArray(key)) {
        [project, source, line] = key;
      }
    } catch {
      // Keep explicit fields when the key is not a serialized line identifier.
    }
  }

  const parts = [];
  if (project !== undefined) parts.push(`project ${markdownText(project)}`);
  if (source !== undefined) parts.push(`source ${markdownText(source)}`);
  if (line !== undefined) parts.push(`line ${markdownText(line)}`);
  return parts.length ? ` — ${parts.join(' / ')}` : '';
}

/**
 * Renders a compliance audit result as an executive Markdown report.
 */
export function formatComplianceMarkdown(audit) {
  const lines = [
    '# Proof of Spend Compliance Audit',
    '',
    `- **Verdict:** ${audit.verdict}`,
    `- **Events audited:** ${audit.eventCount}`,
    `- **Invariant violations:** ${audit.invariants.violationCount}`,
    `- **Governance findings:** ${audit.governance.findings.length}`,
    `- **Report discrepancies:** ${audit.reportChecks.discrepancyCount}`,
    `- **Duplicate receipts:** ${audit.reportChecks.duplicateReceiptCount}`,
    `- **Unregistered charts:** ${audit.reportChecks.unknownCharts.length}`,
    `- **Contract upgrades recorded:** ${audit.governance.upgradeCount}`,
    '',
    '## Execution totals by currency',
    '',
  ];

  if (audit.currencies.length === 0) {
    lines.push('_No budget lines recorded._', '');
  } else {
    lines.push(
      '| Currency | Lines | Budget | Paid | Remaining | Utilization |',
      '|---|---:|---:|---:|---:|---:|',
    );
    for (const c of audit.currencies) {
      lines.push(
        `| ${markdownText(c.currency)} | ${c.lineCount} | ${c.budgetFormatted} | ${c.paidFormatted} | ${c.remainingFormatted} | ${c.utilization} |`,
      );
    }
    lines.push('');
  }

  const hasReportFindings =
    audit.reportChecks.discrepancies.length > 0 ||
    audit.reportChecks.duplicateReceipts.length > 0 ||
    audit.reportChecks.unknownCharts.length > 0;
  if (audit.invariants.violations.length > 0 || audit.governance.findings.length > 0 || hasReportFindings) {
    lines.push('## Findings', '');
    for (const v of audit.invariants.violations) {
      lines.push(`- [Invariant ${v.invariant} / ${v.code}] (event #${v.index}): ${markdownText(v.message)}`);
    }
    for (const f of audit.governance.findings) {
      lines.push(`- [Governance / ${f.code}] (event #${f.index}): ${markdownText(f.message)}`);
    }
    for (const d of audit.reportChecks.discrepancies) {
      const event = d.proposal_id === null || d.proposal_id === undefined
        ? markdownText(d.event)
        : `${markdownText(d.event)}, proposal #${markdownText(d.proposal_id)}`;
      const detail = d.expected !== undefined
        ? ` (expected ${markdownText(d.expected)}; reported ${markdownText(d.reported)})`
        : d.reason ? ` (${markdownText(d.reason)})`
          : d.amount !== undefined ? ` (amount ${markdownText(d.amount)}; field ${markdownText(d.field)})` : '';
      lines.push(`- [Report / ${markdownText(d.type)}] ${event}${discrepancyLocation(d)}${detail}`);
    }
    for (const duplicate of audit.reportChecks.duplicateReceipts) {
      lines.push(
        `- [Report / duplicate_receipt] Receipt ${duplicate.receipt_hash} is used by proposals #${markdownText(duplicate.first_proposal_id)} and #${markdownText(duplicate.duplicate_proposal_id)}.`,
      );
    }
    for (const chart of audit.reportChecks.unknownCharts) {
      lines.push(`- [Report / unknown_chart] Unregistered chart: ${markdownText(chart)}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
