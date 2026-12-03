//! Shared `#![no_std]` validation primitives for Soroban contracts.
//!
//! Centralizes receipt-hash and checked-amount guards so every contract in the
//! workspace enforces identical arithmetic and cryptographic-digest invariants.

use soroban_sdk::{Bytes, BytesN};

/// Byte length of a SHA-256 digest (`BytesN<32>`).
pub const SHA256_LEN: u32 = 32;

/// Returns `true` if `hash` consists solely of 32 zero bytes.
pub fn is_zero_bytes32(hash: &BytesN<32>) -> bool {
    hash.to_array() == [0u8; 32]
}

/// Returns `true` if `hash` is a non-zero 32-byte digest.
pub fn is_non_zero_bytes32(hash: &BytesN<32>) -> bool {
    !is_zero_bytes32(hash)
}

/// Returns `true` if `bytes` has exact SHA-256 length (32 bytes) and is not all zero.
pub fn is_valid_sha256_bytes(bytes: &Bytes) -> bool {
    if bytes.len() != SHA256_LEN {
        return false;
    }
    let mut non_zero = false;
    for b in bytes.iter() {
        if b != 0 {
            non_zero = true;
            break;
        }
    }
    non_zero
}

/// Returns `true` for strictly positive fixed-point amounts (`> 0`).
pub const fn is_positive_amount(amount: i128) -> bool {
    amount > 0
}

/// Returns `true` for non-negative fixed-point amounts (`>= 0`).
pub const fn is_non_negative_amount(amount: i128) -> bool {
    amount >= 0
}

/// Adds two non-negative amounts without overflowing `i128`.
pub fn checked_add_amount(lhs: i128, rhs: i128) -> Option<i128> {
    if lhs < 0 || rhs < 0 {
        return None;
    }
    lhs.checked_add(rhs)
}

/// Subtracts `rhs` from `lhs`, returning `None` if either operand is negative,
/// if subtraction underflows, or if `rhs > lhs`.
pub fn checked_sub_amount(lhs: i128, rhs: i128) -> Option<i128> {
    if lhs < 0 || rhs < 0 || rhs > lhs {
        return None;
    }
    lhs.checked_sub(rhs)
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn bytes32_zero_and_non_zero_detection() {
        let env = Env::default();
        let zero = BytesN::from_array(&env, &[0u8; 32]);
        let mut non_zero_arr = [0u8; 32];
        non_zero_arr[31] = 1;
        let non_zero = BytesN::from_array(&env, &non_zero_arr);

        assert!(is_zero_bytes32(&zero));
        assert!(!is_non_zero_bytes32(&zero));
        assert!(!is_zero_bytes32(&non_zero));
        assert!(is_non_zero_bytes32(&non_zero));
    }

    #[test]
    fn sha256_bytes_validation_checks_length_and_non_zero() {
        let env = Env::default();
        assert!(!is_valid_sha256_bytes(&Bytes::from_array(&env, &[0u8; 32])));
        assert!(!is_valid_sha256_bytes(&Bytes::from_array(&env, &[1u8; 31])));
        assert!(!is_valid_sha256_bytes(&Bytes::from_array(&env, &[1u8; 33])));
        assert!(is_valid_sha256_bytes(&Bytes::from_array(&env, &[0xAB; 32])));
    }

    #[test]
    fn amount_predicates_and_checked_arithmetic() {
        assert!(is_positive_amount(1));
        assert!(!is_positive_amount(0));
        assert!(!is_positive_amount(-1));

        assert!(is_non_negative_amount(0));
        assert!(is_non_negative_amount(42));
        assert!(!is_non_negative_amount(-1));

        assert_eq!(checked_add_amount(100, 250), Some(350));
        assert_eq!(checked_add_amount(i128::MAX, 1), None);
        assert_eq!(checked_add_amount(-1, 10), None);
        assert_eq!(checked_add_amount(10, -1), None);

        assert_eq!(checked_sub_amount(250, 100), Some(150));
        assert_eq!(checked_sub_amount(100, 100), Some(0));
        assert_eq!(checked_sub_amount(99, 100), None);
        assert_eq!(checked_sub_amount(-5, 1), None);
        assert_eq!(checked_sub_amount(5, -1), None);
    }
}
