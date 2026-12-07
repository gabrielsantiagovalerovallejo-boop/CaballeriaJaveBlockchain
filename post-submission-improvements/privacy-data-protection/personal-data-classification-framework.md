# Personal Data Classification Framework

> Documento complementario de post-submission. Alcance: análisis y documentación; no modifica ni acredita la implementación.

## Propósito

Classify information by sensitivity and define handling expectations for each category.

## Alcance de análisis

Este documento organiza una línea de trabajo para PACTO y debe leerse junto con la arquitectura, los contratos y las evidencias que ya existen en el repositorio. Los aspectos que deben evaluarse son:

- Public metadata.
- Operational metadata.
- Personal data.
- Sensitive evidence.
- Secrets.

## Entregable documental sugerido

A data classification table and handling rules.

## Criterios de elaboración

- Identificar la fuente de cada afirmación: código revisado, configuración, evidencia de red, procedimiento manual o hipótesis.
- Registrar fecha, alcance, responsable y versión de cualquier evaluación que se complete posteriormente.
- Separar hechos observados, interpretaciones, riesgos y recomendaciones.
- Mantener trazabilidad hacia los documentos técnicos existentes y evitar duplicar especificaciones que ya tengan una fuente primaria.
- Marcar como pendiente cualquier dato que no pueda verificarse con evidencia disponible.

## Límites y estado

This is a proposed classification aid, not a legal determination of data categories.

PACTO debe seguir describiéndose como un MVP de demostración en Stellar Testnet. La demo es de solo lectura; las pruebas de `fund` documentadas como simulaciones no son fondeos transmitidos. SEP-10 acredita control de una cuenta, no identidad legal; las respuestas SEP-12 requieren revisión humana y no deben confundirse con una sincronización automática a la cadena. Tampoco debe suponerse que las transferencias directas de tokens pasan por la validación del método `fund`.

## Relación con futuras iteraciones

Este documento puede ampliarse cuando exista evidencia nueva o una decisión institucional aprobada. Cualquier cambio de software, despliegue, proceso operativo o política debe tramitarse por separado, con revisión y aprobación explícitas; no queda implementado por aparecer descrito aquí.
