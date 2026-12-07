# Stellar protocol integration: SEP-10 and SEP-12

## SEP-10: control de cuenta

El flujo documentado descubre el endpoint de autenticación del anchor, obtiene un challenge, lo firma con una cuenta Stellar controlada y canjea el challenge por un JWT de vida limitada. El JWT se utiliza como bearer token al consultar o enviar información al proveedor.

**Límite:** SEP-10 demuestra control de una cuenta Stellar para la sesión. No verifica identidad civil, existencia legal ni facultad de representación.

## SEP-12: expediente KYC/KYB

Los clientes del repositorio descubren el endpoint KYC del anchor y realizan operaciones SEP-12 para enviar campos requeridos, cargar/consultar metadatos de archivos, consultar estado y solicitar eliminación de datos cuando el proveedor lo admite.

El proveedor puede responder estados como `ACCEPTED`, `PROCESSING`, `NEEDS_INFO` o `REJECTED`. La interpretación exacta y los tipos de verificación dependen del anchor.

## Límite de integración con Soroban

Un contrato Soroban no consulta directamente el endpoint HTTP del anchor. Una persona o servicio externo autorizado debe revisar el resultado y decidir si actualiza el registro. El repositorio contiene un helper de atestación revisada, pero las seis decisiones históricas citadas se registraron con `set_status`.

## Interoperabilidad

La interoperabilidad futura con otros anchors o proveedores requiere descubrir sus capacidades, verificar compatibilidad de tipos de verificación y mantener una política explícita de identidad y privacidad. No se afirma que exista una integración universal con cualquier proveedor.

Referencias: [KYC/KYB guide](../docs/kyc-kyb.md), [examples](../examples/README.md) y [ADR 0004](../docs/adr/0004-kyc-kyb-verification-registry.md).
