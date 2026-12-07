# PACTO · Confianza verificable para donaciones sobre Stellar

**KYC del donante. KYB de la organización. Una condición verificable antes del fondeo.**

## Pitch de 30 segundos

PACTO es nuestra respuesta al reto KYC/KYB de Legacy Ledger. En una donación, la confianza debe comprobarse en ambos lados: quién aporta y qué organización recibe. PACTO separa la verificación KYC del donante y la KYB de la fundación, registra sus estados y vigencias en Stellar y permite que una tesorería consulte ambas condiciones antes de reconocer un fondeo. Los expedientes personales permanecen fuera de la cadena; lo que se hace verificable públicamente es la decisión mínima necesaria, su vigencia y el verificador que la autorizó.

## El problema

Los procesos de verificación de donantes y organizaciones suelen vivir en sistemas externos, mientras que la autorización para recibir recursos puede depender de decisiones difíciles de consultar o auditar. Si una aprobación vence o se revoca, las aplicaciones que gestionan recursos necesitan una fuente clara para saber si la relación sigue autorizada.

## La solución PACTO

- **KYC:** verificación del donante como persona o contraparte aportante.
- **KYB:** verificación de la fundación u organización que recibe y administra los recursos.
- **Registro verificable:** contrato Soroban `kyc-registry` con estado, tipo, expiración, revocación y atribución de verificador.
- **Regla de autorización:** `budget-treasury` consulta `is_pair_verified` y exige ambos estados activos antes de aceptar `fund`.
- **Privacidad:** customer IDs, JWT, nombres y documentos permanecen fuera del ledger.

## Cómo funciona

1. **SEP-10:** el usuario demuestra control de una cuenta Stellar ante un anchor y obtiene una sesión autenticada. Esto no equivale a demostrar identidad legal.
2. **SEP-12:** se envía y consulta el expediente KYC/KYB ante el proveedor. La demostración registrada usó perfiles ficticios y recibió `ACCEPTED` en ambos envíos.
3. **Revisión humana:** un verificador autorizado confirma el caso y el vínculo entre el expediente externo y la dirección Stellar.
4. **Registro Soroban:** la decisión se escribe como KYC o KYB, con estado y vigencia. El verificador puede actualizar o revocar la decisión según sus permisos.
5. **Control de tesorería:** `fund` comprueba ambos estados en una sola consulta de registro y rechaza si cualquiera no está aprobado y vigente.
6. **Auditoría:** los estados y eventos públicos permiten reconstruir las decisiones sin exponer los documentos privados.

## Componentes y evidencia

| Área | Qué aporta |
|---|---|
| `kyc-registry` | Estado independiente de donante y fundación, vigencia, revocación, delegados y eventos. |
| `budget-treasury` | Integración obligatoria de la pareja KYC/KYB en el fondeo contable y trazabilidad Proof of Spend posterior. |
| SEP-10 / SEP-12 | Autenticación de cuenta y comunicación con el anchor para expedientes externos. |
| Demo PACTO | Lectura pública en vivo del registro, seis transacciones históricas y consulta de direcciones. |
| Herramientas de operación | Atestación revisada, revocación, lectura de estado y validación de evidencia. |

**Demo:** [PACTO en producción](https://caballeriajaveblockchain-santimaxx.vercel.app)  
**Código:** [Repositorio GitHub](https://github.com/santimaxx/CaballeriaJaveBlockchain)

## Estado de la entrega

La implementación se desplegó en **Stellar Testnet**. Los identificadores actuales se encuentran en [`deployments/testnet.json`](../deployments/testnet.json):

- `kyc-registry`: `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX`.
- `budget-treasury` v0.5.0: `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR`.

La evidencia incluye aprobaciones, revocaciones y re-aprobaciones independientes de KYC y KYB. Las simulaciones de la puerta `fund` comprobaron los escenarios de éxito y rechazo, pero se ejecutaron con `--send=no`: no son transferencias broadcast. Las decisiones históricas del registro se escribieron con `set_status`; la sincronización automática del proveedor SEP-12 mediante `kyc_attest` no formó parte de ese recorrido histórico.

## Límites que declaramos

- Es una demo Testnet, no un despliegue Mainnet ni un servicio productivo de identidad.
- Los WASM desplegados figuran con `build_verified: false` y carecen de atestación SEP-55.
- SEP-10 demuestra control de una cuenta, no identidad legal.
- El vínculo SEP-12 ↔ dirección Stellar requiere revisión humana fuera de la cadena.
- El control protege el método contable `fund`, no transferencias directas de tokens.
- La demo web es de solo lectura y no mueve fondos.
- No se presenta como auditoría independiente ni certificación de cumplimiento legal.

## Guion de demo

1. Abre la [demo PACTO](https://caballeriajaveblockchain-santimaxx.vercel.app).
2. Explica que KYC corresponde al donante y KYB a la fundación.
3. Muestra el estado conjunto y cómo la interfaz consulta Stellar Testnet.
4. Verifica las seis transacciones históricas y explica que el registro conserva eventos de aprobación, revocación y reaprobación.
5. Consulta otra dirección Stellar para mostrar cómo se comporta una dirección sin verificación activa.
6. Cierra diferenciando la decisión de confianza (PACTO) de la trazabilidad presupuestal posterior (Proof of Spend).

## Cierre

PACTO convierte dos decisiones de confianza —quién dona y qué organización recibe— en condiciones consultables y revocables sobre Stellar, sin publicar los expedientes personales que las sustentan.
