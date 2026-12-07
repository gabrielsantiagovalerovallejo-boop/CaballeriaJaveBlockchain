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

## Nuevas áreas institucionales y de transparencia

### Gobernanza institucional y organizacional
- [Marco de gobernanza institucional](institutional-governance/institutional-governance-framework.md)
- [Matriz de responsabilidades de stakeholders](institutional-governance/stakeholder-responsibility-matrix.md)
- [Modelo de rendición de cuentas organizacional](institutional-governance/organizational-accountability-model.md)
- [Política de delegación de verificadores](institutional-governance/verifier-delegation-policy.md)
- [Modelo de gobernanza multi-organización](institutional-governance/multi-organization-governance-model.md)
- [Marco de conflictos de interés](institutional-governance/conflict-of-interest-framework.md)
- [Registros de decisiones de gobernanza](institutional-governance/governance-decision-records.md)
- [Marco de incorporación de organizaciones](institutional-governance/organizational-onboarding-framework.md)

### Transparencia, trazabilidad y rendición de cuentas
- [Marco de trazabilidad de donaciones](transparency-accountability/donation-traceability-framework.md)
- [Modelo de informes públicos de rendición de cuentas](transparency-accountability/public-accountability-reporting-model.md)
- [Documentación del ciclo de vida de una donación](transparency-accountability/donation-lifecycle-documentation.md)
- [Marco de evidencia de utilización de fondos](transparency-accountability/fund-utilization-evidence-framework.md)
- [Metodología de informes de transparencia](transparency-accountability/transparency-reporting-methodology.md)
- [Modelo de procedencia de donaciones](transparency-accountability/donation-provenance-model.md)
- [Marco de rendición de cuentas frente a beneficiarios](transparency-accountability/beneficiary-accountability-framework.md)
- [Metodología de verificación pública](transparency-accountability/public-verification-methodology.md)

### Privacidad, protección de datos y cumplimiento
- [Clasificación de datos personales](privacy-data-protection/personal-data-classification-framework.md)
- [Principios de minimización de datos](privacy-data-protection/data-minimization-principles.md)
- [Evaluación de amenazas a la privacidad](privacy-data-protection/privacy-threat-assessment.md)
- [Gobernanza de datos off-chain](privacy-data-protection/off-chain-data-governance-model.md)
- [Política de retención y eliminación de datos](privacy-data-protection/data-retention-and-deletion-policy.md)
- [Matriz de responsabilidades de privacidad](privacy-data-protection/privacy-responsibility-matrix.md)
- [Evaluación de terceros encargados del tratamiento](privacy-data-protection/third-party-data-processor-assessment.md)
- [Marco de respuesta a incidentes de privacidad](privacy-data-protection/privacy-incident-response-framework.md)

### Resiliencia, continuidad y recuperación
- [Marco de continuidad del negocio](resilience-continuity/business-continuity-framework.md)
- [Estrategia de recuperación ante desastres](resilience-continuity/disaster-recovery-strategy.md)
- [Clasificación de severidad de incidentes](resilience-continuity/incident-severity-classification.md)
- [Playbook de respuesta a incidentes](resilience-continuity/incident-response-playbook.md)
- [Escenarios de falla de dependencias](resilience-continuity/dependency-failure-scenarios.md)
- [Procedimientos de recuperación operativa](resilience-continuity/operational-recovery-procedures.md)
- [Modelo de disponibilidad del servicio](resilience-continuity/service-availability-model.md)
- [Matriz de escalamiento operativo](resilience-continuity/operational-escalation-matrix.md)

### Arquitectura de datos y trazabilidad técnica
- [Referencia del modelo canónico de datos](data-architecture-lineage/canonical-data-model-reference.md)
- [Documentación de linaje de datos](data-architecture-lineage/data-lineage-documentation.md)
- [Referencia de arquitectura orientada a eventos](data-architecture-lineage/event-driven-architecture-reference.md)
- [Referencia de transiciones de estado](data-architecture-lineage/state-transition-reference.md)
- [Modelo de consistencia de datos](data-architecture-lineage/data-consistency-model.md)
- [Límites de sincronización de datos](data-architecture-lineage/data-synchronization-boundaries.md)
- [Convenciones de identificadores y nombres](data-architecture-lineage/identifier-and-naming-conventions.md)
- [Guía de interpretación de datos históricos](data-architecture-lineage/historical-data-interpretation-guide.md)

### Interoperabilidad y evolución del ecosistema Stellar
- [Mapa de integraciones del ecosistema Stellar](stellar-ecosystem-interoperability/stellar-ecosystem-integration-map.md)
- [Patrones de interacción con contratos Soroban](stellar-ecosystem-interoperability/soroban-contract-interaction-patterns.md)
- [Referencia de interoperabilidad de tokens](stellar-ecosystem-interoperability/token-interoperability-reference.md)
- [Referencia del modelo de cuentas Stellar](stellar-ecosystem-interoperability/stellar-account-model-reference.md)
- [Consideraciones de confianza entre redes](stellar-ecosystem-interoperability/cross-network-trust-considerations.md)
- [Marco de interoperabilidad con anchors](stellar-ecosystem-interoperability/anchor-interoperability-framework.md)
- [Arquitectura de indexación blockchain](stellar-ecosystem-interoperability/blockchain-indexing-architecture.md)
- [Matriz de compatibilidad de protocolos](stellar-ecosystem-interoperability/protocol-compatibility-matrix.md)

### Investigación, impacto y escalabilidad
- [Marco de evaluación de escalabilidad](research-impact-scalability/scalability-assessment-framework.md)
- [Metodología de medición de rendimiento](research-impact-scalability/performance-measurement-methodology.md)
- [Marco de análisis de costos](research-impact-scalability/cost-analysis-framework.md)
- [Hoja de ruta de adopción institucional](research-impact-scalability/institutional-adoption-roadmap.md)
- [Estrategia de expansión del ecosistema](research-impact-scalability/ecosystem-expansion-strategy.md)
- [Marco de medición de impacto](research-impact-scalability/impact-measurement-framework.md)
- [Análisis comparativo de arquitecturas](research-impact-scalability/comparative-architecture-analysis.md)
- [Escenarios de evolución futura del sistema](research-impact-scalability/future-system-evolution-scenarios.md)


## Arquitectura empresarial y diseño de sistemas
- [Enterprise Architecture Reference](enterprise-architecture/enterprise-architecture-reference.md)
- [System Context and Boundary Model](enterprise-architecture/system-context-and-boundary-model.md)
- [Architecture Principles Catalog](enterprise-architecture/architecture-principles-catalog.md)
- [Architectural Trade-off Analysis](enterprise-architecture/architectural-trade-off-analysis.md)
- [Component Ownership Matrix](enterprise-architecture/component-ownership-matrix.md)
- [System Interface Catalog](enterprise-architecture/system-interface-catalog.md)
- [Logical and Physical Architecture Mapping](enterprise-architecture/logical-and-physical-architecture-mapping.md)
- [Architecture Evolution Decision Framework](enterprise-architecture/architecture-evolution-decision-framework.md)

### Auditoría avanzada y aseguramiento
- [Independent Audit Preparation Framework](advanced-assurance/independent-audit-preparation-framework.md)
- [Audit Evidence Sufficiency Matrix](advanced-assurance/audit-evidence-sufficiency-matrix.md)
- [Control Effectiveness Assessment](advanced-assurance/control-effectiveness-assessment.md)
- [Security Assurance Case](advanced-assurance/security-assurance-case.md)
- [Threat-to-Control Traceability Matrix](advanced-assurance/threat-to-control-traceability-matrix.md)
- [Audit Finding Lifecycle](advanced-assurance/audit-finding-lifecycle.md)
- [Remediation Verification Framework](advanced-assurance/remediation-verification-framework.md)
- [Assurance Limitations Register](advanced-assurance/assurance-limitations-register.md)

### Gestión de riesgos institucionales
- [Enterprise Risk Management Framework](enterprise-risk/enterprise-risk-management-framework.md)
- [Risk Appetite and Tolerance Model](enterprise-risk/risk-appetite-and-tolerance-model.md)
- [Risk Ownership Matrix](enterprise-risk/risk-ownership-matrix.md)
- [Residual Risk Assessment Methodology](enterprise-risk/residual-risk-assessment-methodology.md)
- [Risk Dependency Mapping](enterprise-risk/risk-dependency-mapping.md)
- [Emerging Risk Monitoring Framework](enterprise-risk/emerging-risk-monitoring-framework.md)
- [Risk Acceptance Decision Records](enterprise-risk/risk-acceptance-decision-records.md)
- [Institutional Risk Reporting Model](enterprise-risk/institutional-risk-reporting-model.md)

### Gestión de activos digitales y tesorería
- [Digital Asset Lifecycle Framework](digital-asset-treasury/digital-asset-lifecycle-framework.md)
- [Treasury Control Architecture](digital-asset-treasury/treasury-control-architecture.md)
- [Asset Custody Responsibility Model](digital-asset-treasury/asset-custody-responsibility-model.md)
- [Wallet Governance Framework](digital-asset-treasury/wallet-governance-framework.md)
- [Transaction Authorization Policy](digital-asset-treasury/transaction-authorization-policy.md)
- [Treasury Reconciliation Procedures](digital-asset-treasury/treasury-reconciliation-procedures.md)
- [Asset Exposure Assessment](digital-asset-treasury/asset-exposure-assessment.md)
- [Financial Exception Management Framework](digital-asset-treasury/financial-exception-management-framework.md)

### Identidad, confianza y verificación avanzada
- [Decentralized Identity Architecture Reference](advanced-identity-trust/decentralized-identity-architecture-reference.md)
- [Identity Proofing Methodology](advanced-identity-trust/identity-proofing-methodology.md)
- [Credential Assurance Framework](advanced-identity-trust/credential-assurance-framework.md)
- [Verifier Trust Assessment](advanced-identity-trust/verifier-trust-assessment.md)
- [Identity Evidence Provenance Model](advanced-identity-trust/identity-evidence-provenance-model.md)
- [Revocation and Suspension Policy](advanced-identity-trust/revocation-and-suspension-policy.md)
- [Identity Assurance Governance Model](advanced-identity-trust/identity-assurance-governance-model.md)
- [Trust Relationship Mapping](advanced-identity-trust/trust-relationship-mapping.md)

### Calidad, mantenimiento y ciclo de vida del software
- [Software Maintenance Strategy](software-lifecycle/software-maintenance-strategy.md)
- [Technical Debt Prioritization Framework](software-lifecycle/technical-debt-prioritization-framework.md)
- [Software Change Impact Assessment](software-lifecycle/software-change-impact-assessment.md)
- [Regression Risk Classification](software-lifecycle/regression-risk-classification.md)
- [Code Ownership and Stewardship Model](software-lifecycle/code-ownership-and-stewardship-model.md)
- [Software Lifecycle Governance](software-lifecycle/software-lifecycle-governance.md)
- [Technical Documentation Coverage Matrix](software-lifecycle/technical-documentation-coverage-matrix.md)
- [Engineering Decision Traceability Framework](software-lifecycle/engineering-decision-traceability-framework.md)

### Evaluación externa, madurez y preparación institucional
- [Institutional Maturity Model](institutional-readiness/institutional-maturity-model.md)
- [External Evaluator Assessment Guide](institutional-readiness/external-evaluator-assessment-guide.md)
- [Project Readiness Evidence Matrix](institutional-readiness/project-readiness-evidence-matrix.md)
- [Technology Adoption Assessment](institutional-readiness/technology-adoption-assessment.md)
- [Operational Maturity Scorecard](institutional-readiness/operational-maturity-scorecard.md)
- [Sustainability Assessment Framework](institutional-readiness/sustainability-assessment-framework.md)
- [Institutional Deployment Prerequisites](institutional-readiness/institutional-deployment-prerequisites.md)
- [Independent Review Readiness Framework](institutional-readiness/independent-review-readiness-framework.md)

Estos 56 documentos amplían el expediente con marcos de referencia y propuestas. Su inclusión no significa que las políticas, controles, procesos o evaluaciones descritos hayan sido aprobados, ejecutados o verificados.


## New institutional and ecosystem documentation

The following 56 references add specialized perspectives across seven areas. Where a topic already has a broader reference elsewhere in this folder, the new document is intended as a scoped supplement rather than a replacement.

### Observability and incident management
- [Observability Architecture Reference](observability-incident-management/observability-architecture-reference.md)
- [System Health Indicators Catalog](observability-incident-management/system-health-indicators-catalog.md)
- [Blockchain Event Monitoring Framework](observability-incident-management/blockchain-event-monitoring-framework.md)
- [Incident Classification Taxonomy](observability-incident-management/incident-classification-taxonomy.md)
- [Incident Response Playbook Extension](observability-incident-management/incident-response-playbook-extension.md)
- [Security Incident Communication Protocol](observability-incident-management/security-incident-communication-protocol.md)
- [Service Availability Measurement Framework](observability-incident-management/service-availability-measurement-framework.md)
- [Operational Incident Postmortem Template](observability-incident-management/operational-incident-postmortem-template.md)

### Data governance
- [Data Governance Operating Model](data-governance/data-governance-operating-model.md)
- [Data Classification And Handling Policy](data-governance/data-classification-and-handling-policy.md)
- [Data Retention And Disposal Framework](data-governance/data-retention-and-disposal-framework.md)
- [Data Quality Assurance Methodology](data-governance/data-quality-assurance-methodology.md)
- [Data Lineage And Transformation Catalog](data-governance/data-lineage-and-transformation-catalog.md)
- [Personal Data Minimization Assessment](data-governance/personal-data-minimization-assessment.md)
- [Data Access Governance Framework](data-governance/data-access-governance-framework.md)
- [Data Integrity Verification Procedures](data-governance/data-integrity-verification-procedures.md)

### Interoperability and standards
- [Interoperability Architecture Framework](interoperability-standards/interoperability-architecture-framework.md)
- [External System Integration Catalog](interoperability-standards/external-system-integration-catalog.md)
- [Api Versioning Governance Policy](interoperability-standards/api-versioning-governance-policy.md)
- [Blockchain Network Migration Framework](interoperability-standards/blockchain-network-migration-framework.md)
- [Cross System Identity Mapping](interoperability-standards/cross-system-identity-mapping.md)
- [Protocol Compatibility Assessment](interoperability-standards/protocol-compatibility-assessment.md)
- [External Dependency Governance Model](interoperability-standards/external-dependency-governance-model.md)
- [Integration Failure Handling Framework](interoperability-standards/integration-failure-handling-framework.md)

### Continuity and disaster recovery
- [Business Continuity Management Framework](continuity-disaster-recovery/business-continuity-management-framework.md)
- [Disaster Recovery Strategy Supplement](continuity-disaster-recovery/disaster-recovery-strategy-supplement.md)
- [Recovery Time Objective Methodology](continuity-disaster-recovery/recovery-time-objective-methodology.md)
- [Recovery Point Objective Methodology](continuity-disaster-recovery/recovery-point-objective-methodology.md)
- [Backup And Restoration Governance](continuity-disaster-recovery/backup-and-restoration-governance.md)
- [Critical Service Dependency Register](continuity-disaster-recovery/critical-service-dependency-register.md)
- [Operational Continuity Testing Framework](continuity-disaster-recovery/operational-continuity-testing-framework.md)
- [Emergency Governance Procedures](continuity-disaster-recovery/emergency-governance-procedures.md)

### Compliance, privacy and accountability
- [Regulatory Applicability Assessment](compliance-privacy-accountability/regulatory-applicability-assessment.md)
- [Privacy Impact Assessment Methodology](compliance-privacy-accountability/privacy-impact-assessment-methodology.md)
- [Data Protection Accountability Framework](compliance-privacy-accountability/data-protection-accountability-framework.md)
- [Institutional Compliance Mapping](compliance-privacy-accountability/institutional-compliance-mapping.md)
- [Records Management Governance Policy](compliance-privacy-accountability/records-management-governance-policy.md)
- [Ethical Technology Assessment Framework](compliance-privacy-accountability/ethical-technology-assessment-framework.md)
- [Third Party Compliance Assessment](compliance-privacy-accountability/third-party-compliance-assessment.md)
- [Institutional Accountability Framework](compliance-privacy-accountability/institutional-accountability-framework.md)

### Vendors and external services
- [Third Party Service Inventory](vendor-service-dependencies/third-party-service-inventory.md)
- [Vendor Risk Assessment Framework](vendor-service-dependencies/vendor-risk-assessment-framework.md)
- [External Service Assurance Matrix](vendor-service-dependencies/external-service-assurance-matrix.md)
- [Service Level Objective Framework](vendor-service-dependencies/service-level-objective-framework.md)
- [Supplier Lifecycle Governance](vendor-service-dependencies/supplier-lifecycle-governance.md)
- [Third Party Incident Escalation Protocol](vendor-service-dependencies/third-party-incident-escalation-protocol.md)
- [External Dependency Exit Strategy](vendor-service-dependencies/external-dependency-exit-strategy.md)
- [Vendor Concentration Risk Assessment](vendor-service-dependencies/vendor-concentration-risk-assessment.md)

### Impact, transparency and measurement
- [Donation Transparency Measurement Framework](impact-transparency-measurement/donation-transparency-measurement-framework.md)
- [Beneficiary Accountability Model Extension](impact-transparency-measurement/beneficiary-accountability-model-extension.md)
- [Social Impact Measurement Methodology](impact-transparency-measurement/social-impact-measurement-methodology.md)
- [Donation Traceability Assessment](impact-transparency-measurement/donation-traceability-assessment.md)
- [Stakeholder Engagement Framework](impact-transparency-measurement/stakeholder-engagement-framework.md)
- [Institutional Transparency Indicators](impact-transparency-measurement/institutional-transparency-indicators.md)
- [Public Reporting Methodology](impact-transparency-measurement/public-reporting-methodology.md)
- [Impact Verification Evidence Framework](impact-transparency-measurement/impact-verification-evidence-framework.md)

**Status note:** these are documentation frameworks and proposals. Their inclusion does not mean that monitoring, integrations, continuity exercises, supplier controls, public reporting pipelines, compliance reviews, or impact evaluations are implemented, tested, legally approved, or operational.


## Seguridad criptográfica y gobernanza del ciclo de vida de contratos

- [Gestión del ciclo de vida de claves criptográficas](cryptographic-key-lifecycle-management.md)
- [Gobernanza del ciclo de vida de contratos inteligentes](smart-contract-lifecycle-governance.md)

Estos dos documentos proponen controles y procesos de referencia. No certifican que exista una solución de custodia, rotación automatizada de claves, mecanismo de actualización de contratos, comité de releases ni proceso formal de aprobación. Su adopción requiere validar primero la configuración y las capacidades reales del MVP.


## Seguridad, evidencia y control financiero avanzado

- [Modelo de amenazas de seguridad de wallets](wallet-security-threat-model.md)
- [Metodología de reconciliación de donaciones](donation-reconciliation-methodology.md)
- [Especificación de transiciones de estado de contratos](contract-state-transition-specification.md)
- [Cadena de custodia de evidencia financiera](financial-evidence-chain-of-custody.md)
- [Marco de aseguramiento de autorización de transacciones](transaction-authorization-assurance-framework.md)
- [Evaluación de actualizabilidad de contratos inteligentes](smart-contract-upgradeability-assessment.md)
- [Protocolo de investigación de discrepancias financieras](financial-discrepancy-investigation-protocol.md)
- [Política de autorización de despliegues de contratos](contract-deployment-authorization-policy.md)
- [Procedimientos de retiro de contratos inteligentes](smart-contract-retirement-procedures.md)
- [Estándar de preservación de evidencia criptográfica](cryptographic-evidence-preservation-standard.md)

Estos diez documentos son marcos de análisis y controles propuestos. No representan funcionalidades ya implementadas, auditorías completadas, transacciones financieras reales, mecanismos de actualización disponibles ni procedimientos institucionales formalmente aprobados.


## Gobernanza operativa, privacidad y aseguramiento de dependencias

- [Metodología de evaluación de impacto en privacidad](privacy-impact-assessment-methodology.md)
- [Gobernanza de decisiones de revisión KYC/KYB](kyc-kyb-reviewer-decision-governance.md)
- [Política de recertificación de accesos de verificadores](verifier-access-recertification-policy.md)
- [Evaluación de riesgos de integración con anchors](anchor-integration-risk-assessment.md)
- [Marco de aseguramiento de datos de proveedores RPC](rpc-provider-data-assurance.md)
- [Completitud de indexación y archivo de eventos](event-indexing-completeness-and-archival.md)
- [Marco de validación de copias de seguridad y restauración](backup-restoration-validation-framework.md)
- [Matriz de severidad y escalamiento de incidentes](incident-severity-and-escalation-matrix.md)
- [Plan de salida y portabilidad de dependencias externas](external-dependency-exit-and-portability-plan.md)
- [Marco de decisión para rollback y recuperación de releases](release-rollback-and-recovery-decision-framework.md)
- [Estándar de gobernanza de configuración operativa](operational-configuration-governance-standard.md)
- [Matriz de correspondencia entre controles técnicos y evidencia](technical-control-evidence-mapping-matrix.md)

Estos documentos describen métodos y controles propuestos. No afirman que PACTO disponga actualmente de evaluaciones de privacidad completadas, recertificación de accesos, indexación propia, archivo permanente, backups probados, redundancia de proveedores, rollback de contratos o gestión automatizada de configuración.


## Trazabilidad, reproducibilidad y aseguramiento de evidencia

- [Marco de trazabilidad de requisitos a controles](requirements-to-control-traceability-framework.md)
- [Estándar de reproducibilidad de evidencia de pruebas](test-evidence-reproducibility-standard.md)
- [Guía de verificación de evidencia de transacciones on-chain](on-chain-transaction-evidence-verification-guide.md)
- [Procedimiento de verificación de integridad de artefactos de release](release-artifact-integrity-verification-procedure.md)
- [Marco de calidad de datos de registros financieros](financial-record-data-quality-framework.md)
- [Gobernanza del registro de excepciones y dispensas de controles](control-exception-register-and-waiver-governance.md)
- [Marco de acciones correctivas y verificación de remediaciones](corrective-action-and-remediation-verification-framework.md)
- [Protocolo de alcance y evidencia para revisiones independientes](independent-review-scope-and-evidence-protocol.md)
- [Calendario de retención y disposición de evidencia](evidence-retention-and-disposition-schedule.md)
- [Estándar de revisión de afirmaciones de aseguramiento y divulgación pública](assurance-claim-review-and-public-disclosure-standard.md)

Estos documentos proponen métodos para mejorar la trazabilidad y la calidad de la evidencia. No afirman que se hayan completado auditorías externas, remediaciones, transacciones on-chain, pruebas reproducibles, controles de retención ni verificaciones de artefactos que no estén respaldados por evidencia específica.


## Protección de beneficiarios, gobernanza financiera y responsabilidad institucional

- [Marco de protección y salvaguarda de beneficiarios](beneficiary-safeguarding-and-protection-framework.md)
- [Mecanismo de comentarios y quejas de beneficiarios](beneficiary-feedback-and-complaints-mechanism.md)
- [Gobernanza de elegibilidad y restricciones de donaciones](donation-eligibility-and-restriction-governance.md)
- [Indicadores de riesgo de fraude y marco de clasificación](fraud-risk-indicators-and-triage-framework.md)
- [Estándar de debida diligencia e incorporación institucional](institutional-due-diligence-and-onboarding-standard.md)
- [Procedimiento de declaración y recusación por conflictos de interés](conflict-of-interest-disclosure-and-recusal-procedure.md)
- [Modelo de segregación de funciones y doble control de tesorería](treasury-segregation-of-duties-and-dual-control-model.md)
- [Política de liquidez y exposición a activos de tesorería](treasury-liquidity-and-asset-exposure-policy.md)
- [Criterios de asignación de subvenciones y registros de decisión](grant-allocation-criteria-and-decision-records.md)
- [Gobernanza de adquisiciones y selección de proveedores](procurement-and-supplier-selection-governance.md)

## Transparencia, accesibilidad, cumplimiento y sostenibilidad

- [Estándar de definición de métricas públicas y prevención de tergiversaciones](public-metrics-definition-and-anti-misrepresentation-standard.md)
- [Protocolo de pruebas de accesibilidad y diseño inclusivo](accessibility-testing-and-inclusive-design-protocol.md)
- [Política de divulgación de vulnerabilidades y coordinación de seguridad](security-disclosure-and-vulnerability-coordination-policy.md)
- [Marco de escalamiento de asuntos legales y regulatorios](legal-and-regulatory-issue-escalation-framework.md)
- [Matriz de roles organizacionales y autoridad delegada](organizational-roles-and-delegated-authority-matrix.md)
- [Marco de evaluación de impacto de cambios y notificación a stakeholders](change-impact-and-stakeholder-notification-framework.md)
- [Procedimiento de gestión de solicitudes de derechos de titulares de datos](data-subject-rights-request-handling-procedure.md)
- [Modelo de sostenibilidad del proyecto y titularidad de mantenimiento](project-sustainability-and-maintenance-ownership-model.md)
- [Marco de evaluación de riesgos ambientales y sociales](environmental-and-social-risk-assessment-framework.md)

Estos 18 documentos amplían los marcos de referencia institucionales y operativos. Son propuestas documentales: no acreditan que existan canales de quejas, procesos de debida diligencia, controles de tesorería, mecanismos de detección de fraude, revisiones legales, auditorías de accesibilidad ni operaciones de mantenimiento institucional ya implementadas.
