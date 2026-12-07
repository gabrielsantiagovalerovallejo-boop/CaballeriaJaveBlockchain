# Legacy Ledger — Introducción del proyecto

**Equipo:** Juanda y Santi  
**Hackathon:** Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar  
**Track:** KYC/KYB  
**Repositorio:** [CaballeriaJaveBlockchain](https://github.com/santimaxx/CaballeriaJaveBlockchain)  
**Red:** Stellar Testnet

## El propósito

Legacy Ledger parte de una necesidad concreta: que las donaciones destinadas a una causa social puedan recibirse con confianza y que el uso posterior de los recursos sea verificable. El caso presentado durante el evento conecta a **Fecolsure**, federación nacional que agrupa a más de 45 organizaciones de suboficiales retirados, con la entrega de mercados navideños a veteranos heridos y sus familias en Nariño. La meta no es únicamente registrar que el dinero se movió, sino ofrecer evidencia para entender a quién se financia, cómo se administra el presupuesto y qué respaldo existe para cada gasto y entrega.

## Nuestra propuesta

Construimos sobre **Stellar y Soroban** una implementación de **Truway Proof of Spend**, acompañada por un registro de confianza **KYC/KYB**. Proof of Spend estructura la ejecución presupuestal por proyecto, rubro y fuente de financiación; registra propuestas, aprobaciones de miembros, gastos, pagos, hashes de documentos de soporte y eventos auditables en la cadena.

El componente KYC/KYB complementa ese flujo: permite representar por separado la verificación del donante (KYC) y la de la fundación u organización receptora (KYB). En la implementación activa de Testnet, el contrato `budget-treasury` exige que ambas verificaciones estén aprobadas, vigentes y activas antes de aceptar su operación contable `fund`. Así, la identidad y la confianza institucional funcionan como controles de autorización dentro de un sistema más amplio de rendición de cuentas.

La entrega corresponde al **track KYC/KYB** de Legacy Ledger. No debe confundirse con una pasarela de pagos completa: este repositorio no implementa el flujo integral de donación, conversión a pesos ni desembolso bancario. Su contribución se concentra en la verificación de las partes y en la trazabilidad de la ejecución presupuestal.

## Cómo se conecta con el impacto del evento

El diseño busca que la tecnología responda a una necesidad humana y verificable:

- **Confianza antes de recibir recursos:** distinguir la verificación del donante de la validación de la organización receptora.
- **Responsabilidad durante la ejecución:** asociar movimientos presupuestales con rubros, aprobaciones y documentos de soporte.
- **Transparencia para terceros:** permitir que financiadores, auditores y observadores consulten la evidencia pública sin exponer documentos personales o datos privados de identidad.
- **Impacto con contexto:** orientar la solución a un caso real de apoyo a veteranos y sus familias, sin afirmar que el software por sí solo garantiza la entrega física de las ayudas.

## Alineación con las organizaciones del ecosistema

**Stellar** promueve un acceso más equitativo al sistema financiero global mediante tecnología blockchain. El proyecto recoge esa orientación al utilizar una infraestructura abierta para registrar controles y evidencia financiera que puedan ser consultados por distintos participantes.

**The Blockchain Acceleration Foundation (BAF)** busca acelerar la adopción de blockchain conectando la academia con la industria mediante educación, experiencias prácticas y colaboración. Legacy Ledger convierte ese enfoque en trabajo aplicado: un equipo universitario construye sobre un caso real, aprende con la comunidad y entrega código y documentación públicos.

**Comunidad JaveBlockchain** aporta el contexto universitario y comunitario para aprender haciendo, colaborar entre builders y llevar conocimientos técnicos a retos concretos. La experiencia de hackathon permite que el trabajo del equipo se integre a un esfuerzo colectivo del ecosistema Stellar en Colombia.

**Truway**, en el marco de este reto, aporta el enfoque de Proof of Spend: no basta con demostrar que un pago ocurrió; también importa dejar constancia de qué presupuesto lo autorizó, a qué concepto se aplicó y qué soporte permite auditarlo. La combinación con KYC/KYB refuerza la confianza entre quien aporta los recursos y quien los administra.

## Alcance y estado de la entrega

La implementación documentada en este repositorio funciona en **Stellar Testnet** y tiene carácter de demostración pre-release. Incluye los contratos activos `budget-treasury` y `kyc-registry`, una interfaz web de consulta KYC/KYB de solo lectura y evidencia pública de estados de verificación. La demostración no es una certificación legal de identidad, una auditoría independiente ni un despliegue Mainnet.

Los límites técnicos y operativos están descritos en la [guía de submission](../SUBMISSION.md), el [README principal](../README.md) y la [documentación KYC/KYB](kyc-kyb.md). En particular, SEP-10 demuestra control de una cuenta Stellar, no identidad legal; la asociación entre un caso SEP-12 y una dirección Stellar requiere revisión humana fuera de la cadena. Los datos personales permanecen fuera del ledger.

## Referencias del evento y del ecosistema

- [Legacy Ledger — página del hackathon](https://www.thebafnetwork.com/hackathons/co/legacy-ledger)
- [Legacy Ledger — información del encuentro](https://luma.com/e4oayrf2)
- [Misión de Stellar Development Foundation](https://stellar.org/foundation)
- [Misión de The Blockchain Acceleration Foundation](https://www.blockchainacceleration.org/about)
- [Programas de BAF: educación, hackathons y comunidad](https://www.blockchainacceleration.org/programs)

---

**Proyecto presentado por Juanda y Santi en Legacy Ledger.** Construir con propósito significa combinar acceso, confianza y evidencia para que la tecnología sirva a las personas y a las organizaciones que trabajan por ellas.
