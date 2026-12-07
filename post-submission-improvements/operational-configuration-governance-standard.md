# Operational Configuration Governance Standard

## 1. Purpose

This standard proposes controls for managing configuration that influences PACTO's application, integrations, deployment references, and operational procedures. It aims to prevent undocumented changes, environment confusion, and accidental exposure of sensitive values.

This is a proposed standard, not a claim that PACTO currently has a configuration-management service or formal change-approval workflow.

## 2. Configuration categories

Classify configuration into:

- Public identifiers: network names, contract IDs, public account addresses.
- Environment settings: Testnet/Mainnet selection, endpoints, feature flags.
- Integration settings: anchor and RPC provider references.
- Operational policy: role mappings, thresholds, review windows.
- Sensitive values: API tokens, credentials, and signing material.

Sensitive values must never be committed to public documentation or source files. Private keys and seeds require separate custody controls and should not be treated as ordinary application configuration.

## 3. Configuration record

For each configuration item, record its purpose, owner, environment, source of truth, sensitivity, allowed values, change authority, validation method, and dependent components.

Avoid duplicating the same authoritative value across multiple documents without a clear source of truth.

## 4. Change controls

A proposed configuration change should include:

1. Reason and scope.
2. Affected environment and components.
3. Before-and-after values, with secrets redacted.
4. Risk and compatibility assessment.
5. Required approval.
6. Validation and test evidence.
7. Deployment or activation procedure.
8. Recovery approach.
9. Completion record and reviewer.

Emergency changes should be documented retrospectively and reviewed promptly.

## 5. Environment separation

Testnet and Mainnet settings must be explicit and independently reviewed. A configuration copied from one environment must not be assumed valid for another.

Network identity, contract identifiers, token identifiers, and RPC endpoints should be checked together. A correct-looking contract ID on the wrong network is still an unsafe configuration.

## 6. PACTO-specific boundaries

PACTO is documented as a Stellar Testnet MVP. Do not imply Mainnet readiness from the existence of configurable network references. The deployment manifest's `build_verified: false` values remain a separate artifact-verification limitation.

## 7. Drift and review

A future process may periodically compare deployed or active settings with the approved configuration record. Record drift, its impact, approval status, and remediation. Do not silently normalize unexplained differences.

## 8. Adoption checklist

- [ ] Inventory configuration items and owners.
- [ ] Classify public, operational, and secret values.
- [ ] Define an authoritative source for each item.
- [ ] Separate Testnet and Mainnet settings.
- [ ] Establish change approval and validation.
- [ ] Record emergency changes and review them.
- [ ] Detect and investigate configuration drift.
- [ ] Prevent secrets from entering public version control.

## 9. Status

This standard is proposed. It does not claim that PACTO has automated configuration governance, secret management, drift detection, or Mainnet configuration.
