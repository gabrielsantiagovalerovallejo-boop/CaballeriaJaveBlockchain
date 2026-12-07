# Technical decision records

Este documento resume decisiones observables y remite a sus registros de decisión completos. No sustituye los ADR existentes.

## Decisiones documentadas

| Decisión | Motivo y consecuencia | Fuente |
|---|---|---|
| Separar identidad externa y decisión on-chain | El registro conserva dirección Stellar, tipo, estado y vencimiento; customer IDs, JWT y documentos permanecen fuera de la cadena. | [ADR 0004](../docs/adr/0004-kyc-kyb-verification-registry.md) |
| Separar KYC y KYB | Una dirección puede tener decisiones independientes para persona donante y organización receptora. | [KYC registry](../contracts/kyc-registry/README.md) |
| Usar expiración por ledger | Una aprobación solo es vigente si su ledger de expiración es mayor que el ledger actual. | [ADR 0004](../docs/adr/0004-kyc-kyb-verification-registry.md) |
| Verificar el par en una consulta | La tesorería consulta KYC del donante y KYB de la fundación configurada mediante `is_pair_verified`. | [Arquitectura](../docs/architecture.md) |
| Mantener la demo en solo lectura | La página pública consulta el registro y la evidencia, pero no firma ni transmite transacciones. | [Demo](../docs/web-demo.md) |
| Usar eventos como evidencia auditable | Las decisiones y operaciones emiten eventos; la retención histórica duradera requiere indexación externa. | [Eventos](../docs/events.md) |

## Principios para futuras decisiones

1. Toda decisión que cambie interfaces, almacenamiento, permisos o límites de confianza debe registrarse en un ADR.
2. Separar hechos implementados, decisiones aceptadas y propuestas futuras.
3. No presentar una integración conceptual como integración desplegada.
4. Conservar compatibilidad de claves de almacenamiento al evolucionar contratos desplegados.
5. Evaluar privacidad, recuperabilidad y verificabilidad antes de añadir datos a la cadena.

## Alcance

Los ADR aceptados del repositorio son la fuente de autoridad sobre decisiones formales. Este resumen no crea nuevas decisiones de arquitectura.
