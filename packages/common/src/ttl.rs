//! Storage TTL policy shared by all contracts.
//!
//! Every write extends the entry it touches, and the contract instance, so
//! that records stay live without a separate maintenance job. An entry is
//! extended once its remaining TTL drops below [`BUMP_THRESHOLD`], up to
//! [`BUMP_TO`]. See `docs/storage-and-ttl.md`.

use soroban_sdk::{Env, IntoVal, Val};

/// Ledgers closed in one day, at roughly five seconds per ledger.
pub const DAY_IN_LEDGERS: u32 = 17_280;

/// Remaining TTL below which an entry is extended (30 days).
pub const BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;

/// TTL an entry is extended to (120 days).
pub const BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;

/// Extends the TTL of the contract instance and its code.
pub fn extend_instance(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

/// Extends the TTL of an existing persistent entry.
pub fn extend_persistent<K>(env: &Env, key: &K)
where
    K: IntoVal<Env, Val>,
{
    env.storage()
        .persistent()
        .extend_ttl(key, BUMP_THRESHOLD, BUMP_TO);
}

/// Extends the TTL of a persistent entry only if it exists, returning `true`
/// when present and `false` when absent (without creating a new entry).
pub fn extend_persistent_if_exists<K>(env: &Env, key: &K) -> bool
where
    K: IntoVal<Env, Val>,
{
    if env.storage().persistent().has(key) {
        extend_persistent(env, key);
        true
    } else {
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};
    use soroban_sdk::testutils::Ledger as _;
    use soroban_sdk::{contract, contractimpl, symbol_short};

    #[contract]
    struct TtlProbe;

    #[contractimpl]
    impl TtlProbe {}

    #[test]
    fn ttl_constants_preserve_policy_ordering() {
        assert_eq!(DAY_IN_LEDGERS, 17_280);
        assert_eq!(BUMP_THRESHOLD, 30 * DAY_IN_LEDGERS);
        assert_eq!(BUMP_TO, 120 * DAY_IN_LEDGERS);
        const { assert!(BUMP_THRESHOLD < BUMP_TO) };
    }

    #[test]
    fn extend_helpers_refresh_existing_entries_without_creating_missing_keys() {
        let env = Env::default();
        let contract_id = env.register(TtlProbe, ());
        let existing_key = symbol_short!("alive");
        let missing_key = symbol_short!("ghost");

        env.as_contract(&contract_id, || {
            env.storage().persistent().set(&existing_key, &42u32);
            extend_persistent(&env, &existing_key);
            extend_instance(&env);
        });

        env.ledger()
            .set_sequence_number(BUMP_TO - BUMP_THRESHOLD + 1);

        env.as_contract(&contract_id, || {
            assert!(extend_persistent_if_exists(&env, &existing_key));
            assert!(!extend_persistent_if_exists(&env, &missing_key));
            extend_instance(&env);

            assert!(!env.storage().persistent().has(&missing_key));
            assert!(env.storage().persistent().get_ttl(&existing_key) >= BUMP_THRESHOLD);
            assert!(env.storage().instance().get_ttl() >= BUMP_THRESHOLD);
        });
    }
}
