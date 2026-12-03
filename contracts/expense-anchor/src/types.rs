use soroban_sdk::{contracttype, Address, Bytes, Symbol};

#[contracttype]
#[derive(Clone)]
pub struct AnchoredExpense {
    pub expense_id: Symbol,
    pub project_id: Symbol,
    pub submitted_by: Address,
    pub amount_xlm: i128,
    pub receipt_hash: Bytes, // SHA-256 of the receipt file
    pub anchored_at: u64,
}
