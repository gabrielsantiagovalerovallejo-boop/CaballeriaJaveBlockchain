# Evaluation and requirements traceability

| Necesidad | Capacidad PACTO | Evidencia |
|---|---|---|
| Verificar al donante | Registro KYC por dirección | Contrato `kyc-registry` y transacción de aprobación KYC. |
| Verificar a la organización | Registro KYB independiente | Contrato `kyc-registry` y transacción de aprobación KYB. |
| Evitar fondeo contable sin ambas verificaciones | `fund` consulta `is_pair_verified` | Código de `budget-treasury`; pruebas/simulaciones documentadas. |
| Retirar una aprobación | Estado `Revoked` y evento | Transacciones históricas de revocación. |
| Consultar el estado públicamente | Demo web de solo lectura | Demo desplegada y README web. |
| Auditar decisiones | Eventos y transacciones Stellar | Stellar Expert y herramientas de auditoría. |

## Actores

Donante, fundación, verificador, operador/miembro de tesorería, aprobador y evaluador/auditor. Cada uno tiene permisos y responsabilidades descritos en [arquitectura](../docs/architecture.md).

La matriz de evaluación oficial sigue siendo [kyc-kyb-evaluation-matrix.md](../docs/kyc-kyb-evaluation-matrix.md). Este documento es un mapa de navegación, no una puntuación ni una afirmación de cumplimiento de rúbrica.
