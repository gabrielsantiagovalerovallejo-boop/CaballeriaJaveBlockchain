#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contractmeta, contracttype, Address, Env,
};

contractmeta!(key = "event_schema", val = "kyc-registry/1");
use truway_common::kyc::{KycRegistryInterface, SubjectKind};
use truway_common::ttl;

mod events;

pub use events::{
    PrimaryVerifierTransferAccepted, PrimaryVerifierTransferCancelled,
    PrimaryVerifierTransferProposed, VerificationUpdated, VerifierGranted, VerifierRevoked,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 2,
    InvalidExpiry = 3,
    UnauthorizedVerifier = 4,
    CannotRevokePrimaryVerifier = 5,
    InvalidPendingVerifier = 6,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum VerificationStatus {
    Unverified,
    Approved,
    Rejected,
    Revoked,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerificationRecord {
    pub status: VerificationStatus,
    /// Ledger sequence number until which the verification is valid (0 if none).
    pub expires_at_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Verifier,
    Record(Address, SubjectKind),
    DelegatedVerifier(Address),
    PendingVerifier,
}

#[contract]
pub struct KycRegistryContract;

#[contractimpl]
impl KycRegistryContract {
    /// Configures the primary verifier in the deployment transaction.
    pub fn __constructor(env: Env, verifier: Address) {
        verifier.require_auth();
        env.storage().instance().set(&DataKey::Verifier, &verifier);
        ttl::extend_instance(&env);
    }

    /// Starts a two-step transfer of primary verifier authority.
    /// The proposed verifier must explicitly accept before authority changes.
    pub fn propose_primary_verifier(
        env: Env,
        caller: Address,
        proposed: Address,
    ) -> Result<(), Error> {
        let primary = primary_verifier(&env)?;
        if caller != primary {
            return Err(Error::UnauthorizedVerifier);
        }
        caller.require_auth();
        if proposed == primary {
            return Err(Error::InvalidPendingVerifier);
        }
        if let Some(pending) = env
            .storage()
            .instance()
            .get::<_, Address>(&DataKey::PendingVerifier)
        {
            // Repeating the same proposal is idempotent. Replacing it closes
            // the previous handoff explicitly in the public event history.
            if pending == proposed {
                ttl::extend_instance(&env);
                return Ok(());
            }
            PrimaryVerifierTransferCancelled {
                cancelled_verifier: pending,
            }
            .publish(&env);
        }
        env.storage()
            .instance()
            .set(&DataKey::PendingVerifier, &proposed);
        ttl::extend_instance(&env);
        PrimaryVerifierTransferProposed {
            current_verifier: primary,
            proposed_verifier: proposed,
        }
        .publish(&env);
        Ok(())
    }

    /// Cancels a pending primary verifier transfer. Only the current primary can cancel.
    /// Repeated cancellation is a no-op and emits no duplicate event.
    pub fn cancel_primary_verifier_transfer(env: Env, caller: Address) -> Result<(), Error> {
        let primary = primary_verifier(&env)?;
        if caller != primary {
            return Err(Error::UnauthorizedVerifier);
        }
        caller.require_auth();
        if let Some(pending) = env
            .storage()
            .instance()
            .get::<_, Address>(&DataKey::PendingVerifier)
        {
            env.storage().instance().remove(&DataKey::PendingVerifier);
            PrimaryVerifierTransferCancelled {
                cancelled_verifier: pending,
            }
            .publish(&env);
        }
        ttl::extend_instance(&env);
        Ok(())
    }

    /// Accepts a pending primary verifier transfer. Only the proposed address can accept.
    pub fn accept_primary_verifier(env: Env, proposed: Address) -> Result<(), Error> {
        let pending: Address = env
            .storage()
            .instance()
            .get(&DataKey::PendingVerifier)
            .ok_or(Error::InvalidPendingVerifier)?;
        if proposed != pending {
            return Err(Error::InvalidPendingVerifier);
        }
        proposed.require_auth();
        env.storage().instance().set(&DataKey::Verifier, &proposed);
        env.storage().instance().remove(&DataKey::PendingVerifier);
        ttl::extend_instance(&env);
        PrimaryVerifierTransferAccepted {
            new_verifier: proposed,
        }
        .publish(&env);
        Ok(())
    }

    /// Authorizes another address to update verification records.
    pub fn grant_verifier(env: Env, delegate: Address) -> Result<(), Error> {
        let primary = primary_verifier(&env)?;
        primary.require_auth();
        if delegate == primary {
            return Ok(());
        }
        let key = DataKey::DelegatedVerifier(delegate.clone());
        let already_granted = env.storage().persistent().has(&key);
        env.storage().persistent().set(&key, &true);
        ttl::extend_persistent(&env, &key);
        if !already_granted {
            VerifierGranted { delegate }.publish(&env);
        }
        ttl::extend_instance(&env);
        Ok(())
    }

    /// Removes a delegate's permission to make future updates.
    pub fn revoke_verifier(env: Env, delegate: Address) -> Result<(), Error> {
        let primary = primary_verifier(&env)?;
        primary.require_auth();
        if delegate == primary {
            return Err(Error::CannotRevokePrimaryVerifier);
        }
        let key = DataKey::DelegatedVerifier(delegate.clone());
        let was_granted = env.storage().persistent().has(&key);
        env.storage().persistent().remove(&key);
        if was_granted {
            VerifierRevoked { delegate }.publish(&env);
        }
        ttl::extend_instance(&env);
        Ok(())
    }

    /// Returns whether an address is the primary verifier or an active delegate.
    pub fn is_verifier(env: Env, address: Address) -> bool {
        primary_verifier(&env).is_ok_and(|primary| {
            ttl::extend_instance(&env);
            if primary == address {
                return true;
            }
            let key = DataKey::DelegatedVerifier(address);
            if env.storage().persistent().has(&key) {
                ttl::extend_persistent(&env, &key);
                true
            } else {
                false
            }
        })
    }

    /// Sets KYC or KYB status and expiration ledger for a subject address.
    /// Only the primary verifier and its delegates can call this.
    pub fn set_status(
        env: Env,
        caller: Address,
        subject: Address,
        kind: SubjectKind,
        status: VerificationStatus,
        expires_at_ledger: u32,
    ) -> Result<(), Error> {
        let primary = primary_verifier(&env)?;
        let delegate_key = DataKey::DelegatedVerifier(caller.clone());
        let is_delegate = caller != primary;
        if is_delegate && !env.storage().persistent().has(&delegate_key) {
            return Err(Error::UnauthorizedVerifier);
        }
        caller.require_auth();

        if status == VerificationStatus::Approved {
            let current_ledger = env.ledger().sequence();
            // Persistent records are extended to BUMP_TO ledgers. Refuse an
            // approval that could be archived before its advertised expiry.
            let maximum_expiry = current_ledger.saturating_add(ttl::BUMP_TO);
            if expires_at_ledger <= current_ledger || expires_at_ledger >= maximum_expiry {
                return Err(Error::InvalidExpiry);
            }
        }

        let effective_expiry = if status == VerificationStatus::Approved {
            expires_at_ledger
        } else {
            0
        };

        let record = VerificationRecord {
            status,
            expires_at_ledger: effective_expiry,
        };

        let key = DataKey::Record(subject.clone(), kind);
        env.storage().persistent().set(&key, &record);
        ttl::extend_persistent(&env, &key);
        if is_delegate {
            ttl::extend_persistent(&env, &delegate_key);
        }
        ttl::extend_instance(&env);

        VerificationUpdated {
            subject,
            kind,
            verifier: caller,
            status,
            expires_at_ledger: effective_expiry,
        }
        .publish(&env);

        Ok(())
    }

    /// Checks the exact stored status and expiry for audit/read-back workflows.
    pub fn has_record(
        env: Env,
        subject: Address,
        kind: SubjectKind,
        status: VerificationStatus,
        expires_at_ledger: u32,
    ) -> bool {
        let key = DataKey::Record(subject.clone(), kind);
        if !env.storage().persistent().has(&key) {
            ttl::extend_instance(&env);
            return false;
        }
        let record = Self::get_verification(env, subject, kind);
        record.status == status && record.expires_at_ledger == expires_at_ledger
    }

    /// Returns the stored verification record for a subject and kind (defaults to Unverified).
    pub fn get_verification(env: Env, subject: Address, kind: SubjectKind) -> VerificationRecord {
        ttl::extend_instance(&env);
        let key = DataKey::Record(subject, kind);
        match env.storage().persistent().get(&key) {
            Some(record) => {
                ttl::extend_persistent(&env, &key);
                record
            }
            None => VerificationRecord {
                status: VerificationStatus::Unverified,
                expires_at_ledger: 0,
            },
        }
    }
}

fn primary_verifier(env: &Env) -> Result<Address, Error> {
    env.storage()
        .instance()
        .get(&DataKey::Verifier)
        .ok_or(Error::NotInitialized)
}

#[contractimpl]
impl KycRegistryInterface for KycRegistryContract {
    fn is_verified(env: Env, subject: Address, kind: SubjectKind) -> bool {
        let record = Self::get_verification(env.clone(), subject, kind);

        record.status == VerificationStatus::Approved
            && env.ledger().sequence() < record.expires_at_ledger
    }

    fn is_pair_verified(env: Env, donor: Address, foundation: Address) -> bool {
        // A donor and the receiving foundation are distinct legal counterparties.
        // Two approvals attached to one address do not establish bilateral trust.
        if donor == foundation {
            return false;
        }
        // Both records are read in one contract invocation, so the pair result
        // is evaluated against one ledger snapshot rather than two CLI calls.
        let donor_record = Self::get_verification(env.clone(), donor, SubjectKind::Kyc);
        let foundation_record = Self::get_verification(env.clone(), foundation, SubjectKind::Kyb);
        let current_ledger = env.ledger().sequence();

        donor_record.status == VerificationStatus::Approved
            && current_ledger < donor_record.expires_at_ledger
            && foundation_record.status == VerificationStatus::Approved
            && current_ledger < foundation_record.expires_at_ledger
    }
}

#[cfg(test)]
mod test;
