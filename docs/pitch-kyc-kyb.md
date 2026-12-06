# Truway · Proof of Spend con verificación KYC/KYB en Stellar

**Trazabilidad del presupuesto de principio a fin; confianza verificable antes de fondear.**

## Pitch de 30 segundos

Truway busca que cada peso de un presupuesto pueda explicarse: de qué fuente llegó, a qué proyecto y rubro fue asignado, quién aprobó el gasto y qué soporte respalda el registro. Lo implementamos con Proof of Spend, un modelo abierto de ejecución presupuestal sobre Stellar. La tesorería incorpora además un control KYC/KYB: antes de registrar un fondeo, verifica que el donante tenga KYC aprobado y vigente y que la fundación configurada tenga KYB aprobado y vigente. Los datos personales permanecen fuera de la cadena; las decisiones y los movimientos contables quedan sujetos a reglas verificables.

## El problema y la solución

- **Problema:** financiadores y organizaciones necesitan seguir el uso de los recursos, pero soportes, aprobaciones y conciliaciones suelen estar repartidos entre sistemas y documentos difíciles de auditar.
- **Solución principal — Proof of Spend:** `budget-treasury` registra presupuestos por proyecto, rubro y fuente de financiación; propuestas, aprobaciones de dos miembros, gastos, pagos y hashes de soportes documentales.
- **Control complementario — KYC/KYB:** `kyc-registry` mantiene estados independientes de KYC del donante y KYB de la fundación. La operación `fund` exige que ambas verificaciones estén aprobadas y vigentes.
- **Transparencia:** los eventos y estados relevantes se consultan en Stellar. Los documentos, identificadores SEP-12, JWT y datos personales permanecen fuera de la cadena.

## Cómo funciona

1. **Autenticación:** SEP-10 demuestra control de una cuenta Stellar ante un anchor y permite obtener una sesión autenticada. No demuestra por sí solo identidad legal.
2. **Verificación externa:** SEP-12 permite enviar o consultar el expediente KYC/KYB con el proveedor. En el ejercicio de Testnet se usaron perfiles ficticios y el anchor devolvió `ACCEPTED` para ambos.
3. **Decisión verificadora:** un verificador autorizado revisa el caso y registra el estado en `kyc-registry`, con tipo (`Kyc` o `Kyb`), vigencia y posibilidad de revocación. La asociación entre customer ID y dirección Stellar requiere revisión humana fuera de la cadena.
4. **Fondeo condicionado:** `budget-treasury` consulta `is_pair_verified` para el donante y la fundación fijada en el constructor. Si cualquiera de las dos aprobaciones no está activa, `fund` falla con `CounterpartyNotVerified` (error 18).
5. **Ejecución presupuestal:** después del fondeo, los miembros gestionan presupuestos, registran gastos y proponen pagos. Una persona propone y otra aprueba; el contrato valida roles, límites, fuentes y soportes.
6. **Auditoría:** financiadores y auditores pueden reconstruir el registro a partir del estado y los eventos, y contrastar el hash de un documento con el soporte que conservan fuera de la cadena.

## Qué está implementado

| Área | Implementación |
|---|---|
| Proof of Spend | Contrato `budget-treasury` con presupuestos por proyecto/rubro/fuente, propuestas, roles, aprobación por dos miembros, gastos, pagos, hash de soporte y eventos. |
| KYC/KYB | Contrato `kyc-registry` con estados separados `Kyc`/`Kyb`, expiración, revocación, verificador principal, delegados y eventos de decisión. |
| Integración Stellar | Contratos Soroban desplegados en Stellar Testnet; herramientas SEP-10/SEP-12, atestación revisada y consultas de solo lectura. |
| Demo web | Interfaz `web/index.html` que muestra KYC del donante, KYB de la fundación y el resultado de `is_pair_verified`. No firma ni envía transacciones. |
| Calidad | Pruebas Rust y Python, verificaciones del repositorio y workflows de CI/release. |

## Estado de la entrega en Testnet

La fuente de verdad para IDs, hashes y configuración es [`deployments/testnet.json`](../deployments/testnet.json). Al 6 de diciembre de 2026, el manifiesto identifica:

- `budget-treasury` v0.5.0: `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR`.
- `kyc-registry`: `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX`.
- La tesorería exige KYC del donante y KYB de la fundación indicada en el manifiesto.
- Ambos artefactos tienen `build_verified: false`: son builds locales de Testnet, sin atestación SEP-55.

La evidencia histórica KYC/KYB incluye aprobaciones, revocaciones y re-aprobaciones, además de simulaciones `fund` con `--send=no`. Esas simulaciones validan la regla del contrato, pero no son transferencias broadcast. El banner “Donación permitida” de la demo significa que las verificaciones consultadas están activas; no significa que se haya movido dinero.

## Privacidad y límites

- En Stellar se registra la dirección pública del sujeto, tipo de verificación, estado, expiración, verificador y eventos. Customer IDs, JWT, nombres y documentos permanecen fuera de la cadena.
- SEP-10 prueba control de cuenta, no identidad legal. El vínculo entre expediente SEP-12 y dirección debe revisarse fuera de la cadena.
- El control KYC/KYB protege la función `fund`; no intercepta transferencias directas de tokens enviadas al contrato.
- El hash identifica un archivo, pero no garantiza que sea auténtico ni demuestra por sí solo que un pago externo ocurrió.
- Es una demostración Testnet con datos ficticios; no es un servicio productivo ni un despliegue Mainnet.
- Los artefactos desplegados no tienen actualmente `build_verified: true`; se requiere un release verificable antes de presentarlos como builds atestiguados.

## Guion breve para la demo

1. Abre [`web/index.html`](../web/index.html) y explica las tarjetas KYC/KYB y el resultado conjunto.
2. Muestra cómo cambia la consulta si una verificación se revoca y vuelve a aprobarse en Testnet mediante un verificador autorizado.
3. Aclara que la página solo consulta el ledger; no ejecuta `fund`.
4. Separa el control de fondeo KYC/KYB de Proof of Spend: este último registra la ejecución del presupuesto una vez que los recursos están en la tesorería.

## Cierre

Proof of Spend hace auditable la ejecución del presupuesto; KYC/KYB añade una condición verificable para saber quién puede fondear la tesorería. La propuesta no consiste en publicar identidades, sino en hacer verificables las decisiones sin colocar datos personales en la cadena.