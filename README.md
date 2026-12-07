# PACTO — Verificación KYC/KYB sobre Stellar

[![CI](https://github.com/santimaxx/CaballeriaJaveBlockchain/actions/workflows/ci.yml/badge.svg)](https://github.com/santimaxx/CaballeriaJaveBlockchain/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

**PACTO** es la solución presentada por **Juanda y Santi** al reto **KYC/KYB** de la hackathon **Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar**. Su propósito es hacer verificable la confianza entre un donante y una organización receptora antes de permitir que una tesorería reconozca un fondeo.

**Demo pública:** https://caballeriajaveblockchain-santimaxx.vercel.app  
**Repositorio:** https://github.com/santimaxx/CaballeriaJaveBlockchain  
**Red de despliegue:** Stellar Testnet

> **Estado:** MVP funcional de demostración en Stellar Testnet. No es un servicio de identidad en producción, una pasarela completa de donaciones ni un despliegue Mainnet.

## 1. El problema que resuelve PACTO

En iniciativas sociales y de donaciones, la confianza debe existir en ambos lados de la relación: quien aporta los recursos necesita saber que la organización receptora ha sido validada, y la organización necesita un mecanismo claro para comprobar el estado de sus contrapartes. Cuando la verificación vive únicamente en sistemas aislados, resulta difícil auditar qué decisión estaba vigente y quién la autorizó.

PACTO propone una capa de confianza verificable sobre Stellar:

- **KYC (Know Your Customer):** estado de verificación del donante.
- **KYB (Know Your Business):** estado de verificación de la fundación u organización receptora.
- **Registro on-chain:** conserva tipo de verificación, estado, vigencia y atribución del verificador, sin publicar expedientes personales.
- **Regla de autorización:** la tesorería integrada exige que el KYC del donante y el KYB de la fundación estén aprobados y vigentes antes de aceptar su operación contable de fondeo.

La solución se orienta al contexto de impacto social de Legacy Ledger y al caso de uso presentado alrededor de Fecolsure. PACTO aporta la capa de confianza; no afirma que el software por sí solo garantice la entrega física de ayudas ni la conversión o desembolso bancario de donaciones.

## 2. Cómo funciona

<pre>
Donante / Fundación
       │
       ▼
Proveedor de identidad (Anchor)
       │  SEP-10: control de cuenta y sesión autenticada
       │  SEP-12: envío y consulta de expedientes
       ▼
Revisión humana del caso y vínculo cuenta ↔ expediente
       │
       ▼
PACTO · kyc-registry (Soroban)
       │  KYC del donante + KYB de la fundación
       │  estado, expiración, revocación y verificador
       ▼
budget-treasury · fund()
       │  is_pair_verified(donante, fundación)
       ▼
Fondeo contable autorizado o rechazado
</pre>

1. **Autenticación con SEP-10.** El usuario demuestra control de una cuenta Stellar ante un anchor y obtiene una sesión autenticada. SEP-10 no prueba por sí solo identidad legal.
2. **Expediente con SEP-12.** Se envían y consultan perfiles KYC/KYB con el proveedor. Los customer IDs, JWT, nombres y documentos permanecen fuera de Stellar.
3. **Revisión y decisión.** Un verificador autorizado vincula el caso externo con la dirección Stellar correcta y registra una decisión KYC o KYB en el contrato. Este vínculo requiere revisión humana fuera de la cadena.
4. **Consulta del registro.** El contrato permite consultar cada verificación, su vigencia y el resultado conjunto mediante `is_pair_verified`.
5. **Control de fondeo.** La tesorería consulta el registro en una sola operación. Si falta o no está vigente cualquiera de las dos aprobaciones, `fund` se rechaza con `CounterpartyNotVerified` (error 18).
6. **Trazabilidad presupuestal.** La implementación de referencia Proof of Spend permite estructurar presupuestos, aprobaciones, gastos, pagos y soportes una vez que el fondeo es aceptado.

## 3. Componentes principales

| Componente | Responsabilidad |
|---|---|
| `kyc-registry` | Registro Soroban de KYC/KYB, expiración, revocación, verificadores y eventos públicos de decisión. |
| `budget-treasury` | Tesorería de referencia Proof of Spend; exige KYC del donante y KYB de la fundación configurada en `fund`. |
| Clientes SEP-10 / SEP-12 | Herramientas para descubrir el anchor, autenticar cuentas, enviar/consultar expedientes y preparar decisiones revisadas. |
| Demo PACTO | Interfaz pública de solo lectura para consultar estados actuales, comprobar transacciones históricas y probar direcciones públicas. |
| Herramientas de auditoría | Consultas de estado/eventos, reportes y verificaciones de consistencia para inspeccionar la evidencia. |

El repositorio procede de una base de trabajo de Truway Proof of Spend. **El proyecto presentado al reto KYC/KYB se llama PACTO**; Proof of Spend y la tesorería constituyen el contexto de trazabilidad e integración, mientras que el registro de confianza y su puerta de autorización son el núcleo de la respuesta al reto.

## 4. Demo PACTO en producción

**[Abrir PACTO](https://caballeriajaveblockchain-santimaxx.vercel.app)**

La página desplegada en Vercel consulta Stellar Testnet y ofrece:

- Estado conjunto **EN VIVO**: “Donación permitida” o “Donación bloqueada”, según el par consultado.
- Actualización automática cada 10 segundos y actualización manual.
- Reloj local/UTC, ledger actual, antigüedad de la lectura y cuenta regresiva.
- Tarjetas separadas para KYC del donante y KYB de la fundación.
- Consulta de las seis transacciones históricas incluidas como evidencia, con comprobación de estado, ledger y decodificación XDR.
- Consulta de otra dirección Stellar pública y generación local de una dirección para pruebas.

La demo es **de solo lectura**: no conecta wallets, no solicita claves, no firma ni transmite transacciones y no ejecuta `fund` ni `set_status`. “Donación permitida” solo indica que el par consultado cumple la condición KYC/KYB del registro; no demuestra que se haya transferido dinero.

Guías: [funcionamiento técnico de la demo](docs/web-demo.md) · [archivos y despliegue web](web/README.md).

## 5. Despliegue activo en Stellar Testnet

La fuente de verdad para IDs, hashes, revisiones y configuración es [`deployments/testnet.json`](deployments/testnet.json).

| Contrato | ID |
|---|---|
| `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| `budget-treasury` v0.5.0 | `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR` |

La tesorería activa está configurada con la puerta KYC/KYB obligatoria y la dirección de fundación definida al desplegarla. Consulta el manifiesto antes de utilizar cualquier identificador.

### Evidencia pública de KYC/KYB

| Acción | Transacción |
|---|---|
| Donante KYC aprobado | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/6140557ccc454ddf919945edbb3c9c88b03e161f5589bdce967093d36d639eaf) |
| Fundación KYB aprobada | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/22fc76f41924eabc19829a28db9ce0d57431feffb22178f722a75ca79181a52f) |
| Fundación KYB revocada | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/df6bf2104cfd68e6519b4ad0a154fca5afb1ff15db6b419aef733dc4de484ec8) |
| Fundación KYB reaprobada | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/daaa2788ff8028a20e01a890d0345dbaaf45b3b42204b06aa66b77ddda005f98) |
| Donante KYC revocado | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/84f0ab7cb879ea795312e8b74cfb758eee804ccb0e6c138274d3e1b7f32c8ee5) |
| Donante KYC reaprobado | [Stellar Expert](https://stellar.expert/explorer/testnet/tx/f8c40298f3d37b1bc7642b59e4ccac1ccb18933fa59a45365880c29a3599c4fb) |

El flujo de anchor documentado utilizó perfiles ficticios SEP-12 y recibió `ACCEPTED` para ambos. En la demostración histórica, las decisiones on-chain se registraron con `set_status`; no se sincronizaron automáticamente desde SEP-12 mediante `kyc_attest`.

## 6. Límites conocidos y honestidad de la entrega

- **Testnet solamente:** no existe despliegue Mainnet.
- **Procedencia de builds:** los dos artefactos desplegados figuran con `build_verified: false` y no tienen atestación SEP-55.
- **Prueba de fondeo:** los escenarios documentados para `fund` se validaron mediante simulaciones CLI `--send=no`; no son transacciones de fondeo broadcast.
- **Sincronización de proveedor:** el flujo histórico usó `set_status`; la automatización SEP-12 → `kyc_attest` está disponible como herramienta revisada, pero no fue el mecanismo de las decisiones históricas citadas.
- **Vínculo de identidad:** SEP-10 acredita control de cuenta, no identidad legal. La relación entre el expediente SEP-12 y la dirección Stellar requiere revisión humana.
- **Límite de la puerta:** el control protege la función contable `fund`; Soroban no puede interceptar transferencias directas de tokens enviadas a la dirección del contrato.
- **Privacidad:** la cadena es pública. No se deben registrar customer IDs, JWT, nombres, documentos ni datos personales en el repositorio o en el contrato.
- **Auditoría:** las revisiones incluidas son internas; no equivalen a una auditoría de seguridad independiente ni a una certificación legal.

## 7. Ejecutar la demo localmente

Requiere Python 3 e internet:

```bash
cd web
python3 -m http.server 8080
```

Abre http://localhost:8080. La aplicación carga Stellar SDK desde CDN y consulta servicios públicos de Testnet.

## 8. Navegación del repositorio

- [Guía de entrega y recorrido para evaluadores](SUBMISSION.md)
- [Visión integral de PACTO](docs/pacto-project-overview.md)
- [Introducción al reto Legacy Ledger](docs/legacy-ledger-introduction.md)
- [Pitch del proyecto](docs/pitch-kyc-kyb.md)
- [Índice de documentación](docs/README.md)
- [Arquitectura técnica](docs/architecture.md)
- [Implementación KYC/KYB](docs/kyc-kyb.md)
- [Matriz de evaluación y evidencias](docs/kyc-kyb-evaluation-matrix.md)
- [Guía de Testnet](docs/kyc-testnet.md)
- [Demo web](docs/web-demo.md)
- [Registro KYC/KYB](contracts/kyc-registry/README.md)
- [Tesorería Proof of Spend](contracts/budget-treasury/README.md)
- [Manifiesto Testnet](deployments/testnet.json)
- [Contribuciones del equipo](docs/kyc-kyb-team-contributions.md)

## Equipo y licencia

**PACTO fue desarrollado por Juanda y Santi** para responder al reto KYC/KYB de Legacy Ledger. El repositorio se distribuye bajo [Apache License 2.0](LICENSE).
