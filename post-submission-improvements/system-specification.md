# PACTO system specification overview

## Propósito

PACTO representa decisiones KYC del donante y KYB de la fundación en Stellar, y utiliza ambas como condición de autorización de la operación contable `fund` de la tesorería integrada.

## Actores y sistemas

Donante, fundación, anchor compatible con SEP-10/SEP-12, operador/revisor humano, verificador autorizado, contratos Soroban `kyc-registry` y `budget-treasury`, lectores públicos y demo web de solo lectura.

## Datos principales

| Concepto | Descripción |
|---|---|
| Subject address | Dirección Stellar asociada a la decisión. |
| Subject kind | Tipo independiente `Kyc` o `Kyb`. |
| Verification status | Estado de la decisión. |
| Expiry ledger | Ledger hasta el cual puede considerarse vigente. |
| Verifier | Dirección autorizada que firma la actualización. |
| Foundation subject | Dirección KYB configurada en la tesorería. |
| Registry contract | Dirección del contrato consultado por la tesorería. |

## Condición de fondeo

La tesorería llama a `is_pair_verified` con el donante autenticado y la fundación configurada. La condición solo se cumple si KYC y KYB están aprobados y vigentes en el mismo snapshot del registro.

No se almacena el expediente de identidad en el contrato. El contrato no consulta directamente al anchor. La puerta no intercepta transferencias directas de tokens.

Fuentes: [architecture](../docs/architecture.md), [Proof of Spend](../docs/proof-of-spend.md), [events](../docs/events.md) y [storage](../docs/storage-and-ttl.md).
