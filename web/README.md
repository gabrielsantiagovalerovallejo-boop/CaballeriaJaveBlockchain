# Truway · Página de verificación KYC/KYB (demo en vivo)

**Equipo:** Juanda y Santi · **Reto:** KYC/KYB sobre Stellar

Página web de **solo lectura** que consulta en vivo el contrato `kyc-registry` en
**Stellar Testnet** y muestra si una donación está permitida:

- ✅ **Donación permitida**: el donante (KYC) y la fundación (KYB) están verificados y vigentes.
- ⛔ **Donación bloqueada**: falta verificar a una de las dos partes o su verificación fue revocada o venció.

No firma ni envía transacciones, no pide llaves y no muestra datos personales.
Solo estado, tipo y vigencia viven en la cadena; los documentos se quedan en el anchor.

## Novedades de esta versión

- **Letrero GRANDE «EN VIVO»** con punto parpadeante, y una etiqueta «EN VIVO» fija en la barra superior.
- **Contador de tiempo en vivo, mucho más grande:** reloj con segundos (hora local y UTC), ledger actual de
  Stellar, «última lectura hace N s» y cuenta regresiva a la «próxima lectura».
- **Lectura automática cada 10 segundos:** si el verificador revoca o reaprueba a alguien durante la demo,
  el banner cambia solo, sin pulsar nada. Si la red no responde, la página lo dice y reintenta.
- **Sección «Compruébalo tú mismo»** para el jurado y cualquier visitante (sin wallet ni claves):
  1. Ver el estado en vivo leído del contrato.
  2. Botón que **verifica las 6 transacciones directamente en la red** (Horizon testnet, con respaldo en el RPC de
     Soroban): confirma `SUCCESS`, ledger y fecha, y decodifica la transacción para comprobar contrato,
     función `set_status`, dirección afectada, tipo (Kyc/Kyb) y estado fijado. Además compara el último
     movimiento de cada parte con el estado actual del contrato.
  3. Probar **cualquier dirección Stellar** (o generar una nueva, solo pública) como donante o fundación:
     una dirección nunca verificada sale «Donación bloqueada»; el donante real sale «Donación permitida».
  4. (Opcional) Enlaces a Stellar Expert y comandos de Stellar CLI con `--send=no` para contrastar.

La página sigue siendo de solo lectura: no firma ni envía transacciones. Solo el verificador autorizado puede
ejecutar `set_status`.

## Demo

[**Abrir demo en producción (Vercel)**](https://caballeriajaveblockchain-santimaxx.vercel.app)

## Datos de la demo (testnet, ficticios y públicos)

| Elemento | Valor |
|---|---|
| Registro `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` |
| Donante | `GCXQRS6LSSI2GDQM7O4PKTG6OTUWUW3I253G55CYLCR2GRDRGYZLIIJ6` |
| Fundación | `GDX52SDXRXJN5EQGAQKIF6Z3XR2DWBGJIXRFKHORBH5U2NXWTCRQSIPJ` |
| Red | Stellar Testnet (`https://soroban-testnet.stellar.org`) |

## Probarlo en local

Desde este directorio (`web/`):

```bash
python3 -m http.server 8080
```

Abre http://localhost:8080 (necesita internet).

## Ver el cambio de estado en vivo

1. Con la página en verde, revoca una verificación con `set_status` (ver `docs/kyc-testnet.md`
   en el repositorio principal).
2. Espera a la próxima lectura (máx. 10 s) o pulsa **Actualizar**: el banner pasa a rojo.
3. Reaprueba: la página regresa a verde sola.

Si haces una revocación o aprobación nueva durante la demo y quieres que aparezca en la lista de
verificación del paso 2, agrega una fila al arreglo `TX` de `index.html`:
`["Texto del evento","<hash>","donor|foundation","Kyc|Kyb","Approved|Revoked"]` (en orden cronológico).

## Despliegue

Es un sitio estático: un solo `index.html`, sin build. En Vercel, usa el preset **Other**,
sin comando de build y sin directorio de salida. El proyecto está configurado para desplegarse
desde este directorio (`web/`).

## Repositorio principal

Contratos, SEP-10/SEP-12, pruebas y documentación:
https://github.com/santimaxx/CaballeriaJaveBlockchain

> Demostración en testnet con datos ficticios. No es un servicio de verificación de identidad en producción.
