# Implementación KYC/KYB de PACTO

**PACTO** es la solución de Juanda y Santi al reto KYC/KYB de Legacy Ledger. Esta guía describe la implementación técnica de la capa de confianza: autenticación SEP-10, expedientes SEP-12, revisión humana y registro de decisiones KYC/KYB en Soroban.

Empieza por la [visión integral de PACTO](pacto-project-overview.md) para comprender el problema, el recorrido completo y la relación con la tesorería. Consulta la [matriz de evaluación](kyc-kyb-evaluation-matrix.md) para ver la evidencia del reto y los límites de la entrega.

The [status example](../examples/sep12_status.py) reads the [SEP-12] status of an existing
customer at a Stellar anchor. Use the donor role to check a KYC profile, or the organisation
role to check a KYB profile if the anchor offers one. Each role uses its own anchor-defined
verification type. An anchor can return different results for the same customer ID depending
on the requested type.

## Run the offline demonstration

From the repository root, run:

```bash
python -m examples.sep12_demo
python -m examples.sep12_demo --unavailable
python -m unittest discover -s tests -p 'test_sep12_*.py'
```

The first command prints five fictional results per role, including an unrecognized provider status. Only `ACCEPTED` gives `verified: true`; `PROCESSING`, `NEEDS_INFO`, `REJECTED` and `UNKNOWN` give `verified: false`. The second command simulates
an outage. It returns exit status 1 and prints an error instead of a verification result.
These commands run without a network connection, provider account or real identity data.

## Authenticate with SEP-10, then check SEP-12

The live helper discovers `WEB_AUTH_ENDPOINT` and `SIGNING_KEY` from the anchor's SEP-1
`stellar.toml`, requests a SEP-10 challenge, verifies the anchor signature and domain claims,
signs the challenge with the local test account, and exchanges it for a short-lived JWT.
That JWT is then used as the Bearer token by the SEP-12 status helper.

Install the optional Stellar SDK dependency:

```bash
python -m pip install -r requirements-kyc.txt
```

For a controlled testnet demo, load a dedicated testnet seed without putting it in command
history or source control. This CLI helper signs locally; it is not a production wallet or key
custody design:

```bash
read -rsp "Testnet Stellar secret: " SEP10_SECRET_KEY; echo
export SEP10_SECRET_KEY
export SEP12_TOKEN="$(python -m examples.sep10_auth anchor.example.org --network testnet)"
unset SEP10_SECRET_KEY
```

Replace `anchor.example.org` with the trusted anchor home domain. The helper prints only the
JWT to stdout so the shell can capture it; errors are written to stderr. Do not paste the token
into tickets, logs or screenshots. For a production non-custodial web app, the wallet (for
example Freighter) must sign the challenge client-side; never collect a user's secret seed in
the Truway backend.

Use Python 3.10 or newer. The clients discover `KYC_SERVER` from the trusted home
domain's SEP-1 `stellar.toml`, falling back to `TRANSFER_SERVER`; alternatively,
pass the provider's documented HTTPS SEP-12 base URL with `--server`. Check the
provider's documentation for its donor and business verification types. Set `SEP12_DONOR_TYPE` and
`SEP12_ORGANIZATION_TYPE` to those values. The short-lived SEP-10 token is supplied through
`SEP12_TOKEN`; use a test account and a test customer ID issued by that provider.

```bash
python -m examples.sep12_status donor --home-domain anchor.example.org --customer-id donor-demo-id
python -m examples.sep12_status organization --home-domain anchor.example.org --customer-id org-demo-id
# Or pass --server https://anchor.example.org/kyc instead of --home-domain
```

Replace the placeholder URL and IDs before running the commands against a provider. An accepted
organisation produces `{"role": "organization", "status": "ACCEPTED", "verified": true}`.
If the provider identifies the customer from the SEP-10 token, use `--by-token` instead of
`--customer-id`. A missing configuration or a provider error returns exit status 1.
The SEP-10 helper does not submit the challenge to Stellar; the transaction is an authentication
challenge, not a payment. The SEP-12 status helper does not echo provider details or write to Stellar. The result reflects the anchor's verification at the time
of the request.

## Submit or update a customer through SEP-12

For a new donor or organisation profile, prepare a local JSON file containing only the
anchor-required SEP-9 customer fields. Do not commit it, paste it into a terminal command,
or include it in a recording. Keep the directory private using your operating system's file-permission controls. The submit helper sends an authenticated `PUT /customer`
request, accepts the SEP-12 `200` or `202` response, and prints only the provider customer ID:

```bash
mkdir -p private-kyc
# Create private-kyc/donor.json using the exact fields required by your anchor.
CUSTOMER_ID="$(python -m examples.sep12_submit donor \
  --home-domain anchor.example.org --data-file private-kyc/donor.json)"
```

Use `organization` and the anchor's KYB field schema for a foundation. Set
`SEP12_DONOR_TYPE` and `SEP12_ORGANIZATION_TYPE` to the provider's documented values.
The customer ID stays off-chain and is passed to `sep12_status.py` for status polling.
The text-field helper sends JSON. For binary SEP-9 fields, the `sep12_files` helper validates the file signature, uploads it as multipart/form-data, then links the returned `file_id` in the customer record. Both flows use the same SEP-10 Bearer token and provider discovery rules.

## Attest a reviewed case to the registry

After obtaining `SEP12_TOKEN`, configure the provider's role-specific type and run the
attestation helper. The SEP-10 JWT must contain a valid HTTPS `iss`, numeric `iat` and unexpired
numeric `exp`, and its `sub` claim must exactly match `--subject`; otherwise the command stops before querying SEP-12 or submitting a registry
transaction. The helper parses the claim but does not verify the JWT signature itself: the
anchor validates that signature when it receives the Bearer token through SEP-12. This prevents
an operator from accidentally attaching a valid session for one wallet to a different on-chain
subject. The helper also requires explicit confirmation of the off-chain customer/address
binding and the human review. It never writes the provider customer ID or identity documents to
Stellar. Without `--submit`, it previews the result; with `--submit`, it sends the approved
status to the registry using the configured Stellar CLI signer:

```bash
python -m examples.kyc_attest organization \
  --home-domain anchor.example.org --customer-id "$ORG_CUSTOMER_ID" \
  --registry "$KYC_REGISTRY_ID" --subject "$ORG_STELLAR_ADDRESS" \
  --verifier "$VERIFIER_ADDRESS" --source-account kyc-verifier \
  --expires-at-ledger "$EXPIRY_LEDGER" --network testnet \
  --confirm-binding --confirm-review --submit
```

Use `donor` for KYC or `organization` for KYB. `ACCEPTED` maps to `Approved`, `REJECTED` maps to `Rejected`, and `PROCESSING` or `NEEDS_INFO` maps
to `Unverified` so an earlier approval cannot remain active while the provider requires more work.
A non-empty provider status unknown to this client is surfaced as `UNKNOWN` and maps to
`Unverified`, so a newly introduced provider status cannot leave a stale approval active.
Empty or malformed statuses still stop the workflow. A provider outage stops the
attestation without creating a new approval; any existing approval remains valid
until its expiry or an explicit `kyc_revoke` action. The helper does not
replace the reviewer's responsibility to confirm the identity-to-address binding, assess the
case and select an appropriate future expiry ledger when the provider returns `ACCEPTED`. Non-approved states always write expiry `0` and do not require an expiry input. After submission, the helper performs a read-only `has_record` query for the same subject and kind and checks the exact status and expiry written to the registry. This distinguishes `Rejected`, `Revoked` and `Unverified`, which a boolean `is_verified` query cannot distinguish. For an `Approved` result, it also checks `is_verified` so an already-expired or archived record is never reported as an active approval. Retain the transaction hash and reconcile the transaction
and `verification_updated` event before marking the case complete.

Every Stellar CLI operation in the attestation and revocation helpers is bounded by a 30-second timeout. If the broadcast itself times out, its ledger outcome is unknown: do not repeat the command until you have checked the transaction history and performed the exact `has_record` read-back. A timeout after a possible broadcast is not evidence of failure and a blind retry can create confusing duplicate events.

The shared [Soroban registry interface](../packages/common/src/kyc.rs) checks an on-chain
approval for a Stellar address and subject kind. The SEP-12 example reads a provider's status
by customer ID. Connecting the two requires an authorised verifier to link the customer to
the correct Stellar address and attest the result through the registry.

See the [testnet walkthrough](kyc-testnet.md) for the contract side of that demonstration.
Use `make test-kyc` to run both the Rust registry and Python example tests.

[SEP-12]: https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0012.md

## Request deletion of a SEP-12 customer record

SEP-12 also defines an authenticated `DELETE /customer/{account}` operation.
Use it only when the provider supports deletion and the request is authorised
under the organisation's retention and legal-hold policy. The helper requires
an explicit destructive-action confirmation and accepts only G... or C...
Stellar account identifiers. For shared G... accounts, it sends optional memo
parameters in the form-encoded DELETE request body as required by SEP-12.
It requires HTTPS and never prints the provider response body.

```bash
python -m examples.sep12_delete \
  --home-domain anchor.example.org \
  --account "$DONOR_STELLAR_ADDRESS" --confirm-delete
```

Use the same SEP-10 JWT issued for the account being deleted. For a shared G... account, supply the matching `--memo` and, when needed for
legacy anchors, `--memo-type`. Do not use a muxed M... address in this path; the
SEP-12 DELETE endpoint identifies the account with its G... or C... address.
If the authenticated SEP-10 subject is a muxed M... account, pass its underlying
G... account in `--account` and the exact 64-bit subaccount ID as `--memo`
with `--memo-type id`. The anchor must confirm that this memo matches the JWT
subject; never guess or substitute a memo. A successful HTTP response confirms that the anchor accepted
the deletion request; it is not independent proof that every backup, case
system or legally retained record has been erased. Retain the provider's
deletion evidence in the protected case system, not on-chain.
Do not assume deleting the customer automatically deletes separately stored
identity files. Reconcile uploaded file IDs and expiry metadata with the
provider's documented file-retention/deletion process; this client does not
claim to erase provider backups or independent file objects.

Before erasing the provider record, revoke any active on-chain approval for the
same subject and kind. This prevents a stale registry approval from remaining
usable after the off-chain case is closed.

The Stellar ledger is immutable: revocation disables the active approval but
does not erase the public subject address, prior status events or transaction
history. Treat the address/status association as potentially personal data;
obtain the required legal and privacy approval before anchoring it publicly.
Do not put names, document numbers, provider IDs or document hashes on-chain.


```bash
python -m examples.kyc_revoke organization \
  --registry "$KYC_REGISTRY_ID" --subject "$ORG_STELLAR_ADDRESS" \
  --verifier "$VERIFIER_ADDRESS" --source-account kyc-verifier \
  --network testnet --confirm-binding --confirm-revocation
```

Use `donor` for KYC. The helper checks that the selected Stellar CLI signer
matches the verifier address, checks that the verifier is authorised, writes
`Revoked` for only the selected subject kind, and confirms that
`is_verified` returns false. Reconcile the provider deletion, registry event,
case-system copies and retention obligations as separate steps.

## Operational controls

The implementation walkthrough is intentionally small. For real operations,
use the [verifier operations runbook](kyc-kyb-operations.md) for intake,
reviewer separation, donor KYC and organisation KYB decisions, expiry,
revocation, delegate/key management, privacy and reconciliation.
The [privacy and trust control profile](kyc-kyb-trust-controls.md) explains
what donors and foundations can independently verify and how to publish a
privacy-reviewed verification receipt.

Before production use, review the [registry threat model](kyc-kyb-threat-model.md).
It documents the trust boundaries between the anchor, case-management system,
verifier signers and Soroban registry, plus abuse cases and deployment gates.
Neither guide is an independent security audit or a statement of legal
compliance.

## Upload binary identity evidence through SEP-12

When the anchor requests a binary SEP-9 field (for example `photo_id_front`),
use the file helper. It sends the file as a single `multipart/form-data`
`POST /customer/files`, receives the provider's `file_id`, and then links
that ID in the corresponding `PUT /customer` field
(`photo_id_front_file_id`). The helper accepts JPEG, PNG and PDF files up
to 10 MiB, checks the file signature and the provider-returned `content_type`
and `size`, requires HTTPS, disables redirects, and does not print file bytes
or provider response bodies.

```bash
DONOR_CUSTOMER_ID="$(python -m examples.sep12_files donor \
  --home-domain anchor.example.org \
  --file-field photo_id_front --file private-kyc/id-front.jpg \
  --data-file private-kyc/donor-fields.json)"
```

Use the exact binary field name returned by the anchor's authenticated
`GET /customer` response; the example field above is illustrative. The
file upload is performed before the customer PUT, as required by SEP-12's
file-reference flow. If the second request fails, the uploaded file may remain
unreferenced until the provider's expiry policy removes it; reconcile before
re-uploading. Never use real identity documents in repository fixtures or
public demos.

This helper deliberately does not claim to implement every provider's optional
nested-file conventions or callback handling. Those capabilities must be added
against the anchor's published schema and retention policy.

To reconcile a successful upload without downloading the identity document,
use the optional SEP-12 `GET /customer/files` endpoint. It prints only file
metadata and deliberately omits the provider's customer ID:

```bash
python -m examples.sep12_files_list \
  --home-domain anchor.example.org --customer-id "$DONOR_CUSTOMER_ID"
```

The anchor must implement the optional file-list endpoint. Use the returned
`file_id`, content type, size and optional expiry as evidence that the file
was associated with the expected provider customer; do not treat metadata as
proof that a reviewer accepted the document.

## Discover provider-required fields and handle NEEDS_INFO

Before collecting or updating customer data, query the anchor's current
requirements. The helper exposes the status and missing-field schema
(`type`, `description`, `optional`, and `choices`) while deliberately
omitting customer-provided values and free-text case messages.

```bash
python -m examples.sep12_requirements donor \
  --home-domain anchor.example.org --customer-id "$DONOR_CUSTOMER_ID"
```

Use `--by-token` when the provider identifies the customer from the SEP-10
JWT. For `NEEDS_INFO`, collect only the fields returned by the anchor and
submit them through `sep12_submit.py` or `sep12_files.py`; repeat the GET
after each update until the anchor reports a terminal state. The schema is
provider-defined and must not be guessed or hard-coded. Binary fields should
use the file-upload helper above.


## External case-data protection

Before using real identity evidence, complete the
[off-chain KYC/KYB data-protection standard](kyc-kyb-data-protection-standard.md).
The blockchain contract deliberately stores only the public verification
assertion; encryption, role-based access, retention, backup and deletion
controls for provider and case-management records must be implemented and
evidenced by the external systems that hold those records.
