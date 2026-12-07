# PACTO — Introducción al reto Legacy Ledger

**Equipo:** Juanda y Santi  
**Hackathon:** Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar  
**Track:** KYC/KYB  
**Repositorio:** [CaballeriaJaveBlockchain](https://github.com/santimaxx/CaballeriaJaveBlockchain)  
**Demo:** [PACTO en producción](https://caballeriajaveblockchain-santimaxx.vercel.app)  
**Red:** Stellar Testnet

## El contexto del reto

Legacy Ledger plantea un desafío de confianza y rendición de cuentas alrededor de donaciones con propósito social. El caso presentado durante el evento conecta a **Fecolsure**, federación nacional que agrupa a organizaciones de suboficiales retirados, con la entrega de mercados navideños a veteranos heridos y sus familias en Nariño.

En este contexto, la transparencia no empieza únicamente cuando se ejecuta un gasto. Antes de recibir recursos también es importante verificar quién los aporta y qué organización los recibe y administra. Esa necesidad da origen a nuestra respuesta al track KYC/KYB.

## Nuestra respuesta: PACTO

**PACTO** es una capa de confianza verificable construida sobre **Stellar y Soroban**. Separa dos decisiones:

- **KYC del donante:** comprobar que el aportante pasó el proceso de conocimiento del cliente.
- **KYB de la fundación:** comprobar que la organización receptora pasó el proceso de conocimiento del negocio/entidad.

PACTO registra en un contrato Soroban el tipo de verificación, su estado, expiración y el verificador que autorizó el cambio. La tesorería integrada consulta ambas verificaciones y solo acepta su operación contable `fund` cuando las dos están aprobadas y vigentes.

La información personal no se publica en la blockchain. Los expedientes y documentos se gestionan fuera de la cadena con el proveedor; Stellar conserva la decisión mínima que permite verificar la autorización.

## Cómo encaja Proof of Spend

El repositorio se construye sobre una base técnica de Truway Proof of Spend. Esa implementación ofrece trazabilidad presupuestal posterior: asignación por proyecto, rubro y fuente, propuestas, aprobaciones de miembros, gastos, pagos y hashes de soportes.

En la solución presentada, **PACTO es el nombre del proyecto y la respuesta central al reto KYC/KYB**. Proof of Spend y `budget-treasury` forman el componente de integración y rendición de cuentas alrededor del cual opera la condición de confianza. No presentamos el repositorio como una pasarela completa de pagos, ni afirmamos que realice conversión a pesos o desembolsos bancarios.

## Flujo funcional

1. Un usuario controla una cuenta Stellar y se autentica con el anchor mediante SEP-10.
2. Los perfiles de donante y fundación se envían/consultan con SEP-12.
3. Un revisor autorizado confirma el caso y su asociación con la dirección Stellar correcta.
4. El verificador registra la decisión en `kyc-registry`, separando KYC y KYB, con vigencia y posibilidad de revocación.
5. La tesorería llama a `is_pair_verified` antes de aceptar `fund`.
6. La demo pública PACTO consulta el registro, muestra el resultado y permite inspeccionar transacciones históricas.

## Impacto y principios de diseño

- **Confianza antes del fondeo:** donante y organización se verifican de forma independiente.
- **Privacidad:** los datos personales no se colocan en el ledger público.
- **Trazabilidad:** las decisiones pueden consultarse y atribuirse a la cuenta verificadora.
- **Revocabilidad:** una aprobación puede revocarse y volver a aprobarse, manteniendo la historia pública.
- **Transparencia de límites:** el estado KYC/KYB no prueba por sí solo que se haya transferido dinero ni que la ayuda física haya sido entregada.

## Alineación con el ecosistema

**Stellar** aporta una infraestructura pública donde los contratos Soroban y sus eventos pueden consultarse y verificarse.

**The Blockchain Acceleration Foundation (BAF)** impulsa la adopción de blockchain mediante educación, conexión entre academia e industria y experiencias prácticas.

**Comunidad JaveBlockchain** proporciona el contexto universitario y comunitario para construir, aprender y colaborar alrededor de retos reales.

**Truway** aporta el enfoque de Proof of Spend: además de registrar que un pago ocurrió, importa poder explicar qué presupuesto lo autorizó y qué evidencia respalda su ejecución.

## Estado y límites de la entrega

La entrega funciona en **Stellar Testnet** e incluye el registro KYC/KYB, la tesorería con puerta de autorización, herramientas SEP-10/SEP-12 y la demo pública de solo lectura.

- No hay despliegue Mainnet.
- Los artefactos Testnet tienen `build_verified: false` y no cuentan con atestación SEP-55.
- Las decisiones históricas se escribieron con `set_status`; no se sincronizaron automáticamente desde SEP-12 por `kyc_attest`.
- Los escenarios de fondeo se validaron con simulaciones `--send=no`, no con una transacción broadcast.
- SEP-10 demuestra control de cuenta, no identidad legal; el vínculo expediente ↔ dirección requiere revisión humana.
- La demo no firma, no envía transacciones y no mueve fondos.

Consulta el [README principal](../README.md), la [guía de entrega](../SUBMISSION.md) y la [visión integral de PACTO](pacto-project-overview.md) para el detalle técnico y la evidencia.

---

**PACTO — desarrollado por Juanda y Santi para el reto KYC/KYB de Legacy Ledger.**
