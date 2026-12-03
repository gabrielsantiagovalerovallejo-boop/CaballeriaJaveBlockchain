#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env};
use truway_common::kyc::{KycRegistryInterface, SubjectKind};
use truway_common::ttl;

mod events;

pub use events::VerificationUpdated;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidExpiry = 3,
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
}

#[contract]
pub struct KycRegistryContract;

#[contractimpl]
impl KycRegistryContract {
    /// Initializes the registry with the single address allowed to set verification statuses.
    pub fn initialize(env: Env, verifier: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Verifier) {
            return Err(Error::AlreadyInitialized);
        }
        verifier.require_auth();
        env.storage().instance().set(&DataKey::Verifier, &verifier);
        ttl::extend_instance(&env);
        Ok(())
    }

    /// Sets KYC or KYB status and expiration ledger for a subject address.
    /// Only the configured verifier can call this.
    pub fn set_status(
        env: Env,
        caller: Address,
        subject: Address,
        kind: SubjectKind,
        status: VerificationStatus,
        expires_at_ledger: u32,
    ) -> Result<(), Error> {
        let verifier: Address = env
            .storage()
            .instance()
            .get(&DataKey::Verifier)
            .ok_or(Error::NotInitialized)?;

        if caller != verifier {
            panic!("only verifier can set verification status");
        }
        caller.require_auth();

        if status == VerificationStatus::Approved && expires_at_ledger <= env.ledger().sequence() {
            return Err(Error::InvalidExpiry);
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
        ttl::extend_instance(&env);

        VerificationUpdated {
            subject,
            kind,
            status,
            expires_at_ledger: effective_expiry,
        }
        .publish(&env);

        Ok(())
    }

    /// Returns the stored verification record for a subject and kind (defaults to Unverified).
    pub fn get_verification(env: Env, subject: Address, kind: SubjectKind) -> VerificationRecord {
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

#[contractimpl]
impl KycRegistryInterface for KycRegistryContract {
    fn is_verified(env: Env, subject: Address, kind: SubjectKind) -> bool {
        let record = Self::get_verification(env.clone(), subject, kind);

        record.status == VerificationStatus::Approved
            && env.ledger().sequence() < record.expires_at_ledger
    }
}

#[cfg(test)]
mod test;
