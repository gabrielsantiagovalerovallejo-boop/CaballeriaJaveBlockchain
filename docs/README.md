# Documentación de PACTO

**PACTO** es la solución de **Juanda y Santi** al reto **KYC/KYB** de Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar. Esta documentación está organizada para que un evaluador, desarrollador u operador pueda comprender primero el propósito de la solución y después verificar su implementación.

- **[Demo PACTO en producción](https://caballeriajaveblockchain-santimaxx.vercel.app)**
- **[Guía de entrega](../SUBMISSION.md)**
- **[README principal](../README.md)**

## Empezar aquí

| Orden | Documento | Para qué sirve |
|---|---|---|
| 1 | [Visión integral de PACTO](pacto-project-overview.md) | Problema, propuesta de valor, actores, arquitectura, recorrido funcional, componentes y límites. |
| 2 | [Introducción Legacy Ledger](legacy-ledger-introduction.md) | Contexto del reto, track KYC/KYB y caso de impacto social. |
| 3 | [Pitch KYC/KYB](pitch-kyc-kyb.md) | Explicación breve y guion de presentación. |
| 4 | [Demo web](web-demo.md) | Qué hace la demo pública, cómo probarla y cómo ejecutarla localmente. |
| 5 | [Implementación KYC/KYB](kyc-kyb.md) | Detalles de SEP-10, SEP-12, registro, atestación y revocación. |
| 6 | [Matriz de evaluación](kyc-kyb-evaluation-matrix.md) | Relación entre criterios, código, evidencia y trabajo pendiente. |

## Arquitectura y especificaciones

| Documento | Contenido |
|---|---|
| [Arquitectura](architecture.md) | Componentes, límites de confianza e integración de la tesorería. |
| [Proof of Spend](proof-of-spend.md) | Modelo de eventos y reglas de trazabilidad presupuestal. |
| [Eventos](events.md) | Eventos emitidos por los contratos. |
| [Almacenamiento y TTL](storage-and-ttl.md) | Estructuras de almacenamiento y política de expiración. |
| [Especificación de verificación](verification-spec.md) | Cómo inspeccionar registros sin permisos especiales. |
| [ADRs](adr/) | Decisiones arquitectónicas y evolución del modelo de confianza. |

## Operación, privacidad y auditoría

| Documento | Contenido |
|---|---|
| [Operaciones KYC/KYB](kyc-kyb-operations.md) | Intake, revisión, vínculo de identidad, decisión, vigencia y revocación. |
| [Modelo de amenazas](kyc-kyb-threat-model.md) | Límites de confianza y escenarios de abuso. |
| [Controles de confianza](kyc-kyb-trust-controls.md) | Responsabilidades de donantes, organizaciones y verificadores. |
| [Protección de datos](kyc-kyb-data-protection-standard.md) | Tratamiento de datos personales fuera de la cadena. |
| [Reconciliación](kyc-kyb-reconciliation-checklist.md) | Comprobación periódica de estados, permisos y evidencias. |
| [Auditoría de donantes](donor-auditing.md) | Inspección independiente de fondos, gastos y soportes. |
| [Herramientas CLI](cli-tools.md) | Consultas, reportes y herramientas de verificación. |
| [Revisiones internas](../audits/README.md) | Hallazgos internos; no equivalen a auditorías independientes. |

## Contratos y herramientas

- [Contrato `kyc-registry`](../contracts/kyc-registry/README.md): estados KYC/KYB, expiración, revocación, verificadores y eventos.
- [Contrato `budget-treasury`](../contracts/budget-treasury/README.md): Proof of Spend y control KYC/KYB en `fund`.
- [Aplicación web PACTO](../web/README.md): interfaz, archivos y configuración de Vercel.
- [Ejemplos SEP-10 / SEP-12 y CLIs](../examples/README.md).
- [Bindings TypeScript](../bindings/README.md).
- [Manifiestos de despliegue](../deployments/README.md).

## Referencias externas

La documentación del ecosistema y de Truway complementa, pero no sustituye, la descripción del comportamiento implementado en este repositorio: [Truway Docs](https://truway.gitbook.io/docs), [Stellar Developers](https://developers.stellar.org/docs) y [Stellar Protocols](https://github.com/stellar/stellar-protocol).

## Licencia

El código y la documentación se distribuyen bajo [Apache License 2.0](../LICENSE).
