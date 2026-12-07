# Deployment verification and evidence

## Fuente de verdad

Los identificadores, hashes WASM, revisiones, versiones, fechas y notas de despliegue se mantienen en [deployments/testnet.json](../deployments/testnet.json). No copies direcciones de mensajes antiguos ni de instancias retiradas sin contrastarlas con el manifiesto vigente.

## Verificación manual

1. Abrir el manifiesto Testnet y localizar la entrada activa de cada contrato.
2. Confirmar que el campo `contract_id` corresponde al contrato que se desea inspeccionar.
3. Contrastar `wasm_hash`, versión, fecha y `source_commit` cuando estén disponibles.
4. Revisar `build_verified` y `release`. Un valor `false` indica que el artefacto no está registrado como build verificado por release SEP-55.
5. Consultar el contrato y sus transacciones en un explorador Stellar configurado para Testnet.
6. Comparar el hash y los datos de transacción con el manifiesto y las referencias de evidencia.
7. No tratar instancias en `retired` como despliegues activos.

## Evidencia KYC/KYB

La entrega principal documenta seis transacciones históricas: aprobación del donante, aprobación de la fundación, revocación y reaprobación de ambos sujetos. Los enlaces están en [README](../README.md) y [SUBMISSION](../SUBMISSION.md).

Las transacciones históricas muestran decisiones del registro realizadas mediante `set_status`. El ejercicio SEP-10/SEP-12 con perfiles ficticios obtuvo `ACCEPTED`, pero no fue una sincronización automática de esas decisiones mediante `kyc_attest`.

## Distinción importante

Las simulaciones CLI con `--send=no` sirven para inspeccionar si una operación sería aceptada o rechazada. No son transacciones broadcast ni prueba de fondeo real.

## Alcance

Esta guía describe una verificación manual basada en los artefactos existentes. No añade una nueva atestación, auditoría independiente ni prueba de despliegue Mainnet.
