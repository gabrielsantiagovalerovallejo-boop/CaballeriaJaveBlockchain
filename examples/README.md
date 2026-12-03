# Examples

[`sep12_status.py`](sep12_status.py) reads a donor or organisation's verification status from an
anchor using SEP-12. See the [KYC/KYB guide](../docs/kyc-kyb.md) for a test with fictional data.

Read-only examples that show how anyone can check the record without an account. Planned, using
the client in [`../bindings`](../bindings):

- read a budget line and what was spent against it, per funding source;
- list the `expense_recorded` and `payment_executed` events of a project;
- check a supporting document against its `receipt_hash`.

Until then, [`docs/verification-spec.md`](../docs/verification-spec.md) shows each step with the
Stellar CLI and RPC.
