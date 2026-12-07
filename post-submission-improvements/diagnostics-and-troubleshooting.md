# Diagnostics and troubleshooting

## Demo web

| Síntoma | Comprobación |
|---|---|
| La página no carga datos | Revisar conectividad, CDN de Stellar SDK y disponibilidad de endpoints públicos Testnet. |
| La lectura parece antigua | Revisar el ledger consultado, hora de lectura y antigüedad mostrada. |
| Una transacción no aparece | Contrastar el hash, red y resultado en Stellar Expert. |
| Una dirección aparece sin aprobación | Consultar estado KYC/KYB y expiración; ausencia de aprobación no identifica por sí sola la causa. |

## Consultas de contratos

- Confirmar que el contrato ID corresponde a la red y al manifiesto correcto.
- Revisar el ledger actual al interpretar una expiración.
- Diferenciar `Unverified`, `Rejected`, `Revoked` y `Approved` vencido.
- Para errores de fondeo, revisar el KYC del donante y el KYB de la fundación configurada.
- No confundir transferencias directas de tokens con asignaciones contables creadas por `fund`.

## SEP-10 / SEP-12

- Confirmar endpoint del anchor y tipo de verificación.
- Usar tokens de vida limitada y no imprimirlos en logs.
- Tratar `PROCESSING` y `NEEDS_INFO` como estados no aprobados.
- Confirmar el vínculo de expediente y dirección mediante revisión humana.

## Evidencia histórica

RPC puede tener retención limitada de eventos. Si una consulta histórica no devuelve todos los eventos, utilizar el indexador y las evidencias conservadas. No interpretar una respuesta incompleta como ausencia de una operación.

Referencias: [demo](../docs/web-demo.md), [operations](../docs/kyc-kyb-operations.md) y [examples](../examples/README.md).
