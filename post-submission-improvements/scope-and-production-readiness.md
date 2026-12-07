# Scope, limitations and production readiness

## Alcance entregado

PACTO es un MVP de demostración del track KYC/KYB sobre Stellar Testnet. Combina un registro de decisiones KYC/KYB, una puerta de autorización en la operación contable `fund`, herramientas SEP-10/SEP-12 y una demo pública de solo lectura.

## Limitaciones explícitas

- No existe despliegue Mainnet de PACTO.
- Los WASM activos del manifiesto Testnet están registrados con `build_verified: false`.
- Las decisiones históricas del registro fueron escritas mediante `set_status`.
- Las comprobaciones de `fund` citadas en la entrega fueron simulaciones `--send=no`.
- El vínculo entre identidad externa y dirección Stellar requiere revisión humana.
- La puerta no intercepta transferencias directas de tokens.
- Las revisiones publicadas son internas y no una auditoría independiente.
- La demo no ejecuta operaciones de escritura.

## Prerrequisitos antes de un despliegue real

La lista siguiente es una agenda de evaluación, no una afirmación de que estas medidas ya existan:

1. Obtener revisión de seguridad independiente de contratos, scripts, dependencias y operación.
2. Establecer gobernanza legal y operativa para verificadores, claves, delegaciones y revocaciones.
3. Definir política de retención, privacidad, consentimiento y respuesta a solicitudes de titulares.
4. Verificar procedencia de artefactos mediante releases y atestaciones reproducibles.
5. Diseñar gestión segura de claves y firma individual para participantes.
6. Definir recuperación ante incidentes, continuidad operativa y monitoreo.
7. Evaluar capacidad de indexación y retención histórica de eventos.
8. Validar requisitos regulatorios y contractuales de cada jurisdicción.
9. Definir migración y recuperación de fondos antes de cambios de contrato.
10. Ejecutar pruebas y auditorías en un entorno previo a Mainnet.

No debe interpretarse como autorización ni recomendación de desplegar en Mainnet.
