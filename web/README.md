# PACTO · Página de verificación KYC/KYB

**Solución:** PACTO · **Equipo:** Juanda y Santi · **Reto:** KYC/KYB sobre Stellar

**Demo en producción:** [Abrir PACTO](https://caballeriajaveblockchain-santimaxx.vercel.app)

PACTO es la interfaz web pública de la demostración KYC/KYB del proyecto. Consulta en vivo el contrato `kyc-registry` de **Stellar Testnet** y muestra si el donante (KYC) y la fundación (KYB) tienen verificaciones aprobadas y vigentes. El resultado conjunto procede de `is_pair_verified`.

## Identidad y presentación

- PACTO es la marca visible de la experiencia web, con un símbolo de apretón de manos integrado en la cabecera, la barra superior, el favicon y el icono de iOS.
- La interfaz destaca el estado **EN VIVO**, el equipo **Juanda y Santi** y el propósito de verificación de donante y fundación.
- El pie de página reconoce a **Truway, Stellar y The BAF Network** como organizaciones vinculadas a la hackathon.
- Los recursos gráficos están embebidos en `index.html`; no se requieren archivos de imagen externos del proyecto.

## Funcionalidades

- Banner destacado **EN VIVO** con “Donación permitida” o “Donación bloqueada”.
- Lectura automática del estado cada 10 segundos y actualización manual.
- Reloj con segundos, hora local y UTC, ledger actual, tiempo desde la última lectura y cuenta regresiva a la próxima.
- Tarjetas independientes para KYC del donante y KYB de la fundación.
- Selector de perspectiva Donante/Fundación, solo explicativo.
- Sección **Compruébalo tú mismo** para consultar el estado y verificar seis transacciones históricas directamente en la red.
- Comprobación de transacciones en Horizon Testnet con respaldo en Soroban RPC: estado SUCCESS, ledger, fecha y decodificación de contrato, función `set_status`, sujeto, tipo y estado.
- Consulta de cualquier dirección Stellar pública o generación local de una dirección nueva para probar el resultado de la verificación.
- Enlaces a Stellar Expert y comandos CLI de solo simulación (`--send=no`).

## Privacidad y límites

La aplicación es **de solo lectura**. No conecta una wallet, no solicita claves, no firma ni transmite transacciones y no llama a `fund` ni `set_status`. La generación de una dirección de prueba no la financia ni crea una cuenta en la red.

“Donación permitida” indica únicamente que el par consultado cumple la condición KYC/KYB del registro; no demuestra que se haya transferido dinero. Los perfiles de demostración son ficticios. La página no muestra customer IDs SEP-12, JWT ni documentos personales.

## Configuración de Testnet

| Elemento | Valor |
|---|---|
| Registro | CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX |
| Donante de prueba | GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6 |
| Fundación de prueba | GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ |
| RPC | https://soroban-testnet.stellar.org |

La fuente de verdad para los contratos desplegados es [deployments/testnet.json](../deployments/testnet.json).

## Ejecutar localmente

Desde este directorio:

    python3 -m http.server 8080

Abre http://localhost:8080. Se necesita internet para descargar Stellar SDK desde jsDelivr y consultar los servicios públicos de Testnet.

## Actualizar la evidencia de transacciones

El arreglo `TX` en `index.html` contiene las seis transacciones históricas que la página verifica. Si se incorpora una nueva aprobación, revocación o re-aprobación, actualiza ese arreglo con la descripción, hash, contraparte, tipo y estado correspondientes. Mantén el orden cronológico y confirma que el hash pertenece a una transacción exitosa del contrato esperado.

## Despliegue

Sitio estático, sin build. En Vercel configura:

- Root Directory: `web`
- Framework Preset: Other
- Build Command: vacío
- Output Directory: vacío

Archivos del despliegue: `index.html` (aplicación), `README.md` (esta guía), `vercel.json` (configuración Vercel y encabezados de seguridad) y `.gitignore` (archivos locales y secretos excluidos del control de versiones).

El workflow `sync-production-demo.yml` descarga el HTML servido por Vercel, valida los marcadores de la versión PACTO y sincroniza `web/index.html`. No sustituye el versionado de los demás archivos de configuración y documentación.

## Documentación del proyecto

Consulta la [guía técnica de la demo](../docs/web-demo.md), el [README principal](../README.md) y el [repositorio](https://github.com/santimaxx/CaballeriaJaveBlockchain).

> Demostración en Stellar Testnet con datos ficticios. No es un servicio de verificación de identidad en producción.
