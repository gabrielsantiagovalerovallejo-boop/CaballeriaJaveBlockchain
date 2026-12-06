//! Interfaz del registro KYC / KYB, compartida por el registro y quienes lo consultan.
//! Los datos de identidad se recolectan fuera de la cadena (SEP-12); solo el resultado queda en la cadena.

use soroban_sdk::{contractclient, contracttype, Address, Env};

/// Qué se verificó sobre una dirección.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum SubjectKind {
    /// Un donante (conoce a tu cliente / know your customer).
    Kyc,
    /// Una organización que recibe fondos (conoce a tu empresa u organización / know your business).
    Kyb,
}

#[contractclient(name = "KycRegistryClient")]
pub trait KycRegistryInterface {
    /// Verdadero si `subject` cuenta con una aprobación vigente (no vencida) de este tipo.
    fn is_verified(env: Env, subject: Address, kind: SubjectKind) -> bool;

    /// True only when the donor KYC and foundation KYB records are both active at the same ledger snapshot.
    fn is_pair_verified(env: Env, donor: Address, foundation: Address) -> bool;
}
