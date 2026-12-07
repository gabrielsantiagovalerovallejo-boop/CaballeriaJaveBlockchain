# Project complexity assessment

## Assessment dimensions

This document provides a qualitative framework for future maintainers. It does not assign a complexity score to the repository.

| Dimension | Why it matters in PACTO |
|---|---|
| Contract boundaries | Registry and treasury have separate responsibilities and interfaces. |
| Authorization | Registry verifier permissions and treasury role/approval rules must be understood together. |
| External dependencies | Anchors, RPC providers, explorers and Vercel are outside contract execution. |
| Data boundaries | Identity documents remain off-chain while decision metadata is public. |
| Deployment provenance | Source, WASM hash, contract ID and network must be correlated. |
| Historical compatibility | Retired contracts and older deployments must not be confused with active instances. |
| Event interpretation | Public event history may be limited by RPC retention. |

## Review method

1. Fix the repository commit and active deployment manifest being assessed.
2. Map components and their dependencies.
3. Identify privileged operations and external trust assumptions.
4. Trace a representative KYC/KYB decision and funding check.
5. Record areas requiring specialist knowledge or external services.
6. Document evidence gaps and maintenance risks.

A future score should publish its scale and evidence. This page is a framework, not an automated repository analysis.
