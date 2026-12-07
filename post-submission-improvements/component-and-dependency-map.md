# Component responsibility and dependency map

## Componentes

| Componente | Responsabilidad | Dependencias documentadas |
|---|---|---|
| `kyc-registry` | Estado KYC/KYB, vencimiento, revocación, verificadores y eventos. | Soroban y tipos compartidos de `packages/common`. |
| `budget-treasury` | Contabilidad Proof of Spend y control de fondeo. | Token configurado e interfaz compartida del registro. |
| `packages/common` | Tipos compartidos, interfaz del registro y política TTL. | SDK y tipos Soroban del workspace. |
| Ejemplos SEP-10/SEP-12 | Interacción CLI con anchors y lectura/atestación revisada. | Anchor externo, SEP-10/SEP-12, variables de entorno y Stellar. |
| Demo web | Consulta pública de estado y transacciones históricas. | Stellar SDK CDN, Horizon y Soroban RPC de Testnet. |
| Herramientas de auditoría | Lectura, indexación, validación y reportes de eventos. | RPC, formatos de eventos y archivos de evidencia. |

## Límites entre componentes

- Los contratos no realizan llamadas HTTP a anchors.
- La asociación entre customer SEP-12 y dirección Stellar requiere revisión humana externa.
- La demo web no ejecuta operaciones de escritura.
- La plataforma externa puede preparar y presentar transacciones, pero no se convierte por ello en miembro de la tesorería.
- Los lectores públicos pueden consultar eventos y estado sin tener rol de miembro.

## Dependencias externas

Las URLs de red y valores de configuración deben consultarse en los manifiestos y archivos de entorno de ejemplo. No se copian secretos ni valores privados en esta guía.

Fuente primaria: [arquitectura](../docs/architecture.md).
