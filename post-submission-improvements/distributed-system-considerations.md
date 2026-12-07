# Distributed-system considerations

## Consistencia de lectura

La consulta `is_pair_verified` comprueba KYC del donante y KYB de la fundación en una sola invocación del registro y un mismo ledger snapshot. Esta es la base de la decisión de autorización de `fund`.

Las consultas de la demo son lecturas externas a Stellar Testnet. Una lectura posterior puede reflejar un ledger distinto.

## Orden de eventos

Los consumidores deben interpretar eventos según ledger y orden de inclusión cuando estén disponibles. No deben asumir que el orden de llegada de páginas RPC equivale al orden causal sin validar cursores y watermarks.

## Integración asíncrona

Los anchors SEP-10/SEP-12 operan fuera de la ejecución Soroban. El resultado externo debe pasar por revisión humana y una transacción firmada antes de cambiar el registro.

## Recuperación y fallos

- Un RPC no disponible impide consultar en ese momento, pero no cambia por sí mismo el estado del contrato.
- Una respuesta parcial de eventos no debe interpretarse como historial completo.
- Una transacción simulada no es una transacción confirmada.
- Un registro expirado no debe tratarse como aprobado.

Este documento describe consideraciones; no implementa colas, reintentos ni mecanismos de recuperación nuevos.
