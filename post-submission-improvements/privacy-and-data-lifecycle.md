# Privacy and data lifecycle

## Principio

PACTO mantiene fuera de Stellar los expedientes personales y las credenciales del proveedor. El registro on-chain almacena los datos mínimos requeridos para verificar una decisión: dirección Stellar, tipo KYC/KYB, estado, expiración y atribución del verificador mediante eventos.

## Ciclo de datos documentado

1. **Recepción:** el operador abre un caso en un sistema externo y utiliza un identificador interno aleatorio.
2. **Proveedor:** los datos requeridos por SEP-12 se transmiten al anchor mediante un canal autenticado.
3. **Revisión:** el equipo autorizado evalúa el resultado y confirma la relación entre expediente y dirección Stellar.
4. **Decisión:** el verificador autorizado registra estado y vencimiento on-chain.
5. **Consulta:** contratos y lectores consultan estado público, sin acceder al expediente personal.
6. **Retención y eliminación:** el expediente externo se rige por la política de la organización y las capacidades del proveedor. La revocación on-chain no elimina datos externos ni eventos históricos.

## Datos que no deben publicarse en la cadena

- Nombres y datos de contacto.
- Documentos de identidad o sus imágenes.
- Customer IDs de SEP-12.
- JWT, bearer tokens, semillas o claves privadas.
- Datos personales que permitan reconstruir un expediente.

## Datos públicos

Las direcciones, estados, expiraciones y eventos de Stellar son observables públicamente. Una dirección pseudónima no equivale a anonimato.

## Alcance

Este documento no fija plazos legales de retención ni sustituye la política de protección de datos de una organización. Consultar [estándar de protección de datos](../docs/kyc-kyb-data-protection-standard.md).
