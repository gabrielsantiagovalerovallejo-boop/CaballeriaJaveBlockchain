// Amounts are written as <xlm>_<stroops>, e.g. 1_000_0000000 is 1,000 XLM,
// which clippy reads as inconsistent digit grouping.
#![allow(clippy::inconsistent_digit_grouping)]

use crate::{BadgeStatus, SbtBadge, SbtBadgeClient};
use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _};
use soroban_sdk::{symbol_short, vec, xdr, Address, Env, IntoVal, Symbol, Val, Vec};

/// Topics of the last event emitted by the last invocation.
fn last_topics(env: &Env) -> xdr::VecM<xdr::ScVal> {
    let events = env.events().all();
    let xdr::ContractEventBody::V0(body) = &events.events().last().expect("no event").body;
    body.topics.clone()
}

/// Expected topics, in their XDR form.
fn topics(t: Vec<Val>) -> xdr::VecM<xdr::ScVal> {
    t.into()
}

fn setup() -> (Env, SbtBadgeClient<'static>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(SbtBadge, ());
    let client = SbtBadgeClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);
    (env, client, admin)
}

// ── mint_badge ────────────────────────────────────────────────────────────

#[test]
fn test_mint_returns_sequential_ids() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    assert_eq!(
        client.mint_badge(&org, &Symbol::new(&env, "kyb_verified")),
        1
    );
    assert_eq!(
        client.mint_badge(&org, &Symbol::new(&env, "transparency_bronze")),
        2
    );
    assert_eq!(
        client.mint_badge(&org, &Symbol::new(&env, "transparency_silver")),
        3
    );
}

#[test]
fn test_mint_requires_admin_auth() {
    let (env, client, admin) = setup();
    let org = Address::generate(&env);
    client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));

    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, admin);
}

#[test]
fn test_mint_emits_event() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let bt = Symbol::new(&env, "kyb_verified");
    client.mint_badge(&org, &bt);

    let expected_topic = Symbol::new(&env, "badge_minted");
    assert_eq!(
        last_topics(&env),
        topics(vec![&env, expected_topic.into_val(&env), bt.into_val(&env)])
    );
}

// ── get_badge ─────────────────────────────────────────────────────────────

#[test]
fn test_get_badge_correct_data() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    env.ledger().set_timestamp(1_700_000_000);

    let bt = Symbol::new(&env, "transparency_bronze");
    let id = client.mint_badge(&org, &bt);
    let badge = client.get_badge(&id).unwrap();

    assert_eq!(badge.token_id, id);
    assert_eq!(badge.organization, org);
    assert_eq!(badge.badge_type, bt);
    assert_eq!(badge.status, BadgeStatus::Active);
    assert_eq!(badge.issued_at, 1_700_000_000);
    assert_eq!(badge.revoked_at, 0);
}

#[test]
fn test_get_badge_nonexistent_returns_none() {
    let (_env, client, _admin) = setup();
    assert!(client.get_badge(&999).is_none());
}

// ── get_badges / get_active_badges ────────────────────────────────────────

#[test]
fn test_get_badges_returns_all() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    client.mint_badge(&org, &Symbol::new(&env, "transparency_bronze"));
    assert_eq!(client.get_badges(&org).len(), 2);
}

#[test]
fn test_get_badges_empty_for_unknown_org() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    assert_eq!(client.get_badges(&org).len(), 0);
}

#[test]
fn get_badges_page_returns_only_the_requested_slice() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let first = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    let second = client.mint_badge(&org, &Symbol::new(&env, "transparency_bronze"));
    let third = client.mint_badge(&org, &Symbol::new(&env, "transparency_silver"));

    let page = client.get_badges_page(&org, &1, &1);
    assert_eq!(page.len(), 1);
    assert_eq!(page.get(0).unwrap().token_id, second);

    let tail = client.get_badges_page(&org, &2, &10);
    assert_eq!(tail.len(), 1);
    assert_eq!(tail.get(0).unwrap().token_id, third);

    let all = client.get_badges_page(&org, &0, &3);
    assert_eq!(all.len(), 3);
    assert_eq!(all.get(0).unwrap().token_id, first);
}

#[test]
fn get_badges_page_returns_empty_when_offset_is_past_history() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));

    assert!(client.get_badges_page(&org, &1, &10).is_empty());
    assert!(client.get_badges_page(&org, &u32::MAX, &10).is_empty());
}

#[test]
#[should_panic(expected = "invalid_page_limit")]
fn get_badges_page_rejects_zero_limit() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    client.get_badges_page(&org, &0, &0);
}

#[test]
#[should_panic(expected = "invalid_page_limit")]
fn get_badges_page_rejects_oversized_limit() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    client.get_badges_page(&org, &0, &101);
}

#[test]
fn test_get_active_badges_excludes_revoked() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id1 = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    client.mint_badge(&org, &Symbol::new(&env, "transparency_bronze"));
    client.revoke_badge(&id1);

    let active = client.get_active_badges(&org);
    assert_eq!(active.len(), 1);
    assert_eq!(active.get(0).unwrap().status, BadgeStatus::Active);
}

// ── revoke_badge ──────────────────────────────────────────────────────────

#[test]
fn test_revoke_sets_status_and_timestamp() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    env.ledger().set_timestamp(1_700_000_000);
    let id = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));

    env.ledger().set_timestamp(1_800_000_000);
    client.revoke_badge(&id);

    let badge = client.get_badge(&id).unwrap();
    assert_eq!(badge.status, BadgeStatus::Revoked);
    assert_eq!(badge.revoked_at, 1_800_000_000);
    assert_eq!(badge.issued_at, 1_700_000_000); // original field unchanged
}

#[test]
fn test_revoke_emits_event() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    // events().all() returns only events from the last invocation;
    // verify right after revoke that the event was emitted.
    client.revoke_badge(&id);
    assert!(!env.events().all().events().is_empty());
}

#[test]
#[should_panic(expected = "already_revoked")]
fn test_revoke_already_revoked_panics() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    client.revoke_badge(&id);
    client.revoke_badge(&id);
}

#[test]
#[should_panic(expected = "token_not_found")]
fn test_revoke_nonexistent_panics() {
    let (_env, client, _admin) = setup();
    client.revoke_badge(&999);
}

// ── badge type validation ─────────────────────────────────────────────────

#[test]
fn test_all_valid_badge_types_accepted() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    for bt in &[
        "kyb_verified",
        "transparency_bronze",
        "transparency_silver",
        "transparency_gold",
    ] {
        client.mint_badge(&org, &Symbol::new(&env, bt));
    }
    assert_eq!(client.get_badges(&org).len(), 4);
}

#[test]
#[should_panic(expected = "invalid_badge_type")]
fn test_invalid_badge_type_panics() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    client.mint_badge(&org, &symbol_short!("unknown"));
}

// ── multi-org isolation ───────────────────────────────────────────────────

#[test]
fn test_badges_are_per_organization() {
    let (env, client, _admin) = setup();
    let org_a = Address::generate(&env);
    let org_b = Address::generate(&env);
    client.mint_badge(&org_a, &Symbol::new(&env, "kyb_verified"));
    client.mint_badge(&org_a, &Symbol::new(&env, "transparency_bronze"));
    client.mint_badge(&org_b, &Symbol::new(&env, "kyb_verified"));

    assert_eq!(client.get_badges(&org_a).len(), 2);
    assert_eq!(client.get_badges(&org_b).len(), 1);
}

// ── initialize idempotency ────────────────────────────────────────────────

#[test]
#[should_panic(expected = "already_initialized")]
fn test_double_initialize_panics() {
    let (_env, client, admin) = setup();
    client.initialize(&admin);
}

#[test]
#[should_panic(expected = "not_initialized")]
fn test_mint_before_initialize_panics() {
    let env = Env::default();
    env.mock_all_auths();
    let client = SbtBadgeClient::new(&env, &env.register(SbtBadge, ()));
    client.mint_badge(&Address::generate(&env), &Symbol::new(&env, "kyb_verified"));
}

// ── one active badge per type ─────────────────────────────────────────────

#[test]
#[should_panic(expected = "badge_already_active")]
fn test_duplicate_active_badge_panics() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let bt = Symbol::new(&env, "kyb_verified");

    client.mint_badge(&org, &bt);
    client.mint_badge(&org, &bt);
}

#[test]
fn test_remint_after_revoke_allowed() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let bt = Symbol::new(&env, "kyb_verified");

    let id1 = client.mint_badge(&org, &bt);
    client.revoke_badge(&id1);
    let id2 = client.mint_badge(&org, &bt);

    assert_ne!(id1, id2);
    assert_eq!(client.get_badges(&org).len(), 2);
    assert_eq!(client.get_active_badges(&org).len(), 1);
}

#[test]
fn reading_badge_and_org_index_refreshes_persistent_and_instance_ttl() {
    use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};

    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));

    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);

    assert!(client.get_badge(&id).is_some());
    assert_eq!(client.get_badges(&org).len(), 1);

    env.as_contract(&client.address, || {
        let badge_key = crate::storage::DataKey::BadgeById(id);
        let org_key = crate::storage::DataKey::OrgBadges(org);
        assert!(
            env.storage().persistent().get_ttl(&badge_key) >= truway_common::ttl::BUMP_THRESHOLD
        );
        assert!(env.storage().persistent().get_ttl(&org_key) >= truway_common::ttl::BUMP_THRESHOLD);
        assert!(env.storage().instance().get_ttl() >= truway_common::ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn upgrade_and_revoke_require_admin_authentication() {
    use soroban_sdk::BytesN;

    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id = client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
    let wasm_hash = BytesN::from_array(&env, &[9u8; 32]);

    env.set_auths(&[]);
    assert!(client.try_revoke_badge(&id).is_err());
    assert!(client.try_upgrade(&wasm_hash).is_err());
}

#[test]
fn revoke_emits_badge_revoked_topic() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    let id = client.mint_badge(&org, &Symbol::new(&env, "transparency_gold"));
    client.revoke_badge(&id);

    let expected_topic = Symbol::new(&env, "badge_revoked");
    assert_eq!(
        last_topics(&env),
        topics(vec![&env, expected_topic.into_val(&env)])
    );
}

#[test]
#[should_panic(expected = "token_id_overflow")]
fn token_id_overflow_panics_without_wrapping() {
    let (env, client, _admin) = setup();
    let org = Address::generate(&env);
    env.as_contract(&client.address, || {
        env.storage()
            .instance()
            .set(&crate::storage::DataKey::NextTokenId, &u64::MAX);
    });
    client.mint_badge(&org, &Symbol::new(&env, "kyb_verified"));
}
