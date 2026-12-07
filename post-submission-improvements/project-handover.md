# Project handover guide

## Primer recorrido

1. Leer [README](../README.md) y [SUBMISSION](../SUBMISSION.md).
2. Consultar [arquitectura](../docs/architecture.md) y los ADR.
3. Revisar [KYC/KYB](../docs/kyc-kyb.md) y el runbook operativo.
4. Inspeccionar README de los contratos.
5. Consultar [manifiestos](../deployments/README.md) antes de usar IDs.
6. Abrir la [demo](https://caballeriajaverianablockchain-santimaxx.vercel.app).
7. Revisar las suites y herramientas descritas en [examples](../examples/README.md).

## Reglas para quien recibe el proyecto

- No reutilizar claves de demostración como claves de producción.
- No almacenar JWT ni secretos en archivos versionados.
- No enviar datos reales de identidad a anchors sin autorización y política aplicable.
- No confundir simulación `--send=no` con transacción broadcast.
- No utilizar instancias retiradas.
- No desplegar en Mainnet sin revisión independiente, gobernanza y proceso de recuperación.

La entrega describe un MVP de demostración en Stellar Testnet. Estos documentos son posteriores a la entrega y no alteran el alcance presentado. Quien continúe debe verificar rama, manifiestos, workflows, despliegues y dependencias antes de realizar cambios.
