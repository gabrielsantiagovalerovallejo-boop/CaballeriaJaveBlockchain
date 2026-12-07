# Demo web en vivo — PACTO KYC/KYB

**Equipo: Juanda y Santi - Reto KYC/KYB**

**Producción:** [Abrir demo](https://caballeriajaveblockchain-santimaxx.vercel.app)

## Propósito y alcance

La página web/index.html es una interfaz pública de consulta para el contrato kyc-registry desplegado en Stellar Testnet. Presenta el KYC del donante, el KYB de la fundación y el resultado de is_pair_verified, para explicar cuándo la pareja cumple la condición de autorización que utiliza el fund contable de budget-treasury.

Es una demostración **de solo lectura**. No conecta wallets, no solicita semillas ni claves, no firma ni transmite transacciones, no ejecuta set_status ni fund, y no mueve XLM ni USDC. “Donación permitida” significa que las verificaciones consultadas están aprobadas y vigentes; no significa que se haya realizado una donación o transferencia.

## Identidad y funcionalidades de la versión actual

La experiencia web se presenta bajo la marca **PACTO**, con un símbolo de apretón de manos integrado en la cabecera, la barra superior, el favicon y el icono de iOS. El pie de página reconoce a **Truway, Stellar y The BAF Network**. La identidad visual pertenece a la demo web; el alcance técnico del repositorio y sus contratos sigue siendo el descrito en el README principal.



- **Estado en vivo:** banner destacado “EN VIVO” con el resultado conjunto “Donación permitida” o “Donación bloqueada”.
- **Actualización automática:** vuelve a consultar el registro cada 10 segundos; también permite actualización manual. Si el RPC no responde, informa el error y vuelve a intentar en la siguiente lectura.
- **Reloj y referencia de red:** muestra hora local, hora UTC, ledger actual, antigüedad de la última lectura y cuenta regresiva para la siguiente.
- **Detalle por contraparte:** tarjetas separadas para KYC del donante y KYB de la fundación, con estado y vigencia.
- **Perspectiva de lectura:** selector Donante/Fundación cambia el texto explicativo, no las direcciones ni el resultado on-chain.
- **“Compruébalo tú mismo”:** permite contrastar el estado consultado y verificar las seis transacciones históricas incluidas en la demo.
- **Verificación de transacciones:** consulta Horizon de Testnet con respaldo en Soroban RPC, comprueba el resultado exitoso, ledger y fecha, decodifica la operación y contrasta contrato, función set_status, sujeto, tipo KYC/KYB y estado. También compara el último cambio registrado para cada sujeto con el estado actual.
- **Prueba con otra dirección:** permite introducir una dirección Stellar pública o generar una dirección nueva para consultar el comportamiento del registro como donante o fundación. La generación es local y no crea ni financia una cuenta.
- **Evidencia externa:** ofrece enlaces al explorador Stellar Expert y comandos de consulta CLI con --send=no.

La lista de seis transacciones es una lista de evidencia curada dentro del HTML. Si se agregan nuevas transacciones, se debe actualizar el arreglo TX de web/index.html y mantener sus datos en orden cronológico.

## Contratos y datos de demostración

La fuente de verdad para identificadores, hashes, revisiones y configuración de despliegue es [deployments/testnet.json](../deployments/testnet.json).

| Elemento | Valor |
|---|---|
| Red | Stellar Testnet |
| RPC | https://soroban-testnet.stellar.org |
| Contrato kyc-registry | CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX |
| Donante ficticio | GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6 |
| Fundación ficticia | GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ |

Las direcciones y los estados del ledger son públicos. Los perfiles usados en el ejercicio son ficticios; no se publican nombres, customer IDs SEP-12, JWT ni documentos de identidad.

## Cómo funciona técnicamente

La aplicación es un único archivo HTML con CSS y JavaScript integrados. Carga Stellar SDK 13.3.0 desde jsDelivr y consulta el RPC de Stellar Testnet.

En cada ciclo de lectura obtiene el ledger más reciente, simula las llamadas get_verification para el KYC del donante y el KYB de la fundación, simula is_pair_verified, compara estado y expires_at_ledger con el ledger actual y actualiza tarjetas, banner, reloj y temporizador.

Para comprobar las transacciones históricas, la interfaz consulta servicios públicos de Testnet, obtiene el XDR y decodifica la operación para contrastarla con la evidencia esperada. Esta verificación de historial es independiente de la lectura del estado actual del registro.

Las llamadas de lectura Soroban se realizan mediante simulación RPC. No requieren firma ni una secret key. La prueba con una dirección distinta tampoco concede permisos ni escribe datos en la cadena.

## Ejecutar localmente

Requisitos: Python 3 y conexión a internet para cargar el SDK y consultar los servicios de Stellar.

Desde la raíz del repositorio:

    cd web
    python3 -m http.server 8080

Abre http://localhost:8080. Mantén abierta la terminal y pulsa Ctrl+C para detener el servidor. Se recomienda HTTP local en lugar de abrir el HTML con file://.

## Guion de demostración

1. Abre la demo de producción y espera la lectura del ledger.
2. Explica el banner y las tarjetas: KYC corresponde al donante y KYB a la fundación.
3. Muestra el reloj, ledger y actualización automática cada 10 segundos.
4. Cambia la perspectiva Donante/Fundación y aclara que solo cambia el texto explicativo.
5. Pulsa “Verificar las 6 transacciones ahora” y revisa el resultado de cada evidencia.
6. Introduce una dirección Stellar pública distinta o genera una nueva para mostrar cómo una dirección sin registro válido queda bloqueada.
7. Si un operador autorizado revoca o reaprueba una verificación en Testnet siguiendo [kyc-testnet.md](kyc-testnet.md), espera el siguiente ciclo o pulsa Actualizar para observar el cambio.
8. Recalca que la interfaz no ejecuta fund; solo refleja la condición KYC/KYB consultada.

Cambiar un estado requiere una transacción firmada por el verificador principal o un delegado autorizado. Nunca se debe intentar hacerlo desde la página pública.

## Despliegue en Vercel

El sitio es estático y no requiere proceso de compilación. Los archivos de despliegue se mantienen juntos en web/: index.html, README.md, vercel.json y .gitignore.

Para reproducir el despliegue, configura el Root Directory del proyecto de Vercel como web, preset Other, sin build command ni output directory. Después de modificar web/index.html o web/vercel.json, publica un nuevo deployment y verifica la URL pública. El workflow sync-production-demo.yml sincroniza el HTML servido por producción hacia web/index.html; no recupera archivos fuente auxiliares del proyecto Vercel, por lo que README, configuración y archivos de exclusión se mantienen versionados por separado.

## Qué demuestra y qué no demuestra

La demo permite observar el estado KYC/KYB de dos sujetos de Testnet, consultar el resultado conjunto del contrato, contrastar transacciones históricas y probar direcciones públicas adicionales.

No demuestra identidad civil, calidad de la revisión humana, cumplimiento legal, una transferencia real, disponibilidad permanente del RPC ni seguridad de producción. SEP-10 demuestra control de una cuenta Stellar, no identidad legal. La asociación entre un caso SEP-12 y una dirección Stellar es un proceso externo revisado por personas.

Las pruebas de la puerta de fondeo documentadas para esta entrega fueron simulaciones CLI con --send=no; no se debe presentar el banner como evidencia de una transacción fund broadcast. Los WASM desplegados en el manifiesto Testnet tienen build_verified: false y no cuentan con atestación SEP-55. Los informes de revisión del repositorio son revisiones internas, no auditorías independientes.

## Archivos relacionados

- [Interfaz](../web/index.html) · [README de la web](../web/README.md) · [Configuración Vercel](../web/vercel.json)
- [README principal](../README.md) · [Submission](../SUBMISSION.md)
- [Implementación KYC/KYB](kyc-kyb.md) · [Walkthrough Testnet](kyc-testnet.md)
- [Arquitectura](architecture.md) · [Matriz de evaluación](kyc-kyb-evaluation-matrix.md)
