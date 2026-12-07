# PACTO — Visión integral del proyecto

**PACTO** es la solución de Juanda y Santi al reto KYC/KYB de la hackathon Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar. Este documento explica el proyecto de forma autónoma: por qué existe, quién participa, qué verifica, cómo funciona, qué componentes lo implementan y qué evidencia respalda la entrega.

- **Demo:** https://caballeriajaveblockchain-santimaxx.vercel.app
- **Repositorio:** https://github.com/santimaxx/CaballeriaJaveBlockchain
- **Red:** Stellar Testnet
- **Equipo:** Juanda y Santi

## 1. En una frase

PACTO convierte la verificación del donante (KYC) y de la organización receptora (KYB) en condiciones de confianza independientes, consultables y revocables sobre Stellar, para que una tesorería pueda comprobar ambas antes de aceptar su fondeo contable.

## 2. Necesidad y contexto

En una iniciativa de donaciones, la confianza debe ser bilateral. No basta con saber quién aporta: también importa que la organización que recibe y administra los recursos haya sido verificada. Además, una aprobación puede vencer o revocarse, por lo que el sistema que autoriza recursos necesita consultar un estado vigente y una decisión atribuible.

PACTO responde al track KYC/KYB de Legacy Ledger, en el contexto de impacto social presentado durante la hackathon alrededor de Fecolsure y el apoyo a veteranos heridos y sus familias en Nariño. La solución no pretende sustituir al proveedor de identidad ni a los revisores humanos: ofrece una capa verificable para registrar y consumir sus decisiones.

## 3. Actores y responsabilidades

| Actor | Responsabilidad |
|---|---|
| Donante | Sujeto del proceso KYC y potencial origen del fondeo. |
| Fundación / organización | Sujeto del proceso KYB y contraparte receptora configurada en la tesorería. |
| Anchor / proveedor | Gestiona el expediente externo y responde a las solicitudes SEP-12. |
| Verificador autorizado | Revisa el resultado, confirma el vínculo entre expediente y dirección Stellar y registra o revoca la decisión on-chain. |
| Tesorería | Consulta ambas verificaciones antes de aceptar `fund`. |
| Observador / evaluador | Consulta la demo, el contrato y las transacciones públicas para verificar el comportamiento. |

## 4. Arquitectura y flujo

```text
Donante / Fundación
       |
       v
Anchor / proveedor de identidad
       |  SEP-10: autenticación y control de cuenta Stellar
       |  SEP-12: creación/consulta del expediente KYC/KYB
       v
Revisión humana del caso y vínculo cuenta <-> expediente
       |
       v
Soroban: kyc-registry
       |  tipo KYC/KYB, estado, expiración, verificador
       |  consulta is_pair_verified(donante, fundación)
       v
Soroban: budget-treasury
       |  fund() exige ambas verificaciones activas
       v
Fondeo contable aceptado o rechazado
       |
       v
Proof of Spend: presupuesto, aprobaciones, gastos y pagos
```

### Paso a paso

1. **Descubrimiento del anchor:** las herramientas consultan la configuración SEP-1 para localizar el servicio KYC, con el fallback documentado a `TRANSFER_SERVER`.
2. **Autenticación SEP-10:** el usuario autentica una cuenta Stellar ante el anchor. La sesión JWT permite realizar solicitudes autenticadas. SEP-10 demuestra control de cuenta, no identidad legal.
3. **Expediente SEP-12:** se crean o consultan perfiles de donante y organización. En el recorrido histórico documentado se utilizaron perfiles ficticios y el proveedor devolvió `ACCEPTED` para ambos.
4. **Revisión y vinculación:** el verificador autorizado confirma el expediente y que corresponde a la dirección Stellar que se pretende registrar. Esta relación requiere revisión humana fuera de la cadena.
5. **Decisión en Soroban:** el verificador registra el estado en `kyc-registry` como KYC (`Kyc`) o KYB (`Kyb`), con expiración y atribución de la cuenta firmante. El registro admite aprobación, rechazo, revocación, delegados y rotación del verificador principal.
6. **Puerta de fondeo:** `budget-treasury` consulta `is_pair_verified` para el donante y la fundación configurada. Si cualquiera de las dos verificaciones no está aprobada y vigente, `fund` devuelve `CounterpartyNotVerified` (error 18).
7. **Rendición de cuentas:** tras un fondeo válido, la tesorería de referencia Proof of Spend estructura presupuestos, propuestas, aprobaciones, gastos, pagos y soportes documentales.
8. **Verificación pública:** la demo PACTO consulta el estado actual, muestra la condición conjunta y permite inspeccionar transacciones históricas.

## 5. Componentes implementados

### `kyc-registry`

Contrato Soroban que almacena decisiones por dirección Stellar y tipo de verificación. Mantiene KYC y KYB independientes, estado, expiración, permisos del verificador principal y delegados, eventos públicos y consultas como `get_verification`, `has_record`, `is_verified` e `is_pair_verified`.

### `budget-treasury`

Implementación de referencia Proof of Spend. La versión activa v0.5.0 está configurada con el registro KYC/KYB y una dirección de fundación. Su función contable `fund` exige KYC activo del donante y KYB activo de la fundación en una sola consulta al registro. La tesorería también administra líneas presupuestales, propuestas, aprobaciones de dos miembros, gastos, pagos y evidencia de soportes.

### Clientes SEP-10 / SEP-12 y herramientas

El repositorio contiene utilidades para descubrir el anchor, autenticar cuentas, crear/actualizar clientes, consultar estados, gestionar requisitos `NEEDS_INFO`, cargar evidencia binaria, preparar atestaciones revisadas y revocar verificaciones. La automatización disponible no elimina la responsabilidad humana de validar el expediente y la dirección.

### Demo web PACTO

Aplicación estática desplegada en Vercel. Consulta el registro de Testnet en modo de solo lectura, se actualiza cada 10 segundos, muestra reloj local/UTC y ledger, presenta KYC/KYB por separado, verifica seis transacciones históricas con decodificación XDR y permite probar direcciones públicas adicionales.

## 6. Privacidad y modelo de confianza

PACTO evita colocar expedientes personales en una blockchain pública. Customer IDs SEP-12, JWT, nombres, documentos y otra información personal permanecen fuera del ledger. En cadena se registran la dirección Stellar del sujeto, el tipo de verificación, el estado, la expiración, el verificador y los eventos correspondientes.

La transparencia on-chain tiene límites importantes:

- Una dirección y una firma prueban control de una cuenta, no la identidad civil de una persona.
- La relación entre customer ID SEP-12 y dirección Stellar debe validarse fuera de la cadena.
- Un evento identifica la cuenta verificadora, pero no demuestra por sí solo la identidad humana, independencia o calidad del proceso de revisión.
- La revocación cambia el estado vigente, pero no borra los eventos históricos de un ledger público.
- La seguridad, retención y eliminación de los expedientes externos dependen del anchor y de sus controles operativos.

## 7. Demo y evidencia pública

**Demo:** [PACTO en producción](https://caballeriajaveblockchain-santimaxx.vercel.app)

La demo es de solo lectura. No conecta wallets, no solicita semillas ni claves, no firma ni transmite transacciones y no llama a `fund` ni `set_status`. El mensaje “Donación permitida” significa que el par consultado cumple la condición KYC/KYB; no demuestra que se haya transferido dinero.

El manifiesto [`deployments/testnet.json`](../deployments/testnet.json) es la fuente de verdad de IDs, hashes, revisiones y configuración.

| Contrato | ID Stellar Testnet |
|---|---|
| `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| `budget-treasury` v0.5.0 | `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR` |

### Historial de estados documentado

- [Donante KYC aprobado](https://stellar.expert/explorer/testnet/tx/6140557ccc454ddf919945edbb3c9c88b03e161f5589bdce967093d36d639eaf)
- [Fundación KYB aprobada](https://stellar.expert/explorer/testnet/tx/22fc76f41924eabc19829a28db9ce0d57431feffb22178f722a75ca79181a52f)
- [Fundación KYB revocada](https://stellar.expert/explorer/testnet/tx/df6bf2104cfd68e6519b4ad0a154fca5afb1ff15db6b419aef733dc4de484ec8)
- [Fundación KYB reaprobada](https://stellar.expert/explorer/testnet/tx/daaa2788ff8028a20e01a890d0345dbaaf45b3b42204b06aa66b77ddda005f98)
- [Donante KYC revocado](https://stellar.expert/explorer/testnet/tx/84f0ab7cb879ea795312e8b74cfb758eee804ccb0e6c138274d3e1b7f32c8ee5)
- [Donante KYC reaprobado](https://stellar.expert/explorer/testnet/tx/f8c40298f3d37b1bc7642b59e4ccac1ccb18933fa59a45365880c29a3599c4fb)

## 8. Qué se ha demostrado y qué no

**Demostrado/documentado en Testnet:**

- Despliegue activo de `kyc-registry` y `budget-treasury` v0.5.0.
- Flujo SEP-10 y envío SEP-12 con perfiles ficticios; ambos envíos recibieron `ACCEPTED`.
- Estados separados de KYC y KYB, incluyendo aprobación, revocación y reaprobación con transacciones públicas.
- Puerta de fondeo integrada en el método `fund` y escenarios de aceptación/rechazo comprobados mediante simulación.
- Demo pública de lectura para consultar estados y evidencia histórica.

**Limitaciones que deben mantenerse explícitas:**

- Stellar Testnet solamente; no hay despliegue Mainnet.
- Los dos artefactos desplegados figuran con `build_verified: false` y no tienen atestación SEP-55.
- Las decisiones históricas del registro se escribieron con `set_status`; no fueron sincronizadas automáticamente desde SEP-12 mediante `kyc_attest`.
- Los escenarios de `fund` fueron simulaciones CLI con `--send=no`; no se transmitió una transacción de fondeo en esas comprobaciones.
- SEP-10 no acredita identidad legal; el vínculo SEP-12 ↔ dirección Stellar requiere revisión humana.
- El gate protege la función contable `fund`, no transferencias directas de tokens a la dirección del contrato.
- El proyecto no es una pasarela completa de donaciones, servicio de identidad productivo, certificación legal ni auditoría de seguridad independiente.

## 9. Cómo explorar el repositorio

1. [README principal](../README.md) — resumen y estado actual.
2. [Guía de entrega](../SUBMISSION.md) — recorrido orientado a evaluadores.
3. [Pitch](pitch-kyc-kyb.md) — explicación breve.
4. [Implementación KYC/KYB](kyc-kyb.md) — protocolos y herramientas.
5. [Matriz de evaluación](kyc-kyb-evaluation-matrix.md) — evidencia frente al reto.
6. [Guía de demo](web-demo.md) — interfaz pública.
7. [Contratos](../contracts/kyc-registry/README.md) y [tesorería](../contracts/budget-treasury/README.md).
8. [Manifiesto Testnet](../deployments/testnet.json) — IDs y metadatos oficiales.

## 10. Equipo y propósito

PACTO fue desarrollado por **Juanda y Santi** como respuesta al reto KYC/KYB de Legacy Ledger. El objetivo es aportar confianza verificable antes del fondeo y transparencia sobre las decisiones, sin confundir la evidencia de identidad con la prueba de movimiento de fondos o de entrega de ayudas.
