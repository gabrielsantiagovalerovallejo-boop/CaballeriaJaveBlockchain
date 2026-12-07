# Repository maintenance guide

## Organización

El repositorio contiene contratos Rust/Soroban, paquetes compartidos, bindings TypeScript, ejemplos y CLIs, scripts, workflows, manifiestos de despliegue, pruebas, demo web y documentación.

## Reglas de mantenimiento

- Consultar el README de cada componente antes de modificarlo.
- Mantener `deployments/testnet.json` como referencia de instancias desplegadas.
- No usar instancias retiradas como evidencia de estado activo.
- No almacenar secretos, semillas, JWT ni expedientes personales.
- Mantener la documentación coherente con el comportamiento real del código.
- Conservar los identificadores de errores que forman parte de interfaces públicas.
- Registrar cambios arquitectónicos relevantes en ADR.
- Mantener separados los datos ficticios de demostración y los datos reales.
- Revisar enlaces relativos cuando se muevan documentos.

## Flujo de contribución

El repositorio ya incluye [CONTRIBUTING.md](../CONTRIBUTING.md), [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md), plantillas de issues y Pull Requests, y CODEOWNERS. Esos archivos son la fuente primaria de las reglas de colaboración.

## Mantenimiento posterior a la entrega

La carpeta `post-submission-improvements` es documentación complementaria. Sus documentos no son especificaciones normativas nuevas ni modifican instrucciones de build, deploy o CI.
