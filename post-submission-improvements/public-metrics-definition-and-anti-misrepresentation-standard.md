# Public Metrics Definition and Anti-Misrepresentation Standard

## Purpose and status
This standard proposes controls for publishing project metrics so that figures are interpretable, reproducible, and not misleading. It does not claim that PACTO currently operates a public analytics pipeline.

## Metric specification
Every published metric should define:
- Name and intended interpretation.
- Numerator, denominator, and unit.
- Population and time window.
- Inclusion and exclusion rules.
- Source system and extraction date.
- Transformation and calculation method.
- Known gaps, uncertainty, and responsible owner.

## Avoid misleading aggregation
Do not combine testnet activity, simulations, live transactions, and off-chain estimates into one unlabeled total. Distinguish unique wallets from people, transaction count from donation count, and funds received from funds allocated or spent.

## Revision and correction
Version metric definitions, retain calculation history, and correct errors transparently. Explain material changes in methodology and avoid comparing periods with incompatible definitions.

## PACTO boundary
A testnet demo and simulated contract calls do not establish real-world donations, beneficiaries reached, or social impact. Metrics must disclose their environment and evidence type.

## Adoption checklist
- [ ] Define each metric and its denominator.
- [ ] Identify authoritative data sources.
- [ ] Separate simulations from confirmed transactions.
- [ ] Document exclusions and uncertainty.
- [ ] Review privacy and re-identification risk.
- [ ] Version definitions and corrections.

## Status note
This is proposed reporting guidance, not a claim that any specific impact metric has been measured.