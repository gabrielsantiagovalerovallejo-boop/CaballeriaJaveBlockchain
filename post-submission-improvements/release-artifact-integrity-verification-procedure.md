# Release Artifact Integrity Verification Procedure

## Purpose and status

This procedure proposes how a release artifact can be linked to its source revision and deployment evidence. It addresses provenance and integrity, not the functional correctness of the software.

It does not claim that PACTO's current deployed artifacts have been independently verified.

## Evidence chain

A future release record should connect:

- Source repository and commit.
- Build environment and toolchain.
- Dependency lock state.
- Build command and result.
- Artifact identifier and cryptographic digest.
- Test evidence associated with the source and artifact.
- Deployment transaction or hosting release reference.
- Network and contract identifiers, where applicable.
- Approver and release date.

## Verification procedure

1. Identify the exact source commit.
2. Reproduce or inspect the documented build process.
3. Calculate an artifact digest using an approved method.
4. Compare the digest with the release record.
5. Confirm that deployment references point to the intended network and artifact.
6. Verify contract identifiers against authoritative network evidence.
7. Record mismatches, missing provenance, and unresolved uncertainty.
8. Obtain review before making a stronger assurance claim.

## PACTO-specific limitation

The deployment manifest records active builds with build_verified set to false. This must remain visible. A deployment reference or successful build does not, by itself, prove byte-for-byte correspondence between source and deployed artifact.

## Integrity versus correctness

A matching digest establishes that two byte sequences match; it does not prove that the artifact is secure, correct, or appropriate. Functional tests, code review, and deployment verification answer different questions.

## Adoption checklist

- [ ] Identify source commit and build environment.
- [ ] Preserve build procedure and dependency versions.
- [ ] Record artifact digest.
- [ ] Link artifact to deployment evidence.
- [ ] Verify network and contract identifiers.
- [ ] Document missing or failed verification.
- [ ] Avoid claims beyond the evidence obtained.

## Status note

This is a proposed procedure. It does not change deployment manifests or mark any PACTO build as verified.