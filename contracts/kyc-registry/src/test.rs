#![cfg(test)]

use super::*;
use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::Env;

fn setup(env: &Env) -> (Address, Address, KycRegistryContractClient<'_>) {
    let verifier = Address::generate(env);
    let imposter = Address::generate(env);

    env.mock_all_auths();
    let contract_id = env.register(KycRegistryContract, (verifier.clone(),));
    let client = KycRegistryContractClient::new(env, &contract_id);

    (verifier, imposter, client)
}

#[test]
fn test_unregistered_subject_is_not_verified() {
    let env = Env::default();
    let (_, _, client) = setup(&env);
    let donor = Address::generate(&env);

    let rec = client.get_verification(&donor, &SubjectKind::Kyc);
    assert_eq!(rec.status, VerificationStatus::Unverified);
    assert!(!client.is_verified(&donor, &SubjectKind::Kyc));
    assert!(!client.has_record(
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Unverified,
        &0,
    ));
}

#[test]
fn has_record_confirms_exact_status_and_expiry_for_a_subject_kind() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );

    assert!(client.has_record(
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    ));
    assert!(!client.has_record(
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &501,
    ));
    assert!(!client.has_record(&donor, &SubjectKind::Kyc, &VerificationStatus::Rejected, &0,));
    assert!(!client.has_record(
        &donor,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &500,
    ));
}

#[test]
fn test_approved_kyc_and_kyb_within_expiry() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);

    let donor = Address::generate(&env);
    let org = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    client.set_status(
        &verifier,
        &org,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &600,
    );

    assert!(client.is_verified(&donor, &SubjectKind::Kyc));
    assert!(client.is_verified(&org, &SubjectKind::Kyb));
    assert!(!client.is_verified(&donor, &SubjectKind::Kyb));
}

#[test]
fn bilateral_verification_uses_both_subject_kinds_and_one_snapshot() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    let foundation = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    assert!(!client.is_pair_verified(&donor, &foundation));

    client.set_status(
        &verifier,
        &foundation,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &600,
    );
    assert!(client.is_pair_verified(&donor, &foundation));

    // Revoking one side breaks the pair but never changes the other side.
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Revoked,
        &0,
    );
    assert!(!client.is_pair_verified(&donor, &foundation));
    assert!(client.is_verified(&foundation, &SubjectKind::Kyb));
}

#[test]
fn bilateral_verification_rejects_the_same_address_for_both_counterparties() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let same_address = Address::generate(&env);

    client.set_status(
        &verifier,
        &same_address,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    client.set_status(
        &verifier,
        &same_address,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &500,
    );

    assert!(client.is_verified(&same_address, &SubjectKind::Kyc));
    assert!(client.is_verified(&same_address, &SubjectKind::Kyb));
    assert!(!client.is_pair_verified(&same_address, &same_address));
}

#[test]
fn bilateral_verification_expires_at_the_earlier_subject_boundary() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    let foundation = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &200,
    );
    client.set_status(
        &verifier,
        &foundation,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &300,
    );

    env.ledger().set_sequence_number(199);
    assert!(client.is_pair_verified(&donor, &foundation));
    env.ledger().set_sequence_number(200);
    assert!(!client.is_pair_verified(&donor, &foundation));
    assert!(client.is_verified(&foundation, &SubjectKind::Kyb));
}

#[test]
fn test_expired_verification_returns_false() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);

    let donor = Address::generate(&env);
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &200,
    );
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));

    env.ledger().set_sequence_number(200);
    assert!(!client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn test_rejected_subject_is_not_verified() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);

    let donor = Address::generate(&env);
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Rejected,
        &0,
    );

    let rec = client.get_verification(&donor, &SubjectKind::Kyc);
    assert_eq!(rec.status, VerificationStatus::Rejected);
    assert_eq!(rec.expires_at_ledger, 0);
    assert!(!client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn approval_expiry_must_fit_inside_the_persistent_storage_ttl_horizon() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    let too_far = 100u32.saturating_add(ttl::BUMP_TO);

    assert_eq!(
        client.try_set_status(
            &verifier,
            &donor,
            &SubjectKind::Kyc,
            &VerificationStatus::Approved,
            &too_far,
        ),
        Err(Ok(Error::InvalidExpiry)),
    );

    let valid_expiry = too_far - 1;
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &valid_expiry,
    );
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));
    assert_eq!(
        client
            .get_verification(&donor, &SubjectKind::Kyc)
            .expires_at_ledger,
        valid_expiry,
    );
}

#[test]
fn non_approved_statuses_never_retain_an_expiry() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let subject = Address::generate(&env);

    // Incomplete provider results clear any previous approval without
    // mislabelling the case as rejected.
    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Unverified,
        &900,
    );
    let unverified = client.get_verification(&subject, &SubjectKind::Kyc);
    assert_eq!(unverified.status, VerificationStatus::Unverified);
    assert_eq!(unverified.expires_at_ledger, 0);
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));

    // A rejected record must not look time-limited or become valid later.
    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Rejected,
        &900,
    );
    let rejected = client.get_verification(&subject, &SubjectKind::Kyc);
    assert_eq!(rejected.status, VerificationStatus::Rejected);
    assert_eq!(rejected.expires_at_ledger, 0);
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));

    // Revocation also clears an expiry even if a caller supplies one.
    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Revoked,
        &800,
    );
    let revoked = client.get_verification(&subject, &SubjectKind::Kyc);
    assert_eq!(revoked.status, VerificationStatus::Revoked);
    assert_eq!(revoked.expires_at_ledger, 0);
    env.ledger().set_sequence_number(1_000);
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));
}

#[test]
fn expired_approval_can_be_renewed_without_changing_subject_kind() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let subject = Address::generate(&env);

    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &150,
    );
    env.ledger().set_sequence_number(150);
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));

    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &300,
    );
    assert!(client.is_verified(&subject, &SubjectKind::Kyc));
    assert!(!client.is_verified(&subject, &SubjectKind::Kyb));
    assert_eq!(
        client
            .get_verification(&subject, &SubjectKind::Kyc)
            .expires_at_ledger,
        300
    );
}

#[test]
fn test_revocation_clears_an_approval() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Revoked,
        &500,
    );

    let record = client.get_verification(&donor, &SubjectKind::Kyc);
    assert_eq!(record.status, VerificationStatus::Revoked);
    assert_eq!(record.expires_at_ledger, 0);
    assert!(!client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn test_wrong_signer_cannot_set_status() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (_, imposter, client) = setup(&env);
    let donor = Address::generate(&env);

    assert_eq!(
        client.try_set_status(
            &imposter,
            &donor,
            &SubjectKind::Kyc,
            &VerificationStatus::Approved,
            &500,
        ),
        Err(Ok(Error::UnauthorizedVerifier)),
    );
}

#[test]
fn test_granted_verifier_can_set_status() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    let donor = Address::generate(&env);

    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&delegate));
    client.grant_verifier(&delegate);
    assert!(client.is_verifier(&delegate));
    client.set_status(
        &delegate,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn test_removed_verifier_cannot_change_an_existing_approval() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    let donor = Address::generate(&env);

    client.grant_verifier(&delegate);
    client.set_status(
        &delegate,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    client.revoke_verifier(&delegate);

    assert!(!client.is_verifier(&delegate));
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));
    assert_eq!(
        client.try_set_status(
            &delegate,
            &donor,
            &SubjectKind::Kyc,
            &VerificationStatus::Revoked,
            &0,
        ),
        Err(Ok(Error::UnauthorizedVerifier)),
    );
    assert_eq!(
        client.try_revoke_verifier(&primary),
        Err(Ok(Error::CannotRevokePrimaryVerifier)),
    );
    assert!(client.is_verifier(&primary));
}

#[test]
fn shared_client_reads_registry_approvals() {
    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    let organization = Address::generate(&env);
    let shared = truway_common::kyc::KycRegistryClient::new(&env, &client.address);

    assert!(!shared.is_verified(&organization, &SubjectKind::Kyb));
    assert!(!shared.is_pair_verified(&donor, &organization));
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    client.set_status(
        &verifier,
        &organization,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &500,
    );
    assert!(shared.is_verified(&organization, &SubjectKind::Kyb));
    assert!(shared.is_pair_verified(&donor, &organization));
}

#[test]
fn one_address_can_have_independent_kyc_and_kyb_approvals() {
    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let subject = Address::generate(&env);

    for kind in [SubjectKind::Kyc, SubjectKind::Kyb] {
        client.set_status(
            &verifier,
            &subject,
            &kind,
            &VerificationStatus::Approved,
            &500,
        );
    }
    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Revoked,
        &0,
    );
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));
    assert!(client.is_verified(&subject, &SubjectKind::Kyb));
}

#[test]
fn invalid_expiry_keeps_the_previous_approval() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );

    for invalid_expiry in [0, 99, 100] {
        assert_eq!(
            client.try_set_status(
                &verifier,
                &donor,
                &SubjectKind::Kyc,
                &VerificationStatus::Approved,
                &invalid_expiry,
            ),
            Err(Ok(Error::InvalidExpiry)),
        );
    }
    assert_eq!(
        client
            .get_verification(&donor, &SubjectKind::Kyc)
            .expires_at_ledger,
        500,
    );
}

#[test]
fn naming_the_verifier_is_not_authorization_to_revoke() {
    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );
    env.set_auths(&[]);
    assert!(client
        .try_set_status(
            &verifier,
            &donor,
            &SubjectKind::Kyc,
            &VerificationStatus::Revoked,
            &0,
        )
        .is_err());
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn delegate_management_requires_primary_authentication() {
    let env = Env::default();
    let (_, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    let stranger = Address::generate(&env);
    client.grant_verifier(&delegate);

    env.set_auths(&[]);
    assert!(client.try_grant_verifier(&stranger).is_err());
    assert!(client.try_revoke_verifier(&delegate).is_err());
    assert!(!client.is_verifier(&stranger));
    assert!(client.is_verifier(&delegate));
}

#[test]
fn delegate_permission_changes_emit_events_only_when_state_changes() {
    use soroban_sdk::testutils::Events as _;
    use soroban_sdk::{vec, xdr, IntoVal, Symbol, Val};

    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate = Address::generate(&env);

    client.grant_verifier(&delegate);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 1);
    let xdr::ContractEventBody::V0(granted) = &events.events()[0].body;
    let granted_event: Val = Symbol::new(&env, "verifier_granted").into_val(&env);
    let expected_granted: xdr::VecM<xdr::ScVal> =
        vec![&env, granted_event, delegate.clone().into_val(&env)].into();
    assert_eq!(granted.topics, expected_granted);

    client.grant_verifier(&delegate);
    assert!(env
        .events()
        .all()
        .filter_by_contract(&client.address)
        .events()
        .is_empty());

    client.revoke_verifier(&delegate);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 1);
    let xdr::ContractEventBody::V0(revoked) = &events.events()[0].body;
    let revoked_event: Val = Symbol::new(&env, "verifier_revoked").into_val(&env);
    let expected_revoked: xdr::VecM<xdr::ScVal> =
        vec![&env, revoked_event, delegate.clone().into_val(&env)].into();
    assert_eq!(revoked.topics, expected_revoked);

    client.revoke_verifier(&delegate);
    assert!(env
        .events()
        .all()
        .filter_by_contract(&client.address)
        .events()
        .is_empty());
    assert!(client.is_verifier(&primary));
}

#[test]
fn verification_updates_index_subject_kind_and_verifier() {
    use soroban_sdk::testutils::Events as _;
    use soroban_sdk::{vec, xdr, IntoVal, Symbol, Val, Vec};

    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    let expected: Vec<Val> = vec![
        &env,
        Symbol::new(&env, "verification_updated").into_val(&env),
        donor.into_val(&env),
        SubjectKind::Kyc.into_val(&env),
        verifier.clone().into_val(&env),
    ];
    let expected_topics: xdr::VecM<xdr::ScVal> = expected.into();

    for (status, expiry) in [
        (VerificationStatus::Approved, 500),
        (VerificationStatus::Revoked, 0),
    ] {
        client.set_status(&verifier, &donor, &SubjectKind::Kyc, &status, &expiry);
        let events = env.events().all().filter_by_contract(&client.address);
        assert_eq!(events.events().len(), 1);
        let xdr::ContractEventBody::V0(body) = &events.events()[0].body;
        assert_eq!(body.topics, expected_topics);
    }
}

#[test]
fn reading_verification_refreshes_persistent_record_ttl() {
    use soroban_sdk::testutils::storage::Persistent as _;

    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &(ttl::BUMP_TO - 1),
    );

    // Move close to the record's archival threshold, then perform the read.
    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);
    let record = client.get_verification(&donor, &SubjectKind::Kyc);
    assert_eq!(record.status, VerificationStatus::Approved);

    env.as_contract(&client.address, || {
        let key = DataKey::Record(donor, SubjectKind::Kyc);
        assert!(env.storage().persistent().get_ttl(&key) >= ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn missing_verification_read_refreshes_instance_without_creating_record() {
    use soroban_sdk::testutils::storage::Instance as _;

    let env = Env::default();
    let (_, _, client) = setup(&env);
    let subject = Address::generate(&env);

    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);
    let record = client.get_verification(&subject, &SubjectKind::Kyc);
    assert_eq!(record.status, VerificationStatus::Unverified);
    assert_eq!(record.expires_at_ledger, 0);

    env.as_contract(&client.address, || {
        let key = DataKey::Record(subject, SubjectKind::Kyc);
        assert!(!env.storage().persistent().has(&key));
        assert!(env.storage().instance().get_ttl() >= ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn verification_writes_extend_record_and_instance_lifetime() {
    use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};

    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);
    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &500,
    );

    env.as_contract(&client.address, || {
        let key = DataKey::Record(donor, SubjectKind::Kyc);
        assert!(env.storage().persistent().get_ttl(&key) >= ttl::BUMP_THRESHOLD);
        assert!(env.storage().instance().get_ttl() >= ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn delegate_status_update_refreshes_delegate_permission_ttl() {
    use soroban_sdk::testutils::storage::Persistent as _;

    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    let subject = Address::generate(&env);
    client.grant_verifier(&delegate);

    // Exercise the delegated permission close to its archival threshold.
    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);
    client.set_status(
        &delegate,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &(env.ledger().sequence() + 1),
    );

    env.as_contract(&client.address, || {
        let key = DataKey::DelegatedVerifier(delegate);
        assert!(env.storage().persistent().get_ttl(&key) >= ttl::BUMP_THRESHOLD);
    });
    assert!(client.is_verifier(&primary));
}

#[test]
fn checking_delegate_permission_refreshes_ttl() {
    use soroban_sdk::testutils::storage::Persistent as _;

    let env = Env::default();
    let (_, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    client.grant_verifier(&delegate);

    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);
    assert!(client.is_verifier(&delegate));

    env.as_contract(&client.address, || {
        let key = DataKey::DelegatedVerifier(delegate);
        assert!(env.storage().persistent().get_ttl(&key) >= ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn verification_reads_refresh_instance_ttl() {
    use soroban_sdk::testutils::storage::Instance as _;

    let env = Env::default();
    let (verifier, _, client) = setup(&env);
    let subject = Address::generate(&env);
    client.set_status(
        &verifier,
        &subject,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &(ttl::BUMP_TO - 1),
    );

    env.ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);
    assert!(client.is_verified(&subject, &SubjectKind::Kyc));
    env.as_contract(&client.address, || {
        assert!(env.storage().instance().get_ttl() >= ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn approval_is_valid_one_ledger_before_expiry_and_expired_on_boundary() {
    let env = Env::default();
    env.ledger().set_sequence_number(100);
    let (verifier, _, client) = setup(&env);
    let donor = Address::generate(&env);

    client.set_status(
        &verifier,
        &donor,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &250,
    );

    env.ledger().set_sequence_number(249);
    assert!(client.is_verified(&donor, &SubjectKind::Kyc));

    env.ledger().set_sequence_number(250);
    assert!(!client.is_verified(&donor, &SubjectKind::Kyc));
}

#[test]
fn granting_primary_is_noop_and_multiple_delegates_are_isolated() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate_a = Address::generate(&env);
    let delegate_b = Address::generate(&env);
    let subject = Address::generate(&env);

    // Granting the primary verifier must not create a redundant delegated entry.
    client.grant_verifier(&primary);
    env.as_contract(&client.address, || {
        assert!(!env
            .storage()
            .persistent()
            .has(&DataKey::DelegatedVerifier(primary.clone())));
    });

    client.grant_verifier(&delegate_a);
    client.grant_verifier(&delegate_a);
    client.grant_verifier(&delegate_b);
    client.revoke_verifier(&delegate_a);

    assert!(!client.is_verifier(&delegate_a));
    assert!(client.is_verifier(&delegate_b));
    client.set_status(
        &delegate_b,
        &subject,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &500,
    );
    assert!(client.is_verified(&subject, &SubjectKind::Kyb));
}

#[test]
fn primary_verifier_transfer_requires_proposal_and_acceptance() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let delegate = Address::generate(&env);
    let successor = Address::generate(&env);
    client.grant_verifier(&delegate);

    client.propose_primary_verifier(&primary, &successor);
    assert!(client.is_verifier(&primary));
    assert!(client.is_verifier(&delegate));
    assert!(!client.is_verifier(&successor));

    client.accept_primary_verifier(&successor);
    assert!(!client.is_verifier(&primary));
    assert!(client.is_verifier(&successor));
    assert!(client.is_verifier(&delegate));

    // The new primary can administer delegates after accepting the transfer.
    let next_delegate = Address::generate(&env);
    client.grant_verifier(&next_delegate);
    assert!(client.is_verifier(&next_delegate));
}

#[test]
fn only_current_primary_can_propose_a_verifier_transfer() {
    let env = Env::default();
    let (primary, imposter, client) = setup(&env);
    let successor = Address::generate(&env);

    assert_eq!(
        client.try_propose_primary_verifier(&imposter, &successor),
        Err(Ok(Error::UnauthorizedVerifier)),
    );
    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&successor));
}

#[test]
fn only_the_pending_successor_can_accept_a_verifier_transfer() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);
    let imposter = Address::generate(&env);

    assert_eq!(
        client.try_accept_primary_verifier(&successor),
        Err(Ok(Error::InvalidPendingVerifier)),
    );
    client.propose_primary_verifier(&primary, &successor);
    assert_eq!(
        client.try_accept_primary_verifier(&imposter),
        Err(Ok(Error::InvalidPendingVerifier)),
    );
    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&successor));
    client.accept_primary_verifier(&successor);
    assert!(client.is_verifier(&successor));
}

#[test]
fn verifier_transfer_requires_both_signatures() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);

    env.set_auths(&[]);
    assert!(client
        .try_propose_primary_verifier(&primary, &successor)
        .is_err());
    env.mock_all_auths();
    client.propose_primary_verifier(&primary, &successor);

    env.set_auths(&[]);
    assert!(client.try_accept_primary_verifier(&successor).is_err());
    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&successor));
}

#[test]
fn proposing_primary_to_itself_is_rejected() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    assert_eq!(
        client.try_propose_primary_verifier(&primary, &primary),
        Err(Ok(Error::InvalidPendingVerifier)),
    );
    assert!(client.is_verifier(&primary));
}

#[test]
fn primary_verifier_transfer_emits_proposal_and_acceptance_events() {
    use soroban_sdk::testutils::Events as _;
    use soroban_sdk::{vec, xdr, IntoVal, Symbol, Val};

    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);

    client.propose_primary_verifier(&primary, &successor);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 1);
    let xdr::ContractEventBody::V0(proposed) = &events.events()[0].body;
    let proposed_event: Val = Symbol::new(&env, "primary_transfer_proposed").into_val(&env);
    let expected_proposed: xdr::VecM<xdr::ScVal> =
        vec![&env, proposed_event, successor.clone().into_val(&env)].into();
    assert_eq!(proposed.topics, expected_proposed);

    client.accept_primary_verifier(&successor);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 1);
    let xdr::ContractEventBody::V0(accepted) = &events.events()[0].body;
    let accepted_event: Val = Symbol::new(&env, "primary_transfer_accepted").into_val(&env);
    let expected_accepted: xdr::VecM<xdr::ScVal> =
        vec![&env, accepted_event, successor.into_val(&env)].into();
    assert_eq!(accepted.topics, expected_accepted);
}

#[test]
fn primary_can_cancel_pending_verifier_transfer_and_old_successor_cannot_accept() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let first_successor = Address::generate(&env);
    let replacement = Address::generate(&env);

    client.propose_primary_verifier(&primary, &first_successor);
    client.cancel_primary_verifier_transfer(&primary);

    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&first_successor));
    assert_eq!(
        client.try_accept_primary_verifier(&first_successor),
        Err(Ok(Error::InvalidPendingVerifier)),
    );

    // The primary remains in control and can start a fresh handoff.
    client.propose_primary_verifier(&primary, &replacement);
    client.accept_primary_verifier(&replacement);
    assert!(!client.is_verifier(&primary));
    assert!(client.is_verifier(&replacement));
}

#[test]
fn only_current_primary_can_cancel_pending_verifier_transfer() {
    let env = Env::default();
    let (primary, imposter, client) = setup(&env);
    let successor = Address::generate(&env);

    client.propose_primary_verifier(&primary, &successor);
    assert_eq!(
        client.try_cancel_primary_verifier_transfer(&imposter),
        Err(Ok(Error::UnauthorizedVerifier)),
    );
    assert_eq!(client.try_accept_primary_verifier(&successor), Ok(Ok(())));
    assert!(client.is_verifier(&successor));
}

#[test]
fn cancelling_without_pending_transfer_is_idempotent() {
    use soroban_sdk::testutils::Events as _;

    let env = Env::default();
    let (primary, _, client) = setup(&env);

    client.cancel_primary_verifier_transfer(&primary);
    client.cancel_primary_verifier_transfer(&primary);

    assert!(client.is_verifier(&primary));
    assert!(env
        .events()
        .all()
        .filter_by_contract(&client.address)
        .events()
        .is_empty());
}

#[test]
fn cancelling_pending_transfer_emits_the_cancelled_successor() {
    use soroban_sdk::testutils::Events as _;
    use soroban_sdk::{vec, xdr, IntoVal, Symbol, Val};

    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);
    client.propose_primary_verifier(&primary, &successor);
    assert_eq!(
        env.events()
            .all()
            .filter_by_contract(&client.address)
            .events()
            .len(),
        1
    );

    client.cancel_primary_verifier_transfer(&primary);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 1);
    let xdr::ContractEventBody::V0(body) = &events.events()[0].body;
    let cancelled_event: Val = Symbol::new(&env, "primary_transfer_cancelled").into_val(&env);
    let expected: xdr::VecM<xdr::ScVal> =
        vec![&env, cancelled_event, successor.into_val(&env)].into();
    assert_eq!(body.topics, expected);
}

#[test]
fn cancelling_pending_transfer_requires_primary_signature() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);
    client.propose_primary_verifier(&primary, &successor);

    env.set_auths(&[]);
    assert!(client
        .try_cancel_primary_verifier_transfer(&primary)
        .is_err());
    env.mock_all_auths();
    assert_eq!(
        client.try_accept_primary_verifier(&successor),
        Ok(Ok(())),
        "failed cancellation must leave the pending successor intact"
    );
    assert!(client.is_verifier(&successor));
}

#[test]
fn previous_primary_loses_status_update_authority_after_rotation() {
    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let successor = Address::generate(&env);
    let subject = Address::generate(&env);

    client.propose_primary_verifier(&primary, &successor);
    client.accept_primary_verifier(&successor);

    assert_eq!(
        client.try_set_status(
            &primary,
            &subject,
            &SubjectKind::Kyc,
            &VerificationStatus::Approved,
            &500,
        ),
        Err(Ok(Error::UnauthorizedVerifier)),
    );
    assert!(!client.is_verified(&subject, &SubjectKind::Kyc));
    assert!(client.is_verifier(&successor));
    assert!(!client.is_verifier(&primary));
}

#[test]
fn replacing_pending_successor_emits_cancellation_and_invalidates_old_candidate() {
    use soroban_sdk::testutils::Events as _;
    use soroban_sdk::{vec, xdr, IntoVal, Symbol, Val};

    let env = Env::default();
    let (primary, _, client) = setup(&env);
    let first_successor = Address::generate(&env);
    let replacement = Address::generate(&env);

    client.propose_primary_verifier(&primary, &first_successor);
    assert_eq!(
        env.events()
            .all()
            .filter_by_contract(&client.address)
            .events()
            .len(),
        1
    );

    client.propose_primary_verifier(&primary, &first_successor);
    assert!(env
        .events()
        .all()
        .filter_by_contract(&client.address)
        .events()
        .is_empty());

    client.propose_primary_verifier(&primary, &replacement);
    let events = env.events().all().filter_by_contract(&client.address);
    assert_eq!(events.events().len(), 2);
    let xdr::ContractEventBody::V0(cancelled) = &events.events()[0].body;
    let cancelled_event: Val = Symbol::new(&env, "primary_transfer_cancelled").into_val(&env);
    let expected_cancelled: xdr::VecM<xdr::ScVal> = vec![
        &env,
        cancelled_event,
        first_successor.clone().into_val(&env),
    ]
    .into();
    assert_eq!(cancelled.topics, expected_cancelled);

    let xdr::ContractEventBody::V0(proposed) = &events.events()[1].body;
    let proposed_event: Val = Symbol::new(&env, "primary_transfer_proposed").into_val(&env);
    let expected_proposed: xdr::VecM<xdr::ScVal> =
        vec![&env, proposed_event, replacement.clone().into_val(&env)].into();
    assert_eq!(proposed.topics, expected_proposed);

    assert_eq!(
        client.try_accept_primary_verifier(&first_successor),
        Err(Ok(Error::InvalidPendingVerifier))
    );
    assert!(client.is_verifier(&primary));
    assert!(!client.is_verifier(&first_successor));
    assert!(!client.is_verifier(&replacement));

    client.accept_primary_verifier(&replacement);
    assert!(!client.is_verifier(&primary));
    assert!(!client.is_verifier(&first_successor));
    assert!(client.is_verifier(&replacement));
}
