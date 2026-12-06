// Amounts are fixed point with 7 decimals: 1_000_0000000 is 1,000 units.
#![allow(clippy::inconsistent_digit_grouping)]

extern crate std;

use crate::{
    Action, BudgetChange, BudgetTreasury, BudgetTreasuryClient, Error, Expense, ExpenseRecorded,
    MemberChange, Payment, PaymentExecuted, ProposalExecuted, ProposalStatus, Role, MAX_MEMBERS,
};
use kyc_registry::{KycRegistryContract, KycRegistryContractClient, VerificationStatus};
use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _};
use soroban_sdk::{symbol_short, token, vec, xdr, Address, BytesN, Env, Event, Symbol};
use truway_common::kyc::SubjectKind;

struct Ctx {
    env: Env,
    client: BudgetTreasuryClient<'static>,
    token: token::TokenClient<'static>,
    coordinator: Address,
    approver: Address,
    funder: Address,
    supplier: Address,
    foundation: Address,
    registry_verifier: Address,
    registry_client: KycRegistryContractClient<'static>,
}

fn id(env: &Env, n: u8) -> BytesN<32> {
    BytesN::from_array(env, &[n; 32])
}
fn project(env: &Env) -> BytesN<32> {
    id(env, 1)
}
/// The food line of the Soacha team.
fn food(env: &Env) -> BytesN<32> {
    id(env, 2)
}
/// Funder A (e.g. an international cooperation agency).
fn funder_a(env: &Env) -> BytesN<32> {
    id(env, 3)
}
/// Funder B (e.g. a corporate donor).
fn funder_b(env: &Env) -> BytesN<32> {
    id(env, 4)
}

fn setup() -> Ctx {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_sequence_number(100);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token_addr = sac.address();
    let coordinator = Address::generate(&env);
    let approver = Address::generate(&env);
    let funder = Address::generate(&env);
    let supplier = Address::generate(&env);
    let foundation = Address::generate(&env);
    let registry_verifier = Address::generate(&env);
    let registry_id = env.register(KycRegistryContract, (registry_verifier.clone(),));
    let registry_client = KycRegistryContractClient::new(&env, &registry_id);
    registry_client.set_status(
        &registry_verifier,
        &funder,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &900,
    );
    registry_client.set_status(
        &registry_verifier,
        &foundation,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &900,
    );
    token::StellarAssetClient::new(&env, &token_addr).mint(&funder, &10_000_0000000);
    let contract_id = env.register(
        BudgetTreasury,
        (
            vec![&env, coordinator.clone(), approver.clone()],
            token_addr.clone(),
            symbol_short!("USDC"),
            registry_id,
            foundation.clone(),
        ),
    );
    let client = BudgetTreasuryClient::new(&env, &contract_id);
    let token = token::TokenClient::new(&env, &token_addr);
    Ctx {
        env,
        client,
        token,
        coordinator,
        approver,
        funder,
        supplier,
        foundation,
        registry_verifier,
        registry_client,
    }
}

fn budget(c: &Ctx, source: BytesN<32>, currency: Symbol, amount: i128) -> Action {
    Action::SetBudget(BudgetChange {
        project: project(&c.env),
        line: food(&c.env),
        source,
        chart: symbol_short!("CO_PUC"),
        account: Symbol::new(&c.env, "5135"),
        currency,
        amount,
    })
}

fn expense(c: &Ctx, source: BytesN<32>, amount: i128, receipt: BytesN<32>) -> Action {
    Action::RecordExpense(Expense {
        project: project(&c.env),
        line: food(&c.env),
        source,
        amount,
        chart: symbol_short!("CO_PUC"),
        account: Symbol::new(&c.env, "513595"),
        receipt_hash: receipt,
        payment_ref: id(&c.env, 50),
        payee_ref: id(&c.env, 51),
    })
}

fn pay(c: &Ctx, source: BytesN<32>, amount: i128, receipt: BytesN<32>) -> Action {
    Action::Pay(Payment {
        project: project(&c.env),
        line: food(&c.env),
        source,
        to: c.supplier.clone(),
        amount,
        chart: symbol_short!("CO_PUC"),
        account: Symbol::new(&c.env, "513595"),
        receipt_hash: receipt,
        reference: id(&c.env, 10),
    })
}

/// Approves an action proposed by the coordinator.
fn pass(c: &Ctx, action: &Action) -> u64 {
    let pid = c.client.propose(&c.coordinator, action);
    c.client.approve(&c.approver, &pid);
    pid
}

/// Food line: 700,000 COP from funder A and 200,000 COP from funder B.
fn cop_lines(c: &Ctx) {
    pass(
        c,
        &budget(c, funder_a(&c.env), symbol_short!("COP"), 700_000_0000000),
    );
    pass(
        c,
        &budget(c, funder_b(&c.env), symbol_short!("COP"), 200_000_0000000),
    );
}

/// Food line in USDC from funder A: budget 1,000 and 1,500 of funds.
fn usdc_line(c: &Ctx) {
    pass(
        c,
        &budget(c, funder_a(&c.env), symbol_short!("USDC"), 1_000_0000000),
    );
    c.client.fund(
        &c.funder,
        &project(&c.env),
        &funder_a(&c.env),
        &1_500_0000000,
    );
}

fn add(c: &Ctx, member: &Address, role: Role) {
    pass(
        c,
        &Action::AddMember(MemberChange {
            member: member.clone(),
            role,
        }),
    );
}

// ---- Construction and authorization ----

#[test]
fn constructor_sets_admins_and_no_one_else() {
    let c = setup();
    assert_eq!(c.client.role(&c.coordinator), Some(Role::Admin));
    assert_eq!(c.client.role(&c.approver), Some(Role::Admin));
    assert_eq!(c.client.role(&c.funder), None);
    assert_eq!(c.client.token_symbol(), symbol_short!("USDC"));
}

#[test]
fn each_call_is_authorized_by_the_right_address() {
    let c = setup();
    let pid = c.client.propose(
        &c.coordinator,
        &budget(&c, funder_a(&c.env), symbol_short!("COP"), 1),
    );
    assert_eq!(c.env.auths()[0].0, c.coordinator);
    c.client.approve(&c.approver, &pid);
    assert_eq!(c.env.auths()[0].0, c.approver);
    c.client
        .fund(&c.funder, &project(&c.env), &funder_a(&c.env), &1);
    assert_eq!(c.env.auths()[0].0, c.funder);
    let other = c.client.propose(
        &c.coordinator,
        &budget(&c, funder_b(&c.env), symbol_short!("COP"), 1),
    );
    c.client.reject(&c.approver, &other);
    assert_eq!(c.env.auths()[0].0, c.approver);
}

#[test]
fn self_approval_is_rejected() {
    let c = setup();
    let pid = c.client.propose(
        &c.coordinator,
        &budget(&c, funder_a(&c.env), symbol_short!("COP"), 1),
    );
    assert_eq!(
        c.client.try_approve(&c.coordinator, &pid),
        Err(Ok(Error::SelfApproval))
    );
}

#[test]
fn proposal_cannot_be_approved_twice() {
    let c = setup();
    let pid = pass(&c, &budget(&c, funder_a(&c.env), symbol_short!("COP"), 1));
    assert_eq!(
        c.client.try_approve(&c.approver, &pid),
        Err(Ok(Error::InvalidState))
    );
    assert_eq!(
        c.client.proposal(&pid).unwrap().status,
        ProposalStatus::Executed
    );
}

// ---- Budgets by line and source ----

#[test]
fn budget_is_kept_per_line_and_source() {
    let c = setup();
    cop_lines(&c);
    let a = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    let b = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_b(&c.env))
        .unwrap();
    assert_eq!(a.budget, 700_000_0000000);
    assert_eq!(b.budget, 200_000_0000000);
    assert_eq!(a.currency, symbol_short!("COP"));
}

#[test]
fn one_funder_never_pays_for_another() {
    let c = setup();
    cop_lines(&c);
    // Funder B only has 200,000 in the food line.
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &expense(&c, funder_b(&c.env), 300_000_0000000, id(&c.env, 20))
        ),
        Err(Ok(Error::BudgetExceeded))
    );
    pass(
        &c,
        &expense(&c, funder_a(&c.env), 300_000_0000000, id(&c.env, 20)),
    );
    let a = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    let b = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_b(&c.env))
        .unwrap();
    assert_eq!(a.paid, 300_000_0000000);
    assert_eq!(b.paid, 0);
}

#[test]
fn budget_cannot_drop_below_what_was_spent() {
    let c = setup();
    cop_lines(&c);
    pass(
        &c,
        &expense(&c, funder_a(&c.env), 600_000_0000000, id(&c.env, 21)),
    );
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &budget(&c, funder_a(&c.env), symbol_short!("COP"), 500_000_0000000)
        ),
        Err(Ok(Error::BudgetBelowPaid))
    );
}

#[test]
fn a_spent_line_cannot_change_accounting_chart() {
    let c = setup();
    let src = funder_a(&c.env);
    pass(
        &c,
        &budget(&c, src.clone(), symbol_short!("COP"), 100_0000000),
    );
    pass(&c, &expense(&c, src.clone(), 10_0000000, id(&c.env, 125)));

    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &Action::SetBudget(BudgetChange {
                project: project(&c.env),
                line: food(&c.env),
                source: src.clone(),
                chart: symbol_short!("IFRS"),
                account: Symbol::new(&c.env, "5135"),
                currency: symbol_short!("COP"),
                amount: 100_0000000,
            }),
        ),
        Err(Ok(Error::ChartMismatch))
    );

    let line = c
        .client
        .line(&project(&c.env), &food(&c.env), &src)
        .unwrap();
    assert_eq!(line.chart, symbol_short!("CO_PUC"));
    assert_eq!(line.paid, 10_0000000);
}

#[test]
fn a_spent_line_cannot_change_currency() {
    let c = setup();
    cop_lines(&c);
    pass(
        &c,
        &expense(&c, funder_a(&c.env), 10_0000000, id(&c.env, 62)),
    );

    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &budget(&c, funder_a(&c.env), symbol_short!("USD"), 700_000_0000000),
        ),
        Err(Ok(Error::CurrencyMismatch))
    );

    let line = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    assert_eq!(line.currency, symbol_short!("COP"));
    assert_eq!(line.paid, 10_0000000);
}

// ---- Expenses paid outside the ledger ----

#[test]
fn recording_an_expense_moves_no_funds() {
    let c = setup();
    cop_lines(&c);
    let operator = Address::generate(&c.env);
    add(&c, &operator, Role::Operator);
    let pid = c.client.propose(
        &operator,
        &expense(&c, funder_a(&c.env), 45_000_0000000, id(&c.env, 22)),
    );
    c.client.approve(&c.approver, &pid);
    assert_eq!(c.env.events().all().events().len(), 2);
    assert_eq!(c.token.balance(&c.client.address), 0);
    assert_eq!(c.client.receipt_use(&id(&c.env, 22)), Some(pid));
}

#[test]
fn concurrent_expenses_cannot_exceed_the_line_together() {
    let c = setup();
    cop_lines(&c);
    let p1 = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_b(&c.env), 150_000_0000000, id(&c.env, 23)),
    );
    let p2 = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_b(&c.env), 100_000_0000000, id(&c.env, 24)),
    );
    c.client.approve(&c.approver, &p1);
    assert_eq!(
        c.client.try_approve(&c.approver, &p2),
        Err(Ok(Error::BudgetExceeded))
    );
}

#[test]
fn a_receipt_is_required_and_backs_only_one_operation() {
    let c = setup();
    cop_lines(&c);
    let none = BytesN::from_array(&c.env, &[0u8; 32]);
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &expense(&c, funder_a(&c.env), 1, none)),
        Err(Ok(Error::ReceiptRequired))
    );
    let receipt = id(&c.env, 25);
    pass(&c, &expense(&c, funder_a(&c.env), 1, receipt.clone()));
    // The same invoice cannot be charged again, to the same or another funder.
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &expense(&c, funder_b(&c.env), 1, receipt)),
        Err(Ok(Error::ReceiptAlreadyUsed))
    );
}

#[test]
fn concurrent_expenses_cannot_reuse_the_same_receipt() {
    let c = setup();
    cop_lines(&c);
    let receipt = id(&c.env, 28);

    // Both proposals pass validation before either one consumes the receipt.
    let first = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 1, receipt.clone()),
    );
    let second = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 1, receipt.clone()),
    );

    c.client.approve(&c.approver, &first);
    assert_eq!(
        c.client.try_approve(&c.approver, &second),
        Err(Ok(Error::ReceiptAlreadyUsed))
    );
    assert_eq!(c.client.receipt_use(&receipt), Some(first));
    let line = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    assert_eq!(line.paid, 1);
}

#[test]
fn an_expense_books_to_the_chart_of_its_line() {
    let c = setup();
    cop_lines(&c);
    let mut wrong = match expense(&c, funder_a(&c.env), 1, id(&c.env, 26)) {
        Action::RecordExpense(x) => x,
        _ => unreachable!(),
    };
    wrong.chart = symbol_short!("IFRS");
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &Action::RecordExpense(wrong)),
        Err(Ok(Error::ChartMismatch))
    );
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &Action::RecordExpense(Expense {
                project: id(&c.env, 99),
                line: food(&c.env),
                source: funder_a(&c.env),
                amount: 1,
                chart: symbol_short!("CO_PUC"),
                account: Symbol::new(&c.env, "5135"),
                receipt_hash: id(&c.env, 27),
                payment_ref: id(&c.env, 50),
                payee_ref: id(&c.env, 51),
            })
        ),
        Err(Ok(Error::LineNotFound))
    );
}

// ---- Payments on the ledger ----

#[test]
fn fund_moves_tokens_into_the_treasury_by_source() {
    let c = setup();
    let funds = c.client.fund(
        &c.funder,
        &project(&c.env),
        &funder_a(&c.env),
        &1_500_0000000,
    );
    assert_eq!(funds, 1_500_0000000);
    assert_eq!(c.client.funds(&project(&c.env), &funder_b(&c.env)), 0);
    assert_eq!(c.token.balance(&c.client.address), 1_500_0000000);
}

#[test]
fn funding_rejects_a_donor_without_active_kyc() {
    let c = setup();
    let unverified_donor = Address::generate(&c.env);
    let treasury_balance_before = c.token.balance(&c.client.address);

    assert_eq!(
        c.client.try_fund(
            &unverified_donor,
            &project(&c.env),
            &funder_a(&c.env),
            &1,
        ),
        Err(Ok(Error::CounterpartyNotVerified))
    );
    assert_eq!(c.token.balance(&c.client.address), treasury_balance_before);
}

#[test]
fn funding_rejects_a_foundation_without_active_kyb() {
    let c = setup();
    c.registry_client.set_status(
        &c.registry_verifier,
        &c.foundation,
        &SubjectKind::Kyb,
        &VerificationStatus::Revoked,
        &0,
    );

    assert_eq!(
        c.client.try_fund(
            &c.funder,
            &project(&c.env),
            &funder_a(&c.env),
            &1,
        ),
        Err(Ok(Error::CounterpartyNotVerified))
    );
    assert_eq!(c.token.balance(&c.client.address), 0);
}

#[test]
fn funding_rejects_the_same_address_as_donor_and_foundation() {
    let c = setup();
    c.registry_client.set_status(
        &c.registry_verifier,
        &c.funder,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &900,
    );

    let same_party_treasury_id = c.env.register(
        BudgetTreasury,
        (
            vec![&c.env, c.coordinator.clone(), c.approver.clone()],
            c.token.address.clone(),
            symbol_short!("USDC"),
            c.registry_client.address.clone(),
            c.funder.clone(),
        ),
    );
    let same_party_treasury = BudgetTreasuryClient::new(&c.env, &same_party_treasury_id);

    assert_eq!(
        same_party_treasury.try_fund(
            &c.funder,
            &project(&c.env),
            &funder_a(&c.env),
            &1,
        ),
        Err(Ok(Error::CounterpartyNotVerified))
    );
    assert_eq!(c.token.balance(&same_party_treasury.address), 0);
}

#[test]
fn funding_rejects_a_donor_at_the_kyc_expiry_ledger() {
    let c = setup();
    c.registry_client.set_status(
        &c.registry_verifier,
        &c.foundation,
        &SubjectKind::Kyb,
        &VerificationStatus::Approved,
        &1000,
    );
    c.env.ledger().set_sequence_number(900);

    assert_eq!(
        c.client.try_fund(
            &c.funder,
            &project(&c.env),
            &funder_a(&c.env),
            &1,
        ),
        Err(Ok(Error::CounterpartyNotVerified))
    );
    assert_eq!(c.token.balance(&c.client.address), 0);
}

#[test]
fn funding_rejects_a_foundation_at_the_kyb_expiry_ledger() {
    let c = setup();
    c.registry_client.set_status(
        &c.registry_verifier,
        &c.funder,
        &SubjectKind::Kyc,
        &VerificationStatus::Approved,
        &1000,
    );
    c.env.ledger().set_sequence_number(900);

    assert_eq!(
        c.client.try_fund(
            &c.funder,
            &project(&c.env),
            &funder_a(&c.env),
            &1,
        ),
        Err(Ok(Error::CounterpartyNotVerified))
    );
    assert_eq!(c.token.balance(&c.client.address), 0);
}

#[test]
fn funding_overflow_is_rejected_before_tokens_are_transferred() {
    let c = setup();
    let key = crate::types::FundKey {
        project: project(&c.env),
        source: funder_a(&c.env),
    };
    c.env.as_contract(&c.client.address, || {
        crate::storage::set_funds(&c.env, &key, i128::MAX);
    });

    let funder_balance_before = c.token.balance(&c.funder);
    let treasury_balance_before = c.token.balance(&c.client.address);
    assert_eq!(
        c.client.try_fund(&c.funder, &project(&c.env), &funder_a(&c.env), &1),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(c.token.balance(&c.funder), funder_balance_before);
    assert_eq!(c.token.balance(&c.client.address), treasury_balance_before);
    assert_eq!(c.client.funds(&project(&c.env), &funder_a(&c.env)), i128::MAX);
}

#[test]
fn payment_within_budget_reaches_the_supplier() {
    let c = setup();
    usdc_line(&c);
    pass(&c, &pay(&c, funder_a(&c.env), 300_0000000, id(&c.env, 30)));
    assert_eq!(c.token.balance(&c.supplier), 300_0000000);
    assert_eq!(
        c.client.funds(&project(&c.env), &funder_a(&c.env)),
        1_200_0000000
    );
}

#[test]
fn payment_cannot_send_funds_back_to_the_treasury_itself() {
    let c = setup();
    usdc_line(&c);
    let mut action = pay(&c, funder_a(&c.env), 100_0000000, id(&c.env, 124));
    if let Action::Pay(ref mut payment) = action {
        payment.to = c.client.address.clone();
    }

    let treasury_balance = c.token.balance(&c.client.address);
    let source_funds = c.client.funds(&project(&c.env), &funder_a(&c.env));

    assert_eq!(
        c.client.try_propose(&c.coordinator, &action),
        Err(Ok(Error::InvalidRecipient))
    );
    assert_eq!(c.token.balance(&c.client.address), treasury_balance);
    assert_eq!(c.client.funds(&project(&c.env), &funder_a(&c.env)), source_funds);
}

#[test]
fn payment_needs_a_line_in_the_treasury_asset() {
    let c = setup();
    cop_lines(&c);
    c.client.fund(
        &c.funder,
        &project(&c.env),
        &funder_a(&c.env),
        &1_000_0000000,
    );
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &pay(&c, funder_a(&c.env), 1, id(&c.env, 31))
        ),
        Err(Ok(Error::CurrencyMismatch))
    );
}

#[test]
fn payment_cannot_exceed_the_funds_of_its_source() {
    let c = setup();
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("USDC"), 1_000_0000000),
    );
    c.client
        .fund(&c.funder, &project(&c.env), &funder_a(&c.env), &100_0000000);
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &pay(&c, funder_a(&c.env), 200_0000000, id(&c.env, 32))
        ),
        Err(Ok(Error::InsufficientFunds))
    );
}

#[test]
fn expense_and_payment_cannot_claim_the_same_receipt() {
    let c = setup();
    usdc_line(&c);
    let receipt = id(&c.env, 72);

    let expense_id = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 1, receipt.clone()),
    );
    let payment_id = c.client.propose(
        &c.coordinator,
        &pay(&c, funder_a(&c.env), 1, receipt.clone()),
    );

    c.client.approve(&c.approver, &expense_id);
    assert_eq!(
        c.client.try_approve(&c.approver, &payment_id),
        Err(Ok(Error::ReceiptAlreadyUsed))
    );

    assert_eq!(c.client.receipt_use(&receipt), Some(expense_id));
    assert_eq!(c.token.balance(&c.supplier), 0);
    assert_eq!(
        c.client
            .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
            .unwrap()
            .paid,
        1
    );
}

#[test]
fn concurrent_payments_cannot_spend_the_same_funds_twice() {
    let c = setup();
    // The budget exceeds the available funds, isolating the source-funds check.
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("USDC"), 2_000_0000000),
    );
    c.client.fund(
        &c.funder,
        &project(&c.env),
        &funder_a(&c.env),
        &1_500_0000000,
    );

    // Both proposals are individually valid against the initial balance.
    let first = c.client.propose(
        &c.coordinator,
        &pay(&c, funder_a(&c.env), 900_0000000, id(&c.env, 70)),
    );
    let second = c.client.propose(
        &c.coordinator,
        &pay(&c, funder_a(&c.env), 700_0000000, id(&c.env, 71)),
    );

    c.client.approve(&c.approver, &first);
    assert_eq!(
        c.client.try_approve(&c.approver, &second),
        Err(Ok(Error::InsufficientFunds))
    );
    assert_eq!(c.token.balance(&c.supplier), 900_0000000);
    assert_eq!(
        c.client.funds(&project(&c.env), &funder_a(&c.env)),
        600_0000000
    );
    assert_eq!(
        c.client
            .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
            .unwrap()
            .paid,
        900_0000000
    );
}

#[test]
fn invalid_amounts_are_rejected() {
    let c = setup();
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &budget(&c, funder_a(&c.env), symbol_short!("COP"), 0)
        ),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        c.client
            .try_fund(&c.funder, &project(&c.env), &funder_a(&c.env), &-5),
        Err(Ok(Error::InvalidAmount))
    );
}

// ---- Roles and governance ----

#[test]
fn roles_are_enforced() {
    let c = setup();
    cop_lines(&c);
    let operator = Address::generate(&c.env);
    let checker = Address::generate(&c.env);
    add(&c, &operator, Role::Operator);
    add(&c, &checker, Role::Approver);
    // Outsiders cannot propose.
    assert_eq!(
        c.client
            .try_propose(&c.funder, &expense(&c, funder_a(&c.env), 1, id(&c.env, 40))),
        Err(Ok(Error::Unauthorized))
    );
    // Operators propose expenses but cannot approve or set budgets.
    let pid = c
        .client
        .propose(&operator, &expense(&c, funder_a(&c.env), 1, id(&c.env, 41)));
    assert_eq!(
        c.client.try_approve(&operator, &pid),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.try_propose(
            &operator,
            &budget(&c, funder_a(&c.env), symbol_short!("COP"), 1)
        ),
        Err(Ok(Error::Unauthorized))
    );
    // Approvers approve expenses but do not propose.
    c.client.approve(&checker, &pid);
    assert_eq!(
        c.client
            .try_propose(&checker, &expense(&c, funder_a(&c.env), 1, id(&c.env, 42))),
        Err(Ok(Error::Unauthorized))
    );
}

#[test]
fn operator_cannot_reject_another_members_proposal_but_can_withdraw_their_own() {
    let c = setup();
    cop_lines(&c);
    let operator = Address::generate(&c.env);
    add(&c, &operator, Role::Operator);

    let admin_proposal = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 1, id(&c.env, 91)),
    );
    assert_eq!(
        c.client.try_reject(&operator, &admin_proposal),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.proposal(&admin_proposal).unwrap().status,
        ProposalStatus::Pending
    );

    // An operator may still withdraw a proposal they created themselves.
    let own_proposal = c
        .client
        .propose(&operator, &expense(&c, funder_a(&c.env), 1, id(&c.env, 92)));
    c.client.reject(&operator, &own_proposal);
    assert_eq!(
        c.client.proposal(&own_proposal).unwrap().status,
        ProposalStatus::Rejected
    );
}

#[test]
fn removed_member_can_withdraw_their_own_pending_proposal() {
    let c = setup();
    cop_lines(&c);
    let operator = Address::generate(&c.env);
    add(&c, &operator, Role::Operator);

    let pending = c
        .client
        .propose(&operator, &expense(&c, funder_a(&c.env), 10, id(&c.env, 144)));
    pass(&c, &Action::RemoveMember(operator.clone()));

    c.client.reject(&operator, &pending);
    let proposal = c.client.proposal(&pending).unwrap();
    assert_eq!(proposal.status, ProposalStatus::Rejected);
    assert_eq!(proposal.decided_by, Some(operator));
}

#[test]
fn only_an_admin_approves_membership_and_code_changes() {
    let c = setup();
    let checker = Address::generate(&c.env);
    add(&c, &checker, Role::Approver);
    let puppet = Address::generate(&c.env);
    let pid = c.client.propose(
        &c.coordinator,
        &Action::AddMember(MemberChange {
            member: puppet.clone(),
            role: Role::Admin,
        }),
    );
    assert_eq!(
        c.client.try_approve(&checker, &pid),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.try_reject(&checker, &pid),
        Err(Ok(Error::Unauthorized))
    );
    let upgrade = c
        .client
        .propose(&c.coordinator, &Action::Upgrade(id(&c.env, 77)));
    assert_eq!(
        c.client.try_approve(&checker, &upgrade),
        Err(Ok(Error::Unauthorized))
    );
    // Approvers cannot veto sensitive governance actions either.
    assert_eq!(
        c.client.try_reject(&checker, &upgrade),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.proposal(&upgrade).unwrap().status,
        ProposalStatus::Pending
    );
}

#[test]
fn pending_proposal_cannot_be_approved_after_proposer_is_removed() {
    let c = setup();
    cop_lines(&c);
    let operator = Address::generate(&c.env);
    add(&c, &operator, Role::Operator);

    let pending = c
        .client
        .propose(&operator, &expense(&c, funder_a(&c.env), 10, id(&c.env, 143)));

    // Removing the operator does not automatically erase their pending
    // proposal, but it must revoke their authority to have it executed.
    pass(&c, &Action::RemoveMember(operator.clone()));
    assert_eq!(c.client.role(&operator), None);
    assert_eq!(
        c.client.try_approve(&c.approver, &pending),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Pending
    );
}

#[test]
fn pending_expense_cannot_be_approved_after_proposer_is_demoted() {
    let c = setup();
    cop_lines(&c);

    // The coordinator creates a valid expense while still an admin.
    let pending = c
        .client
        .propose(&c.coordinator, &expense(&c, funder_a(&c.env), 10, id(&c.env, 145)));

    // A second admin demotes the proposer to Approver. Approvers cannot
    // originate expenses, so the pending proposal must lose its authority.
    pass(
        &c,
        &Action::AddMember(MemberChange {
            member: c.coordinator.clone(),
            role: Role::Approver,
        }),
    );
    assert_eq!(c.client.role(&c.coordinator), Some(Role::Approver));

    assert_eq!(
        c.client.try_approve(&c.approver, &pending),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Pending
    );
    assert_eq!(c.client.receipt_use(&id(&c.env, 145)), None);

    // The former proposer still owns the proposal and can withdraw it.
    c.client.reject(&c.coordinator, &pending);
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Rejected
    );
}

#[test]
fn pending_membership_change_cannot_be_approved_after_admin_is_demoted() {
    let c = setup();
    let newcomer = Address::generate(&c.env);

    // The coordinator proposes a sensitive governance change as an admin.
    let pending = c.client.propose(
        &c.coordinator,
        &Action::AddMember(MemberChange {
            member: newcomer.clone(),
            role: Role::Operator,
        }),
    );

    // Another admin demotes the proposer before the original proposal executes.
    pass(
        &c,
        &Action::AddMember(MemberChange {
            member: c.coordinator.clone(),
            role: Role::Approver,
        }),
    );

    assert_eq!(
        c.client.try_approve(&c.approver, &pending),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(c.client.role(&newcomer), None);
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Pending
    );

    c.client.reject(&c.coordinator, &pending);
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Rejected
    );
}

#[test]
fn quorum_cannot_be_lost_by_removal_or_role_change() {
    let c = setup();
    // Two admins: removing or demoting one would leave nobody to approve,
    // so the proposal is refused before it is stored.
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &Action::RemoveMember(c.approver.clone())),
        Err(Ok(Error::QuorumLost))
    );
    let demote = Action::AddMember(MemberChange {
        member: c.approver.clone(),
        role: Role::Operator,
    });
    assert_eq!(
        c.client.try_propose(&c.coordinator, &demote),
        Err(Ok(Error::QuorumLost))
    );
    // With a third member able to approve, the change goes through.
    let third = Address::generate(&c.env);
    add(&c, &third, Role::Approver);
    c.client
        .approve(&c.approver, &c.client.propose(&c.coordinator, &demote));
    assert_eq!(c.client.role(&c.approver), Some(Role::Operator));
}

#[test]
fn quorum_is_checked_again_when_a_proposal_is_approved() {
    let c = setup();
    let third = Address::generate(&c.env);
    add(&c, &third, Role::Approver);
    // Each change is valid on its own, but not both together.
    let remove = c
        .client
        .propose(&c.coordinator, &Action::RemoveMember(third.clone()));
    let demote = c.client.propose(
        &c.coordinator,
        &Action::AddMember(MemberChange {
            member: c.approver.clone(),
            role: Role::Operator,
        }),
    );
    c.client.approve(&c.approver, &remove);
    assert_eq!(
        c.client.try_approve(&c.approver, &demote),
        Err(Ok(Error::QuorumLost))
    );
}

#[test]
fn removing_an_unknown_member_is_refused() {
    let c = setup();
    let stranger = Address::generate(&c.env);
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &Action::RemoveMember(stranger)),
        Err(Ok(Error::NotFound))
    );
}

#[test]
fn membership_is_capped() {
    let c = setup();
    // Two admins from the constructor, then operators up to the cap.
    for _ in 2..MAX_MEMBERS {
        add(&c, &Address::generate(&c.env), Role::Operator);
    }
    assert_eq!(c.client.members().len(), MAX_MEMBERS);
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &Action::AddMember(MemberChange {
                member: Address::generate(&c.env),
                role: Role::Operator,
            }),
        ),
        Err(Ok(Error::TooManyMembers))
    );
}

fn deploy_with_admins(env: &Env, admins: soroban_sdk::Vec<Address>) {
    let token = env
        .register_stellar_asset_contract_v2(Address::generate(env))
        .address();
    let verifier = Address::generate(env);
    let registry = env.register(KycRegistryContract, (verifier,));
    let foundation = Address::generate(env);
    env.register(
        BudgetTreasury,
        (admins, token, symbol_short!("USDC"), registry, foundation),
    );
}

#[test]
#[should_panic(expected = "Error(Contract, #11)")]
fn constructor_needs_two_admins() {
    let env = Env::default();
    deploy_with_admins(&env, vec![&env, Address::generate(&env)]);
}

#[test]
#[should_panic(expected = "Error(Contract, #11)")]
fn constructor_counts_distinct_admins() {
    let env = Env::default();
    let admin = Address::generate(&env);
    deploy_with_admins(&env, vec![&env, admin.clone(), admin]);
}

#[test]
fn rejected_proposal_cannot_be_executed() {
    let c = setup();
    cop_lines(&c);
    let pid = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 1, id(&c.env, 43)),
    );
    c.client.reject(&c.approver, &pid);
    assert_eq!(
        c.client.try_approve(&c.approver, &pid),
        Err(Ok(Error::InvalidState))
    );
    assert_eq!(c.client.receipt_use(&id(&c.env, 43)), None);
}

// ---- Conformance with docs/proof-of-spend.md, section 5 ----

/// Event name (first topic) and data field names of an emitted event.
fn shape(event: &xdr::ContractEvent) -> (std::string::String, std::vec::Vec<std::string::String>) {
    let xdr::ContractEventBody::V0(body) = &event.body;
    let name = match &body.topics[0] {
        xdr::ScVal::Symbol(s) => s.0.to_utf8_string_lossy(),
        other => panic!("first topic is not a symbol: {other:?}"),
    };
    let fields = match &body.data {
        xdr::ScVal::Map(Some(map)) => map
            .iter()
            .map(|e| match &e.key {
                xdr::ScVal::Symbol(s) => s.0.to_utf8_string_lossy(),
                other => panic!("data key is not a symbol: {other:?}"),
            })
            .collect(),
        other => panic!("data is not a map: {other:?}"),
    };
    (name, fields)
}

/// Asserts the event has the name and data fields the standard lists.
fn assert_shape(event: &xdr::ContractEvent, name: &str, fields: &[&str]) {
    let (got_name, mut got) = shape(event);
    let mut want: std::vec::Vec<std::string::String> = fields.iter().map(|f| (*f).into()).collect();
    got.sort();
    want.sort();
    assert_eq!(got_name, name);
    assert_eq!(got, want, "data fields of {name}");
}

#[test]
fn events_follow_the_standard() {
    let c = setup();
    let addr = c.client.address.clone();

    c.client.fund(
        &c.funder,
        &project(&c.env),
        &funder_a(&c.env),
        &1_500_0000000,
    );
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_shape(
        &events.events()[0],
        "project_funded",
        &["source", "from", "amount", "funds"],
    );

    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("USDC"), 1_000_0000000),
    );
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_shape(
        &events.events()[0],
        "budget_set",
        &[
            "line",
            "source",
            "chart",
            "account",
            "currency",
            "budget",
            "proposal_id",
            "proposer",
            "approver",
        ],
    );
    assert_shape(
        &events.events()[1],
        "proposal_executed",
        &["kind", "proposer", "approver"],
    );

    // An expense paid outside the ledger: exact content, in this order.
    let pid = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 45_0000000, id(&c.env, 60)),
    );
    c.client.approve(&c.approver, &pid);
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_eq!(
        events,
        [
            ExpenseRecorded {
                project: project(&c.env),
                line: food(&c.env),
                source: funder_a(&c.env),
                proposal_id: pid,
                amount: 45_0000000,
                currency: symbol_short!("USDC"),
                chart: symbol_short!("CO_PUC"),
                account: Symbol::new(&c.env, "513595"),
                receipt_hash: id(&c.env, 60),
                payment_ref: id(&c.env, 50),
                payee_ref: id(&c.env, 51),
                proposer: c.coordinator.clone(),
                approver: c.approver.clone(),
                line_paid: 45_0000000,
                line_budget: 1_000_0000000,
            }
            .to_xdr(&c.env, &addr),
            ProposalExecuted {
                id: pid,
                kind: symbol_short!("expense"),
                proposer: c.coordinator.clone(),
                approver: c.approver.clone(),
            }
            .to_xdr(&c.env, &addr),
        ]
    );
    assert_shape(
        &events.events()[0],
        "expense_recorded",
        &[
            "line",
            "source",
            "proposal_id",
            "amount",
            "currency",
            "chart",
            "account",
            "receipt_hash",
            "payment_ref",
            "payee_ref",
            "proposer",
            "approver",
            "line_paid",
            "line_budget",
        ],
    );

    // A payment on the ledger: exact content, in this order.
    let pid = c.client.propose(
        &c.coordinator,
        &pay(&c, funder_a(&c.env), 300_0000000, id(&c.env, 61)),
    );
    c.client.approve(&c.approver, &pid);
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_eq!(
        events,
        [
            PaymentExecuted {
                project: project(&c.env),
                line: food(&c.env),
                source: funder_a(&c.env),
                proposal_id: pid,
                to: c.supplier.clone(),
                amount: 300_0000000,
                currency: symbol_short!("USDC"),
                chart: symbol_short!("CO_PUC"),
                account: Symbol::new(&c.env, "513595"),
                receipt_hash: id(&c.env, 61),
                reference: id(&c.env, 10),
                proposer: c.coordinator.clone(),
                approver: c.approver.clone(),
                line_paid: 345_0000000,
                line_budget: 1_000_0000000,
                source_funds: 1_200_0000000,
            }
            .to_xdr(&c.env, &addr),
            ProposalExecuted {
                id: pid,
                kind: symbol_short!("pay"),
                proposer: c.coordinator.clone(),
                approver: c.approver.clone(),
            }
            .to_xdr(&c.env, &addr),
        ]
    );
    assert_shape(
        &events.events()[0],
        "payment_executed",
        &[
            "line",
            "source",
            "proposal_id",
            "to",
            "amount",
            "currency",
            "chart",
            "account",
            "receipt_hash",
            "reference",
            "proposer",
            "approver",
            "line_paid",
            "line_budget",
            "source_funds",
        ],
    );
}

#[test]
fn governance_events_follow_the_standard() {
    let c = setup();
    let addr = c.client.address.clone();
    let member = Address::generate(&c.env);

    let pid = c.client.propose(
        &c.coordinator,
        &Action::AddMember(MemberChange {
            member: member.clone(),
            role: Role::Approver,
        }),
    );
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_shape(
        &events.events()[0],
        "proposal_created",
        &["proposer", "kind"],
    );
    c.client.approve(&c.approver, &pid);
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_shape(&events.events()[0], "member_added", &["role"]);

    let pid = c
        .client
        .propose(&c.coordinator, &Action::RemoveMember(member));
    c.client.approve(&c.approver, &pid);
    let events = c.env.events().all().filter_by_contract(&addr);
    let (name, fields) = shape(&events.events()[0]);
    assert_eq!(name, "member_removed");
    assert!(fields.is_empty());

    let pid = c
        .client
        .propose(&c.coordinator, &Action::Upgrade(id(&c.env, 77)));
    c.client.reject(&c.approver, &pid);
    let events = c.env.events().all().filter_by_contract(&addr);
    assert_shape(&events.events()[0], "proposal_rejected", &["rejected_by"]);
}

#[test]
fn proposal_id_exhaustion_does_not_wrap_or_create_a_proposal() {
    let c = setup();
    c.env.as_contract(&c.client.address, || {
        c.env
            .storage()
            .instance()
            .set(&crate::storage::DataKey::NextId, &u64::MAX);
    });

    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &Action::Upgrade(id(&c.env, 90))),
        Err(Ok(Error::InvalidState))
    );

    c.env.as_contract(&c.client.address, || {
        assert_eq!(
            c.env
                .storage()
                .instance()
                .get::<_, u64>(&crate::storage::DataKey::NextId),
            Some(u64::MAX)
        );
    });
    assert!(c.client.proposal(&u64::MAX).is_none());
}

#[test]
fn checked_spend_arithmetic_rejects_overflow_without_wrapping_the_budget() {
    let c = setup();
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("COP"), i128::MAX),
    );

    pass(
        &c,
        &expense(&c, funder_a(&c.env), i128::MAX, id(&c.env, 60)),
    );
    let line = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    assert_eq!(line.budget, i128::MAX);
    assert_eq!(line.paid, i128::MAX);

    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &expense(&c, funder_a(&c.env), 1, id(&c.env, 61)),
        ),
        Err(Ok(Error::InvalidAmount))
    );
    let unchanged = c
        .client
        .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
        .unwrap();
    assert_eq!(unchanged.paid, i128::MAX);
}

#[test]
fn funding_overflow_does_not_transfer_tokens_or_change_recorded_funds() {
    let c = setup();
    let key = crate::types::FundKey {
        project: project(&c.env),
        source: funder_a(&c.env),
    };
    c.env.as_contract(&c.client.address, || {
        c.env
            .storage()
            .persistent()
            .set(&crate::storage::DataKey::Funds(key.clone()), &i128::MAX);
    });

    let funder_balance = c.token.balance(&c.funder);
    let treasury_balance = c.token.balance(&c.client.address);

    assert_eq!(
        c.client
            .try_fund(&c.funder, &project(&c.env), &funder_a(&c.env), &1,),
        Err(Ok(Error::InvalidAmount))
    );

    assert_eq!(c.token.balance(&c.funder), funder_balance);
    assert_eq!(c.token.balance(&c.client.address), treasury_balance);
    assert_eq!(
        c.client.funds(&project(&c.env), &funder_a(&c.env)),
        i128::MAX
    );
}

#[test]
fn pending_expense_is_revalidated_against_reduced_budget() {
    let c = setup();
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("COP"), 100_0000000),
    );

    let receipt = id(&c.env, 92);
    let pending = c.client.propose(
        &c.coordinator,
        &expense(&c, funder_a(&c.env), 80_0000000, receipt.clone()),
    );

    // A separately approved budget change makes the pending expense invalid.
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("COP"), 50_0000000),
    );

    assert_eq!(
        c.client.try_approve(&c.approver, &pending),
        Err(Ok(Error::BudgetExceeded))
    );
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Pending,
        "failed revalidation must leave the proposal pending"
    );
    assert_eq!(c.client.receipt_use(&receipt), None);
    assert_eq!(
        c.client
            .line(&project(&c.env), &food(&c.env), &funder_a(&c.env))
            .unwrap()
            .paid,
        0
    );
}

#[test]
fn pending_payment_is_revalidated_against_reduced_budget() {
    let c = setup();
    usdc_line(&c);

    let receipt = id(&c.env, 93);
    let pending = c.client.propose(
        &c.coordinator,
        &pay(&c, funder_a(&c.env), 800_0000000, receipt.clone()),
    );

    // A separately approved budget change makes the pending payment invalid.
    pass(
        &c,
        &budget(&c, funder_a(&c.env), symbol_short!("USDC"), 500_0000000),
    );

    let supplier_balance = c.token.balance(&c.supplier);
    let treasury_balance = c.token.balance(&c.client.address);
    let source_funds = c.client.funds(&project(&c.env), &funder_a(&c.env));

    assert_eq!(
        c.client.try_approve(&c.approver, &pending),
        Err(Ok(Error::BudgetExceeded))
    );
    assert_eq!(
        c.client.proposal(&pending).unwrap().status,
        ProposalStatus::Pending,
        "failed revalidation must leave the proposal pending"
    );
    assert_eq!(c.client.receipt_use(&receipt), None);
    assert_eq!(c.token.balance(&c.supplier), supplier_balance);
    assert_eq!(c.token.balance(&c.client.address), treasury_balance);
    assert_eq!(
        c.client.funds(&project(&c.env), &funder_a(&c.env)),
        source_funds
    );
}

#[test]
fn reading_line_funds_proposal_and_receipt_refreshes_ttl() {
    use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};
    use soroban_sdk::testutils::Ledger as _;

    let c = setup();
    let src = funder_a(&c.env);
    let receipt = id(&c.env, 120);
    c.client
        .fund(&c.funder, &project(&c.env), &src, &500_0000000);
    pass(
        &c,
        &budget(&c, src.clone(), symbol_short!("USDC"), 500_0000000),
    );
    let pay_id = pass(&c, &pay(&c, src.clone(), 100_0000000, receipt.clone()));

    c.env
        .ledger()
        .set_sequence_number(truway_common::ttl::BUMP_TO - truway_common::ttl::BUMP_THRESHOLD + 1);

    assert!(c
        .client
        .line(&project(&c.env), &food(&c.env), &src)
        .is_some());
    assert_eq!(c.client.funds(&project(&c.env), &src), 400_0000000);
    assert_eq!(c.client.receipt_use(&receipt), Some(pay_id));
    assert!(c.client.proposal(&pay_id).is_some());

    c.env.as_contract(&c.client.address, || {
        let line_k = crate::storage::DataKey::Line(crate::types::LineKey {
            project: project(&c.env),
            line: food(&c.env),
            source: src.clone(),
        });
        let fund_k = crate::storage::DataKey::Funds(crate::types::FundKey {
            project: project(&c.env),
            source: src.clone(),
        });
        let receipt_k = crate::storage::DataKey::Receipt(receipt.clone());
        let prop_k = crate::storage::DataKey::Proposal(pay_id);

        assert!(
            c.env.storage().persistent().get_ttl(&line_k) >= truway_common::ttl::BUMP_THRESHOLD
        );
        assert!(
            c.env.storage().persistent().get_ttl(&fund_k) >= truway_common::ttl::BUMP_THRESHOLD
        );
        assert!(
            c.env.storage().persistent().get_ttl(&receipt_k) >= truway_common::ttl::BUMP_THRESHOLD
        );
        assert!(
            c.env.storage().persistent().get_ttl(&prop_k) >= truway_common::ttl::BUMP_THRESHOLD
        );
        assert!(c.env.storage().instance().get_ttl() >= truway_common::ttl::BUMP_THRESHOLD);
    });
}

#[test]
fn budget_can_drop_to_exact_paid_amount_and_blocks_further_spend() {
    let c = setup();
    let src = funder_a(&c.env);
    pass(
        &c,
        &budget(&c, src.clone(), symbol_short!("COP"), 500_0000000),
    );
    pass(&c, &expense(&c, src.clone(), 200_0000000, id(&c.env, 121)));

    // Lowering the budget to the exact amount already paid must succeed.
    pass(
        &c,
        &budget(&c, src.clone(), symbol_short!("COP"), 200_0000000),
    );
    let line = c
        .client
        .line(&project(&c.env), &food(&c.env), &src)
        .unwrap();
    assert_eq!(line.budget, 200_0000000);
    assert_eq!(line.paid, 200_0000000);

    // Lowering by 1 stroop below paid fails with BudgetBelowPaid.
    assert_eq!(
        c.client.try_propose(
            &c.coordinator,
            &budget(&c, src.clone(), symbol_short!("COP"), 199_9999999),
        ),
        Err(Ok(Error::BudgetBelowPaid))
    );

    // Any additional expense on the fully utilized line fails with BudgetExceeded.
    assert_eq!(
        c.client
            .try_propose(&c.coordinator, &expense(&c, src, 1, id(&c.env, 122)),),
        Err(Ok(Error::BudgetExceeded))
    );
}

#[test]
fn rejecting_decided_proposals_returns_invalid_state() {
    let c = setup();
    let src = funder_a(&c.env);
    let executed_id = pass(
        &c,
        &budget(&c, src.clone(), symbol_short!("COP"), 100_0000000),
    );
    assert_eq!(
        c.client.try_reject(&c.approver, &executed_id),
        Err(Ok(Error::InvalidState))
    );

    let rejected_id = c.client.propose(
        &c.coordinator,
        &expense(&c, src, 50_0000000, id(&c.env, 123)),
    );
    c.client.reject(&c.approver, &rejected_id);
    assert_eq!(
        c.client.try_reject(&c.coordinator, &rejected_id),
        Err(Ok(Error::InvalidState))
    );
}
