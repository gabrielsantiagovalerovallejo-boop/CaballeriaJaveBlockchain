# Data integrity, provenance and reconciliation

## Fuentes de datos

| Dato | Fuente primaria |
|---|---|
| Contrato activo, ID y hash WASM | [Manifiesto de red](../deployments/testnet.json) |
| Estado KYC/KYB actual | Lectura de `kyc-registry` en Stellar Testnet |
| Cambios históricos de KYC/KYB | Eventos del contrato y transacciones correspondientes |
| Presupuestos, gastos y pagos | Estado y eventos de `budget-treasury` |
| Expediente de identidad | Anchor SEP-12 y sistema externo autorizado |
| Interfaz pública | Demo web de solo lectura |

## Reconciliación

1. Identificar la red, contrato y rango de ledger.
2. Consultar el estado actual directamente en el contrato.
3. Obtener los eventos disponibles y decodificarlos conforme al esquema declarado.
4. Comparar eventos con transacciones y estado actual.
5. Verificar documentos de soporte mediante SHA-256 cuando corresponda.
6. Registrar discrepancias, intervalos faltantes y limitaciones de retención.

## Integridad no equivale a veracidad

La blockchain puede conservar de forma verificable qué dirección registró una decisión y cuándo. No demuestra por sí sola que el expediente externo sea auténtico, que una organización exista legalmente o que un gasto fuera de la cadena haya ocurrido.

## Identificadores y duplicados

Los identificadores de proyecto, línea y fuente tienen reglas específicas en Proof of Spend. Para conocer formatos y validaciones se debe consultar el estándar y los tipos implementados. No se establece aquí una nueva política de unicidad ni un algoritmo de deduplicación.
