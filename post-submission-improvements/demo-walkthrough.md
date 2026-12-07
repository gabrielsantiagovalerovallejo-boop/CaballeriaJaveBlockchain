# Complete demo walkthrough

## Propósito

La demo pública permite consultar el estado KYC del donante, el estado KYB de la fundación y el resultado conjunto leído desde Stellar Testnet.

**URL:** https://caballeriajaverianablockchain-santimaxx.vercel.app

## Recorrido de evaluación

1. Abrir la URL pública y esperar la carga de la interfaz.
2. Revisar el indicador de estado conjunto. “Donación permitida” significa que el par consultado cumple la condición KYC/KYB en el ledger leído; no significa que se haya transferido dinero.
3. Examinar por separado las tarjetas de KYC y KYB para identificar estado y vigencia.
4. Revisar la referencia del ledger, la hora local/UTC, la antigüedad de la lectura y la cuenta regresiva de actualización.
5. Utilizar la actualización manual o esperar la actualización automática, documentada cada diez segundos.
6. Abrir la sección de evidencia y seleccionar las seis transacciones históricas.
7. Contrastar hash, resultado, ledger, contrato y datos decodificados con Stellar Expert.
8. Consultar otra dirección Stellar pública si se desea comprobar el comportamiento de una dirección diferente.
9. Interpretar la dirección generada localmente como dato de prueba: no crea ni financia una cuenta.

## Límites que el evaluador debe conservar

- La interfaz es de solo lectura.
- No conecta wallets ni solicita claves o semillas.
- No firma ni transmite transacciones.
- No ejecuta `fund` ni `set_status`.
- Un estado favorable no prueba una transferencia, gasto ni entrega física.
- Los perfiles de demostración son ficticios.

## Ejecución local

Desde el directorio `web`:

```bash
python3 -m http.server 8080
```

Abrir `http://localhost:8080`. Se requiere conexión a internet para cargar Stellar SDK desde CDN y consultar servicios públicos de Testnet.

Fuente operativa: [web/README.md](../web/README.md) y [guía de demo](../docs/web-demo.md).
