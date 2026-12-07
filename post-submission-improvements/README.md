# Post-submission improvements

Documentación complementaria creada después de la entrega de PACTO.

**Alcance estricto:** esta carpeta contiene exclusivamente archivos Markdown. No introduce código, contratos, pruebas ejecutables, scripts, workflows, configuraciones ni cambios de comportamiento. Los documentos describen el estado reflejado en el repositorio al momento de su elaboración.

## Estado del proyecto

PACTO es un MVP de demostración sobre Stellar Testnet. No debe presentarse como servicio de identidad en producción ni como despliegue Mainnet. Las aprobaciones históricas del registro se escribieron con `set_status`; el flujo SEP-12 recibió respuestas `ACCEPTED`, pero no sincronizó automáticamente esas decisiones mediante `kyc_attest`. Las comprobaciones de `fund` citadas en la entrega fueron simulaciones `--send=no`, no fondeos transmitidos.

## Documentos complementarios

- [Decisiones técnicas y de arquitectura](technical-decisions.md)
- [Recorrido completo de la demo](demo-walkthrough.md)
- [Guía de verificación de despliegue y evidencia](deployment-and-evidence.md)
- [Inventario de interfaces de contratos](contract-interface-reference.md)
- [Estados, eventos y reconstrucción histórica](state-events-and-history.md)
- [Matriz de pruebas y cobertura documentada](test-coverage-and-verification.md)
- [Mapa de componentes y dependencias](component-and-dependency-map.md)
- [Seguridad, límites de confianza y superficie de exposición](security-boundaries.md)
- [Privacidad y ciclo de vida de datos](privacy-and-data-lifecycle.md)
- [Gobernanza de verificadores y ciclo de acreditación](verifier-governance-and-lifecycle.md)
- [Integración SEP-10 / SEP-12 e interoperabilidad](stellar-protocol-integration.md)
- [Escenarios operativos y casos de uso](operational-scenarios.md)
- [Alcance, limitaciones y prerrequisitos de producción](scope-and-production-readiness.md)
- [Mantenimiento y contribución](repository-maintenance.md)
- [Calidad, consistencia y mantenibilidad](software-quality.md)
- [Diagnóstico y resolución de problemas](diagnostics-and-troubleshooting.md)
- [Integridad, procedencia y reconciliación de datos](data-integrity-and-provenance.md)
- [Transparencia y trazabilidad de donaciones](donation-transparency.md)
- [Experiencia de usuario y accesibilidad](ux-and-accessibility.md)
- [Evaluación y trazabilidad de requisitos](evaluation-traceability.md)
- [Impacto y adopción: marco conceptual](impact-and-adoption.md)
- [Investigación e interoperabilidad futura](future-research.md)
- [Registro de riesgos y deuda técnica](risk-and-technical-debt-register.md)
- [Especificación del sistema y diccionario de datos](system-specification.md)
- [Operación, recuperación y consistencia distribuida](distributed-system-considerations.md)
- [Seguridad de dependencias y controles](security-review-reference.md)
- [Estándares de documentación y referencias](documentation-standards.md)
- [Transferencia de conocimiento](project-handover.md)

## Documentación preexistente relacionada

Para evitar duplicar material, estos documentos existentes siguen siendo la fuente primaria de detalle técnico:

- [Arquitectura](../docs/architecture.md), [Proof of Spend](../docs/proof-of-spend.md) y [ADRs](../docs/adr/)
- [Guía KYC/KYB](../docs/kyc-kyb.md), [operaciones](../docs/kyc-kyb-operations.md), [modelo de amenazas](../docs/kyc-kyb-threat-model.md), [controles de confianza](../docs/kyc-kyb-trust-controls.md) y [protección de datos](../docs/kyc-kyb-data-protection-standard.md)
- [Eventos](../docs/events.md), [almacenamiento y TTL](../docs/storage-and-ttl.md) y [especificación de verificación](../docs/verification-spec.md)
- [Matriz de evaluación](../docs/kyc-kyb-evaluation-matrix.md), [demo](../docs/web-demo.md), [auditorías internas](../audits/README.md) y [manifiestos](../deployments/README.md)

Los documentos de esta carpeta son material explicativo complementario, no nuevas garantías, certificaciones ni declaraciones de funcionalidades no implementadas.


## Nuevas áreas de auditoría e ingeniería

### Auditoría blockchain
- [Metodología de análisis forense blockchain](audit-engineering/blockchain-forensic-analysis.md)
- [Cadena de custodia de evidencia on-chain](audit-engineering/evidence-chain-of-custody.md)

### Integridad financiera
- [Marco de reconciliación financiera](financial-integrity/financial-reconciliation-framework.md)
- [Clasificación de evidencia financiera](financial-integrity/financial-evidence-classification.md)

### Aseguramiento de identidad
- [Marco conceptual de niveles de aseguramiento](identity-assurance/identity-assurance-level-framework.md)
- [Referencia del ciclo de vida de credenciales](identity-assurance/credential-lifecycle-reference.md)

### Aseguramiento de contratos
- [Catálogo de invariantes de contratos](contract-assurance/smart-contract-invariant-catalog.md)
- [Matriz de decisiones de autorización](contract-assurance/contract-authorization-decision-matrix.md)

### Infraestructura Stellar
- [Visión general de la arquitectura RPC](stellar-infrastructure/rpc-architecture-overview.md)

### Ingeniería de releases
- [Documentación de procedencia de artefactos](release-engineering/artifact-provenance.md)
- [Evaluación de paridad entre entornos](release-engineering/environment-parity-assessment.md)
- [Checklist de preparación de releases](release-engineering/release-readiness-assessment.md)

### Métricas y madurez de ingeniería
- [Evaluación cualitativa de madurez técnica](engineering-metrics/technical-maturity-assessment.md)
- [Plantilla de scorecard de calidad](engineering-metrics/engineering-quality-scorecard.md)
- [Marco de evaluación de complejidad](engineering-metrics/project-complexity-assessment.md)
