# Security boundaries and trust assumptions

## Activos que requieren protección

- Claves de verificadores y firmantes.
- Tokens SEP-10 y credenciales de proveedores.
- Expedientes KYC/KYB y documentos de identidad.
- Integridad de decisiones y vencimientos del registro.
- Configuración de contrato, fundación, activo y administradores.
- Evidencia y referencias documentales de gastos y pagos.

## Fronteras de confianza

| Frontera | Qué puede comprobarse | Qué no queda demostrado |
|---|---|---|
| SEP-10 ↔ cuenta Stellar | Control de la cuenta mediante challenge firmado y token del anchor. | Identidad civil o representación legal. |
| SEP-12 ↔ expediente | Estado informado por el proveedor. | Que el expediente esté vinculado correctamente a una dirección sin revisión externa. |
| Verificador ↔ registro | La dirección autorizada firmó una actualización. | Que la decisión humana subyacente sea correcta. |
| Registro ↔ tesorería | La tesorería consulta el par KYC/KYB en un snapshot. | Que una transferencia directa de tokens haya pasado por `fund`. |
| Evento ↔ documento | Coincidencia de hash cuando se verifica el archivo. | Autenticidad material del documento o que el gasto físico ocurrió. |

## Límites técnicos

La puerta KYC/KYB protege la función contable `fund`, no es un firewall universal de tokens. La revocación actualiza el estado activo pero no borra eventos anteriores. Los contratos se ejecutan en Testnet y las revisiones listadas son internas, no auditorías independientes.

## Mitigaciones existentes y límites

Las medidas implementadas deben consultarse en [trust controls](../docs/kyc-kyb-trust-controls.md), [threat model](../docs/kyc-kyb-threat-model.md), [SECURITY.md](../SECURITY.md) y las revisiones de [audits](../audits/README.md). Esta guía no afirma que todos los riesgos estén mitigados.
