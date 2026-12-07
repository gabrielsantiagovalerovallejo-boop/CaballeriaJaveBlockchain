# PACTO · Demo pública KYC/KYB

**Proyecto:** PACTO · **Equipo:** Juanda y Santi · **Reto:** KYC/KYB · **Red:** Stellar Testnet

**Producción:** [Abrir PACTO](https://caballeriajaveblockchain-santimaxx.vercel.app)

PACTO es la solución del equipo al reto KYC/KYB de Legacy Ledger. Esta aplicación es su interfaz pública de consulta: lee el contrato `kyc-registry` de Stellar Testnet y muestra el estado KYC del donante, el estado KYB de la fundación y el resultado conjunto de `is_pair_verified`.

## Qué representa PACTO

PACTO busca que la confianza de una donación se compruebe en ambos lados antes del fondeo: la persona o entidad que aporta (KYC) y la organización que recibe (KYB). Los expedientes de identidad se gestionan fuera de la cadena; el contrato conserva las decisiones mínimas, su vigencia y la atribución del verificador.

La página es una interfaz de lectura y observabilidad. La lógica de autorización está en los contratos Soroban, especialmente en la consulta del registro desde la función contable `fund` de `budget-treasury`. La página no realiza esa operación.

## Identidad visual

- Marca principal: **PACTO**, con el símbolo de apretón de manos integrado en cabecera, barra superior, favicon e icono iOS.
- Equipo: **Juanda y Santi**.
- Pie de página: reconocimientos a **Truway, Stellar y The BAF Network**.
- Los recursos gráficos están embebidos en `index.html`.

## Funcionalidades de la demo

- Estado **EN VIVO**: “Donación permitida” o “Donación bloqueada”, según el resultado del registro.
- Consulta automática cada 10 segundos y actualización manual.
- Reloj local y UTC, ledger actual, antigüedad de la última lectura y cuenta regresiva.
- Tarjetas independientes de KYC del donante y KYB de la fundación.
- Selector de perspectiva Donante/Fundación, únicamente explicativo.
- Verificación de seis transacciones históricas: resultado SUCCESS, ledger, fecha, contrato, función `set_status`, sujeto, tipo y estado, mediante consultas a Horizon y Soroban RPC y decodificación XDR.
- Consulta del registro para cualquier dirección Stellar pública.
- Generación local de una dirección nueva para probar el estado sin crear ni financiar una cuenta.
- Enlaces a Stellar Expert y comandos de consulta CLI con `--send=no`.

## Qué no hace

La aplicación es **de solo lectura**: no conecta una wallet, no solicita claves o semillas, no firma ni transmite transacciones y no llama a `fund` ni `set_status`. Tampoco envía una donación.

“Donación permitida” indica que el par consultado cumple la condición KYC/KYB del registro en el ledger consultado. No demuestra que se haya transferido dinero, que se haya ejecutado un gasto o que una ayuda física haya sido entregada.

Los perfiles de demostración son ficticios. La página no expone customer IDs SEP-12, JWT ni documentos personales.

## Contratos de Testnet

La fuente de verdad para IDs, hashes y configuración es [`deployments/testnet.json`](../deployments/testnet.json).

| Elemento | Valor |
|---|---|
| Red | Stellar Testnet |
| RPC | https://soroban-testnet.stellar.org |
| Registro | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| Donante ficticio | `GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6` |
| Fundación ficticia | `GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ` |

## Ejecutar localmente

Desde este directorio:

```bash
python3 -m http.server 8080
```

Abre http://localhost:8080. Se necesita internet para cargar Stellar SDK desde jsDelivr y consultar los servicios públicos de Testnet.

## Actualizar la evidencia histórica

El arreglo `TX` en `index.html` contiene las seis transacciones verificadas por la interfaz. Si se incorpora una nueva aprobación, revocación o reaprobación, actualiza ese arreglo con la descripción, hash, contraparte, tipo y estado. Mantén el orden cronológico y confirma que cada hash pertenece a una transacción exitosa del contrato esperado.

## Despliegue y sincronización

Sitio estático, sin build. En Vercel:

- Root Directory: `web`
- Framework Preset: Other
- Build Command: vacío
- Output Directory: vacío

El paquete de despliegue contiene `index.html`, `README.md`, `vercel.json` y `.gitignore`. El workflow `sync-production-demo.yml` descarga el HTML servido por Vercel, valida marcadores de la versión PACTO y sincroniza `web/index.html`. Los archivos auxiliares de configuración y documentación se mantienen versionados por separado.

## Documentación relacionada

- [Visión integral de PACTO](../docs/pacto-project-overview.md)
- [Guía técnica de la demo](../docs/web-demo.md)
- [README principal](../README.md)
- [Guía de entrega](../SUBMISSION.md)
- [Repositorio](https://github.com/santimaxx/CaballeriaJaveBlockchain)

> Demostración de hackathon en Stellar Testnet con datos ficticios. No es un servicio productivo de verificación de identidad.
