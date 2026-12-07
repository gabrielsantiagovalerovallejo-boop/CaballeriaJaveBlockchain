# State transitions, events and historical reconstruction

## Estados de verificación

El registro mantiene una decisión independiente por dirección Stellar y tipo de sujeto:

- `Unverified`: no existe aprobación activa.
- `Approved`: decisión aprobada, sujeta a expiración.
- `Rejected`: decisión no aprobada.
- `Revoked`: aprobación retirada.

Una aprobación solo está vigente cuando `expires_at_ledger` es estrictamente mayor que el ledger actual. Los estados no aprobados usan expiración cero, según la documentación del contrato.

## Eventos del registro

| Evento | Información documentada |
|---|---|
| `verification_updated` | Sujeto, tipo, verificador, estado y expiración. |
| `verifier_granted` | Delegado autorizado. |
| `verifier_revoked` | Delegado retirado. |
| `primary_verifier_transfer_proposed` | Sucesor propuesto y verificador actual. |
| `primary_verifier_transfer_accepted` | Nuevo verificador primario. |
| `primary_verifier_transfer_cancelled` | Sucesor cuya transferencia fue cancelada. |

## Eventos Proof of Spend

La especificación `proof-of-spend/1` agrupa eventos de ejecución y gobernanza, incluidos `project_funded`, `budget_set`, `expense_recorded`, `payment_executed`, `proposal_created`, `proposal_executed`, `proposal_rejected`, `member_added`, `member_removed` y `contract_upgraded`.

## Reconstrucción histórica

1. Identificar el contrato y la red a partir del manifiesto.
2. Consultar eventos del contrato dentro del rango de ledger requerido.
3. Filtrar por evento y sujeto/proyecto según el esquema correspondiente.
4. Decodificar topics y payloads con herramientas existentes.
5. Ordenar por ledger y posición de evento cuando la fuente proporcione esos datos.
6. Contrastar el resultado con el estado actual del contrato.
7. Registrar cualquier intervalo no disponible por límites de retención RPC.

Los eventos RPC no equivalen a almacenamiento permanente: la documentación del proyecto advierte que los proveedores retienen eventos por un periodo limitado, por lo que la historia duradera requiere un indexador.

Fuentes: [events.md](../docs/events.md), [storage-and-ttl.md](../docs/storage-and-ttl.md) y [examples README](../examples/README.md).
