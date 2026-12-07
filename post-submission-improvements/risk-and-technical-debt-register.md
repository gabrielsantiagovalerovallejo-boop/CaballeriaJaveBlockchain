# Risk and technical debt register

| ID | Área | Riesgo o pendiente | Estado / referencia |
|---|---|---|---|
| R-01 | Procedencia | Builds Testnet activos marcados `build_verified: false`. | Manifiesto y entrega. |
| R-02 | Identidad | Vínculo expediente SEP-12 ↔ dirección requiere revisión humana. | Límite vigente. |
| R-03 | Fondeo | Las pruebas citadas de `fund` son simulaciones, no broadcast. | Limitación de evidencia. |
| R-04 | Seguridad | Revisiones publicadas son internas, no independientes. | Auditoría externa pendiente antes de Mainnet. |
| R-05 | Tokens | Transferencias directas no pasan por la puerta `fund`. | Límite arquitectónico. |
| R-06 | Historia | RPC tiene retención limitada de eventos. | Requiere indexador para historia duradera. |
| R-07 | Gobernanza | La revisión interna de tesorería identifica pendientes BT-07 a BT-09. | Consultar informe original. |
| R-08 | Registro | La revisión interna del registro identifica KR-01 y KR-02. | Consultar informe original. |
| R-09 | Privacidad | La operación real requiere política y responsables externos. | Requiere definición organizacional. |
| R-10 | Mainnet | Requiere evaluación de claves, releases, auditoría y recuperación. | No desplegado. |

Cada elemento necesita propietario, severidad, fecha objetivo y evidencia de resolución antes de considerarse cerrado. No se inventan esos datos aquí.

Fuentes: [audits](../audits/README.md), [architecture](../docs/architecture.md), [submission](../SUBMISSION.md) y [testnet manifest](../deployments/testnet.json).
