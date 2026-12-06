use soroban_sdk::{contractevent, Address};
use truway_common::kyc::SubjectKind;

use crate::VerificationStatus;

/// Topics: `("verification_updated", subject, kind, verifier)`. The verifier is the signer that attested the decision.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerificationUpdated {
    #[topic]
    pub subject: Address,
    #[topic]
    pub kind: SubjectKind,
    #[topic]
    pub verifier: Address,
    pub status: VerificationStatus,
    pub expires_at_ledger: u32,
}
/// Topics: `("verifier_granted", delegate)`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerifierGranted {
    #[topic]
    pub delegate: Address,
}

/// Topics: `("verifier_revoked", delegate)`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerifierRevoked {
    #[topic]
    pub delegate: Address,
}


/// Topics: `("primary_transfer_proposed", proposed_verifier)`.
#[contractevent(topics = ["primary_transfer_proposed"])]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PrimaryVerifierTransferProposed {
    pub current_verifier: Address,
    #[topic]
    pub proposed_verifier: Address,
}

/// Topics: `("primary_transfer_accepted", new_verifier)`.
#[contractevent(topics = ["primary_transfer_accepted"]) ]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PrimaryVerifierTransferAccepted {
    #[topic]
    pub new_verifier: Address,
}


/// Topics: `("primary_transfer_cancelled", cancelled_verifier)`.
#[contractevent(topics = ["primary_transfer_cancelled"]) ]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PrimaryVerifierTransferCancelled {
    #[topic]
    pub cancelled_verifier: Address,
}
