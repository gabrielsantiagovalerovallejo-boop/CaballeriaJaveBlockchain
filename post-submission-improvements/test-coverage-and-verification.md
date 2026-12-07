# Test coverage and verification record

## Fuentes de prueba existentes

El repositorio contiene pruebas Rust para contratos y utilidades compartidas, pruebas Python para validadores de repositorio y flujos SEP, y pruebas Node.js para herramientas de lectura, auditoría y procesamiento de eventos.

### Contratos

- `kyc-registry`: autorización, roles de verificador, estados, expiración, revocación, rotación y consultas.
- `budget-treasury`: roles, propuestas, presupuestos, gastos, pagos, documentos de soporte, reglas contables y puerta KYC/KYB.
- Otros contratos conservados en el repositorio tienen sus propias suites; no deben confundirse con el núcleo KYC/KYB presentado.

### Herramientas

Las suites bajo `examples/test/` cubren módulos de lectura, indexación, decodificación, validación, reportes, reconciliación, redacción y paquetes de evidencia. Las pruebas bajo `tests/` cubren scripts de comprobación y escenarios SEP/KYC enumerados por sus nombres.

## Cómo leer la cobertura

La existencia de un archivo de prueba no demuestra por sí sola cobertura exhaustiva. Para cualquier afirmación cuantitativa se requiere ejecutar la suite y conservar el reporte generado. Este documento no declara porcentajes de cobertura ni resultados de una ejecución nueva.

## Evidencia de fondeo

Las comprobaciones de éxito/rechazo de `fund` citadas en la entrega fueron simulaciones con `--send=no`. No deben contabilizarse como transacciones broadcast.

## Referencias

- [KYC registry README](../contracts/kyc-registry/README.md)
- [Budget treasury README](../contracts/budget-treasury/README.md)
- [Examples README](../examples/README.md)
- [CI workflow](../.github/workflows/ci.yml)

No se modifican pruebas ni workflows mediante este documento.
