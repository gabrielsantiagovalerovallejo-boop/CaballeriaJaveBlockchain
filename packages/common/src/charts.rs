//! Proof of Spend (`proof-of-spend/1`) chart-of-accounts registry constants.
//!
//! Mirrors the published chart registry in `docs/proof-of-spend.md` (section 8)
//! so contracts and tests share a single authoritative list of chart codes.

use soroban_sdk::{Env, Symbol};

/// Colombia, Plan Único de Cuentas.
pub const CO_PUC: &str = "CO_PUC";
/// Colombia, public sector Catálogo General de Cuentas (reserved).
pub const CO_CGN: &str = "CO_CGN";
/// Peru, Plan Contable General Empresarial.
pub const PE_PCGE: &str = "PE_PCGE";
/// Mexico, código agrupador del SAT.
pub const MX_SAT: &str = "MX_SAT";
/// Brazil, plano de contas referencial.
pub const BR_SPED: &str = "BR_SPED";
/// El Salvador, entity chart under IFRS for SMEs.
pub const SV_NIIF: &str = "SV_NIIF";
/// Generic IFRS classification.
pub const IFRS: &str = "IFRS";

/// All chart codes defined in the Proof of Spend Draft 2 registry.
pub const REGISTERED_CHARTS: [&str; 7] = [CO_PUC, CO_CGN, PE_PCGE, MX_SAT, BR_SPED, SV_NIIF, IFRS];

/// Returns `true` if `chart` matches one of the published `proof-of-spend/1`
/// chart-of-accounts codes.
pub fn is_registered_chart(env: &Env, chart: &Symbol) -> bool {
    REGISTERED_CHARTS
        .iter()
        .any(|code| Symbol::new(env, code) == *chart)
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::symbol_short;

    #[test]
    fn recognizes_all_registered_proof_of_spend_charts() {
        let env = Env::default();
        for code in REGISTERED_CHARTS {
            assert!(
                is_registered_chart(&env, &Symbol::new(&env, code)),
                "expected {code} to be recognized"
            );
        }
    }

    #[test]
    fn rejects_unregistered_or_mismatched_case_charts() {
        let env = Env::default();
        assert!(!is_registered_chart(&env, &symbol_short!("UNKNOWN")));
        assert!(!is_registered_chart(&env, &Symbol::new(&env, "co_puc")));
        assert!(!is_registered_chart(&env, &Symbol::new(&env, "US_GAAP")));
    }
}
