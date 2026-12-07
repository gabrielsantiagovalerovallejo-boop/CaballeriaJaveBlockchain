# Contract interface reference

Este inventario resume las interfaces públicas descritas por los README de los contratos. Para firmas, tipos exactos y comportamiento actualizado, consultar el código fuente y los README de cada contrato.

## kyc-registry

| Función | Propósito |
|---|---|
| `__constructor(verifier)` | Establece el verificador primario durante el despliegue. |
| `propose_primary_verifier` | Propone un sucesor del verificador primario. |
| `accept_primary_verifier` | Permite que el sucesor propuesto acepte la transferencia. |
| `cancel_primary_verifier_transfer` | Cancela una transferencia pendiente por el primario actual. |
| `grant_verifier` / `revoke_verifier` | Administra delegados. |
| `is_verifier` | Consulta si una dirección puede actualizar decisiones. |
| `set_status` | Registra o actualiza una decisión KYC/KYB. |
| `get_verification` | Lee estado y expiración. |
| `has_record` | Comprueba una pareja exacta estado/expiración almacenada. |
| `is_verified` | Comprueba aprobación vigente para un sujeto y tipo. |
| `is_pair_verified` | Comprueba KYC del donante y KYB de la fundación en una invocación. |

Los tipos KYC y KYB son independientes. Los estados documentados son `Unverified`, `Approved`, `Rejected` y `Revoked`. La aprobación requiere una expiración futura respecto al ledger actual.

## budget-treasury

| Función | Propósito |
|---|---|
| `__constructor` | Configura administradores, activo, registro KYC y fundación. |
| `fund` | Registra fondeo contable después de verificar el par KYC/KYB. |
| `propose` | Propone acciones presupuestales, de gasto, pago, membresía o upgrade. |
| `approve` | Aprueba y ejecuta una propuesta elegible. |
| `reject` | Rechaza una propuesta pendiente o retira la propuesta propia. |
| Funciones de lectura | Consultan líneas, fondos, recibos, propuestas, roles, miembros y activo. |

La tabla de funciones detallada y reglas de error están en [budget-treasury README](../contracts/budget-treasury/README.md).

## Compatibilidad

La tesorería consulta la interfaz compartida `KycRegistryInterface` de `packages/common`. Su constructor comprueba la interfaz del registro configurado. El registro y la dirección de fundación quedan fijados al desplegar la tesorería.

## No inferir

Este documento no constituye ABI generado ni reemplaza los tipos Rust, bindings TypeScript o interfaces compiladas. No deben inferirse parámetros omitidos a partir de nombres abreviados.
