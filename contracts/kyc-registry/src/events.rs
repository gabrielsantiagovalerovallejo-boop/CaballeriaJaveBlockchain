use soroban_sdk::{contractevent, Address};
use truway_common::kyc::SubjectKind;

use crate::VerificationStatus;

/// Topics: `("verification_updated", subject, kind)`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerificationUpdated {
    #[topic]
    pub subject: Address,
    #[topic]
    pub kind: SubjectKind,
    pub status: VerificationStatus,
    pub expires_at_ledger: u32,
}
