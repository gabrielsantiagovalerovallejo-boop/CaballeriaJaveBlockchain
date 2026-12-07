# Demo pública de PACTO — KYC/KYB en Stellar

**Proyecto:** PACTO · **Equipo:** Juanda y Santi · **Track:** KYC/KYB  
**Producción:** [Abrir PACTO](https://caballeriajaveblockchain-santimaxx.vercel.app)

## 1. Propósito dentro del proyecto

PACTO es la solución presentada al reto KYC/KYB de Legacy Ledger. Su objetivo es hacer consultables las verificaciones independientes del donante (KYC) y de la fundación (KYB), y utilizar ambas como condición de autorización para el fondeo contable.

Esta página es la **interfaz pública de consulta** de PACTO. Lee el contrato `kyc-registry` desplegado en Stellar Testnet y muestra los estados del donante y la fundación, además del resultado de `is_pair_verified`. La aplicación no contiene la lógica de autorización de la tesorería: esa regla se aplica en el contrato `budget-treasury` al ejecutar `fund`.

La página es de solo lectura. No conecta wallets, no solicita claves, no firma ni transmite transacciones, no ejecuta `set_status` ni `fund`, y no mueve XLM ni USDC. “Donación permitida” indica que el par consultado cumple la condición del registro; no prueba que se haya realizado una transferencia.

## 2. Identidad visual y funcionalidades

La experiencia se presenta bajo la marca **PACTO**, con símbolo de apretón de manos embebido en la página y reconocimientos a Truway, Stellar y The BAF Network en el pie.

- **Estado en vivo:** banner “EN VIVO” con “Donación permitida” o “Donación bloqueada”.
- **Actualización automática:** consulta cada 10 segundos y permite actualización manual.
- **Reloj y red:** hora local, hora UTC, ledger actual, antigüedad de la última lectura y cuenta regresiva.
- **Detalle por contraparte:** tarjetas separadas para KYC del donante y KYB de la fundación, con estado y vigencia.
- **Perspectiva:** selector Donante/Fundación que cambia texto explicativo, no direcciones ni estado on-chain.
- **Compruébalo tú mismo:** consulta del registro y verificación de seis transacciones históricas.
- **Verificación de transacciones:** consulta Horizon Testnet con respaldo en Soroban RPC; comprueba éxito, ledger y fecha, decodifica XDR y contrasta contrato, función `set_status`, sujeto, tipo KYC/KYB y estado.
- **Otra dirección:** permite introducir una dirección Stellar pública o generar una dirección local para consultar el comportamiento del registro. La generación no crea ni financia una cuenta.
- **Evidencia externa:** enlaces a Stellar Expert y comandos CLI de simulación `--send=no`.

La lista de seis transacciones es evidencia curada en `web/index.html`. Si se agregan transacciones, actualiza el arreglo `TX` y valida que cada hash corresponda a una transacción exitosa del contrato esperado.

## 3. Contratos y direcciones de demostración

La fuente de verdad para IDs, hashes y configuración es [`deployments/testnet.json`](../deployments/testnet.json).

| Elemento | Valor |
|---|---|
| Red | Stellar Testnet |
| RPC | https://soroban-testnet.stellar.org |
| Registro `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| Donante ficticio | `GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6` |
| Fundación ficticia | `GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ` |

Las direcciones y estados del ledger son públicos. Los perfiles son ficticios; no se publican customer IDs SEP-12, JWT, nombres ni documentos de identidad.

## 4. Funcionamiento técnico

La aplicación es un único HTML con CSS y JavaScript integrados. Carga Stellar SDK 13.3.0 desde jsDelivr y consulta el RPC de Stellar Testnet.

En cada ciclo obtiene el ledger más reciente, simula las llamadas de lectura `get_verification` para KYC y KYB, simula `is_pair_verified`, compara el estado y `expires_at_ledger` con el ledger actual y actualiza las tarjetas, banner, reloj y temporizador.

Para el historial, consulta servicios públicos de Testnet, obtiene el XDR y decodifica la operación para contrastarla con la evidencia esperada. Esta verificación es independiente de la lectura del estado actual.

Las llamadas de lectura se realizan mediante simulación RPC y no requieren firma ni secret key.

## 5. Ejecutar localmente

Requisitos: Python 3 e internet para cargar el SDK y consultar Stellar.

```bash
cd web
python3 -m http.server 8080
```

Abre http://localhost:8080. Mantén la terminal abierta y pulsa Ctrl+C para detener el servidor. Se recomienda HTTP local en lugar de abrir el HTML con `file://`.

## 6. Guion de demostración

1. Abre la demo de producción y espera la lectura inicial.
2. Explica que KYC corresponde al donante y KYB a la fundación.
3. Muestra el resultado conjunto, el ledger y la actualización automática.
4. Cambia la perspectiva Donante/Fundación y aclara que solo cambia el texto.
5. Pulsa “Verificar las 6 transacciones ahora” y revisa las evidencias.
6. Introduce una dirección Stellar pública distinta o genera una nueva para consultar su estado.
7. Explica que un verificador autorizado actualiza el registro mediante una transacción independiente; la web solo refleja el resultado.
8. Recalca que la página no ejecuta `fund`: la regla de fondeo está en el contrato de tesorería.

## 7. Despliegue en Vercel

El sitio es estático y no requiere build. Configura Root Directory `web`, preset Other, sin build command ni output directory. Los archivos versionados son `index.html`, `README.md`, `vercel.json` y `.gitignore`.

El workflow `sync-production-demo.yml` sincroniza el HTML servido por Vercel hacia `web/index.html`, validando marcadores de la versión PACTO. No recupera archivos auxiliares del proyecto Vercel; configuración y documentación se mantienen en Git por separado.

## 8. Qué demuestra y qué no demuestra

La demo permite observar estados KYC/KYB de sujetos de Testnet, consultar el resultado conjunto, contrastar seis transacciones históricas y probar direcciones públicas adicionales.

No demuestra identidad civil, calidad de revisión humana, cumplimiento legal, transferencia real, entrega de ayudas, disponibilidad permanente del RPC ni seguridad de producción. SEP-10 demuestra control de una cuenta Stellar, no identidad legal. La asociación entre caso SEP-12 y dirección Stellar es una tarea externa revisada por personas.

Las comprobaciones documentadas de la puerta de fondeo utilizaron simulaciones CLI con `--send=no`; no se debe presentar el banner como evidencia de una transacción `fund` broadcast. Los WASM del manifiesto Testnet tienen `build_verified: false` y no cuentan con atestación SEP-55. Las revisiones incluidas en el repositorio son internas, no auditorías independientes.

## Referencias

- [Visión integral de PACTO](pacto-project-overview.md)
- [README principal](../README.md)
- [Guía de entrega](../SUBMISSION.md)
- [README de la aplicación](../web/README.md)
- [Manifiesto Testnet](../deployments/testnet.json)
