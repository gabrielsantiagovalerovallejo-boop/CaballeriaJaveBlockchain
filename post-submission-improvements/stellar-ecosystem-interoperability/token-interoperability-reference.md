# Token Interoperability Reference

> Documento complementario de post-submission. Alcance: análisis y documentación; no modifica ni acredita la implementación.

## Propósito

Explain token identifiers, issuer context, network scope, and transfer assumptions relevant to Stellar assets.

## Alcance de análisis

Este documento organiza una línea de trabajo para PACTO. Los aspectos que deben evaluarse son:

- Asset identity.
- Issuer.
- Contract token.
- Decimals.
- Trustlines.
- Transfer paths.

## Entregable documental sugerido

A token reference checklist and compatibility questions.

## Criterios de elaboración

- Identificar la fuente de cada afirmación: código revisado, configuración, evidencia de red, procedimiento manual o hipótesis.
- Registrar fecha, alcance, responsable y versión de cualquier evaluación posterior.
- Separar hechos observados, interpretaciones, riesgos y recomendaciones.
- Mantener trazabilidad hacia los documentos técnicos existentes y evitar duplicaciones.
- Marcar como pendiente cualquier dato que no pueda verificarse.

## Límites y estado

A transfer that bypasses the treasury fund method does not inherit its verification gate.

PACTO debe seguir describiéndose como un MVP de demostración en Stellar Testnet. La demo es de solo lectura; las pruebas de fund documentadas como simulaciones no son fondeos transmitidos. SEP-10 acredita control de una cuenta, no identidad legal; las respuestas SEP-12 requieren revisión humana y no deben confundirse con sincronización automática a la cadena. Las transferencias directas de tokens tampoco deben suponerse sujetas a la validación del método fund.

## Relación con futuras iteraciones

Este documento puede ampliarse cuando exista evidencia nueva o una decisión institucional aprobada. Cualquier cambio de software, despliegue, proceso operativo o política debe tramitarse por separado; no queda implementado por aparecer descrito aquí.
