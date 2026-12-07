# Demo web en vivo — Truway KYC/KYB

**Equipo: Juanda y Santi - Reto KYC/KYB**

## Objetivo

La página `web/index.html` es una interfaz web de consulta para presentar el estado de verificación de un donante y una fundación registrados en el contrato `kyc-registry` de Stellar Testnet. Su propósito es hacer visible, en lenguaje sencillo, cómo la verificación de ambas partes determina si la operación de financiación está autorizada por la lógica KYC/KYB del proyecto.

La interfaz está identificada con el nombre del equipo **“Juanda y Santi - Reto KYC/KYB”**.

## Qué muestra la página

- **Estado general:** muestra “Donación permitida” cuando `is_pair_verified` confirma que ambas partes están verificadas, o “Donación bloqueada” cuando la pareja no cumple la condición.
- **Tarjeta del donante:** consulta el registro KYC de la dirección configurada y muestra si está aprobado y vigente, revocado, rechazado, sin verificar o vencido.
- **Tarjeta de la fundación:** realiza la consulta equivalente para el registro KYB.
- **Selector de perspectiva:** los botones “Donante” y “Fundación” cambian el texto explicativo para presentar la confianza desde el punto de vista de cada parte. No cambian los datos ni el estado on-chain.
- **Actualizar:** vuelve a consultar el ledger, los dos registros y la verificación conjunta para reflejar los cambios recientes.
- **Privacidad:** explica qué metadatos son públicos en Stellar y qué datos personales permanecen fuera de la cadena.
- **Evidencia on-chain:** presenta enlaces a las transacciones de aprobación, revocación y re-aprobación registradas en Stellar Expert.

## Cómo funciona técnicamente

La aplicación es un único archivo HTML con CSS y JavaScript integrados. Carga la versión fijada `@stellar/stellar-sdk@13.3.0` desde jsDelivr y consulta el RPC de Stellar Testnet en:

`https://soroban-testnet.stellar.org`

El archivo incluye la configuración de solo lectura para:

| Elemento | Valor |
|---|---|
| Contrato registry | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| Donante de demostración | `GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6` |
| Fundación de demostración | `GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ` |

Al cargar o actualizar, la página:

1. Obtiene el ledger más reciente con `getLatestLedger()`.
2. Construye llamadas de lectura a `get_verification` para consultar el KYC del donante y el KYB de la fundación.
3. Llama a `is_pair_verified` para obtener el resultado conjunto de la pareja donante–fundación.
4. Compara el estado y `expires_at_ledger` de cada registro con el ledger actual para determinar si la aprobación sigue vigente.
5. Actualiza las tarjetas, el banner general, el texto de contexto y la hora/ledger de consulta.

Las llamadas a Soroban se ejecutan mediante simulación RPC de transacciones de lectura; la página no firma ni envía transacciones. El objeto de cuenta utilizado para construir las llamadas solo sirve como fuente técnica de la simulación. No se requiere una secret key, frase semilla, JWT ni conexión de wallet.

## Cómo ejecutar la demo localmente

Requisitos: Python 3 instalado y conexión a internet para descargar el SDK y consultar Stellar Testnet.

Desde la raíz del repositorio:

```bash
cd web
python3 -m http.server 8080
```

Mantén abierta la terminal mientras utilizas la página. Abre en el navegador:

[http://localhost:8080](http://localhost:8080)

Para detener el servidor local, vuelve a la terminal y pulsa `Ctrl+C`.

No se recomienda abrir el archivo con doble clic (`file://`); servirlo por HTTP local evita restricciones del navegador y reproduce el modo de uso documentado.

## Guion recomendado para la presentación

1. Abre la página y espera a que termine la consulta. Comprueba que el banner indique “Donación permitida” si ambas verificaciones están activas.
2. Señala las tarjetas separadas: el donante debe tener KYC aprobado y la fundación KYB aprobado.
3. Pulsa “Donante” y “Fundación” para mostrar cómo cambia la explicación según la perspectiva. Aclara que el selector es solo de presentación.
4. En otra terminal, un operador autorizado puede cambiar el estado de una verificación en Testnet mediante el procedimiento documentado en [`docs/kyc-testnet.md`](kyc-testnet.md). No ejecutes estos comandos durante una presentación si no tienes preparadas las identidades y variables de entorno correctas.
5. Pulsa “↻ Actualizar”. Si una de las partes fue revocada, la página debe mostrar “Donación bloqueada” y el estado individual correspondiente.
6. Restaura la aprobación con una expiración futura válida y vuelve a pulsar “Actualizar”. El banner debe regresar a “Donación permitida”.

**Importante:** cambiar el estado del registro mediante `set_status` sí requiere una transacción firmada por una identidad verificadora autorizada. La página HTML no realiza esa operación; únicamente refleja el estado que ya existe en la red.

## Qué demuestra y qué no demuestra

La página demuestra una consulta interactiva y en vivo del estado KYC/KYB de las dos direcciones configuradas y del resultado de `is_pair_verified` en Stellar Testnet. Facilita al jurado observar cómo una revocación cambia el resultado conjunto sin exponer documentos ni datos personales.

La página **no ejecuta una donación**, no llama a la operación `fund`, no mueve XLM ni USDC y no sustituye el flujo de SEP-10/SEP-12. Las pruebas documentadas de `fund` en este proyecto fueron simulaciones con `--send=no`; por tanto, el banner “Donación permitida” representa que la pareja cumple la condición KYC/KYB consultada, no que se haya transferido dinero.

La interfaz usa datos ficticios y direcciones públicas de Testnet. Requiere internet y disponibilidad del RPC de Stellar Testnet y del CDN de jsDelivr. Si la consulta falla, la página muestra un mensaje de error en lugar de asumir que la verificación está aprobada.

## Demo publicada en producción

La versión pública para evaluación está desplegada en Vercel:

**[https://caballeriajaveblockchain-santimaxx.vercel.app](https://caballeriajaveblockchain-santimaxx.vercel.app)**

El código fuente de la aplicación se mantiene en este repositorio en `web/index.html`. La configuración de encabezados y rutas de Vercel está en [`web/vercel.json`](../web/vercel.json). Para reproducir el despliegue desde este repositorio, configura el **Root Directory** del proyecto de Vercel como `web`, utiliza el preset **Other** y deja vacíos el comando de build y el directorio de salida: es un sitio estático sin proceso de compilación.

Cuando se actualice `web/index.html` o `web/vercel.json`, publica el nuevo despliegue desde Vercel. Comprueba la URL pública después de cada despliegue.

La página es una demostración de solo lectura en Stellar Testnet; la publicación en Vercel no cambia sus límites funcionales ni convierte el sistema en un servicio de identidad de producción.

## Archivos relacionados

- Interfaz: [`web/index.html`](../web/index.html)
- Guía de implementación: [`docs/kyc-kyb.md`](kyc-kyb.md)
- Walkthrough de Testnet: [`docs/kyc-testnet.md`](kyc-testnet.md)
- Controles de confianza: [`docs/kyc-kyb-trust-controls.md`](kyc-kyb-trust-controls.md)
- Documentación principal: [`README.md`](../README.md)
