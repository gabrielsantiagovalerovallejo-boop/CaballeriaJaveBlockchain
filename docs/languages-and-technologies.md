# Lenguajes y tecnologías de implementación

## Distribución del código

La distribución reportada por GitHub para este repositorio es la siguiente:

| Lenguaje / formato | Participación |
|---|---:|
| Rust | 46.2% |
| Python | 43.0% |
| TypeScript | 5.7% |
| Shell | 4.4% |
| Makefile | 0.7% |
| **Total** | **100%** |

Estos porcentajes representan la composición del código detectada por GitHub en el repositorio. No equivalen necesariamente al tiempo invertido, la importancia funcional ni el peso en tiempo de ejecución de cada tecnología.

## ¿Por qué se utilizó cada lenguaje?

### Rust — 46.2%

Rust es el lenguaje principal de la capa de contratos inteligentes. Los contratos Soroban del proyecto —incluidos `budget-treasury` y `kyc-registry`— están implementados en Rust y utilizan `soroban-sdk`.

Se eligió para implementar la lógica que debe ejecutarse y validarse en la blockchain: estados KYC/KYB, permisos de verificadores, expiración y revocación de verificaciones, eventos, almacenamiento y condiciones que protegen la operación `fund`. Su tipado estático, manejo explícito de errores y garantías de seguridad de memoria resultan adecuados para código financiero que debe ser predecible y auditable. Además, Rust permite compilar los contratos a WebAssembly (WASM), el formato de ejecución utilizado por Soroban.

### Python — 43.0%

Python se utiliza principalmente en la capa de integración, automatización y validación. En el proyecto implementa clientes y ejemplos para interactuar con el anchor, realizar el flujo de autenticación SEP-10, enviar y consultar solicitudes SEP-12, y operar con los estados del registro KYC/KYB.

También se utiliza en las pruebas automatizadas y en scripts de mantenimiento del repositorio: validación de manifiestos de despliegue, esquemas, consistencia de eventos e interfaces, códigos de error, políticas TTL, documentación y configuración del workspace.

Se eligió por su ecosistema de librerías, legibilidad y rapidez para desarrollar herramientas de integración y pruebas. Complementa a Rust: Python coordina y verifica flujos externos, mientras que las reglas críticas de autorización se ejecutan en los contratos Soroban.

### TypeScript — 5.7%

TypeScript se utiliza para el cliente de invocación de `budget-treasury`, ubicado en `bindings/typescript/budget-treasury`. Esta capa ofrece una interfaz tipada para construir e invocar operaciones del contrato desde aplicaciones JavaScript/TypeScript, utilizando el Stellar SDK.

Se eligió para facilitar la integración del contrato con aplicaciones web o servicios Node.js, reduciendo errores en los parámetros y estructuras intercambiadas. TypeScript aporta tipos estáticos sobre el ecosistema JavaScript y permite generar una distribución reutilizable del binding.

### Shell — 4.4%

Los scripts Shell automatizan tareas operativas que conectan las herramientas del entorno de desarrollo con Stellar CLI y Cargo. En el repositorio se utilizan para compilar contratos, desplegar contratos en la red seleccionada y generar bindings.

Se eligió porque permite orquestar comandos del sistema y herramientas de línea de comandos de forma reproducible, reduciendo pasos manuales y manteniendo procedimientos operativos consistentes.

### Makefile — 0.7%

El Makefile define comandos de alto nivel para ejecutar tareas comunes del proyecto, como `make test`, `make test-kyc`, `make lint`, `make build` y `make ci`. También agrupa verificaciones de integridad del repositorio y pasos de generación de bindings.

Aunque GitHub lo incluye en la distribución del repositorio, Makefile no es un lenguaje de programación de propósito general como Rust o Python: es un formato de configuración para GNU Make. Se incluye porque centraliza y documenta los comandos de desarrollo y calidad en una interfaz consistente para el equipo.

## Cómo trabajan en conjunto

La selección de tecnologías responde a una separación de responsabilidades:

1. **Rust** implementa las reglas que deben imponerse en la blockchain mediante contratos Soroban.
2. **Python** conecta el sistema con el anchor SEP-10/SEP-12, automatiza operaciones auxiliares y ejecuta pruebas y verificaciones.
3. **TypeScript** expone un cliente tipado para que aplicaciones JavaScript/Node.js puedan invocar los contratos.
4. **Shell** automatiza compilación, despliegue y generación de artefactos.
5. **Makefile** reúne las tareas habituales en comandos reproducibles y facilita ejecutar las comprobaciones de calidad.

Esta arquitectura evita concentrar toda la solución en un solo lenguaje: cada tecnología se utiliza donde ofrece una ventaja concreta y las distintas capas se validan mediante las tareas automatizadas del repositorio.

## Evidencia en el repositorio

- Contratos Rust: `contracts/*/src/` y dependencias Soroban en `Cargo.toml`.
- Integraciones y pruebas Python: `examples/`, `tests/`, `scripts/` y `requirements-kyc.txt`.
- Cliente TypeScript: `bindings/typescript/budget-treasury/src/index.ts`.
- Automatización Shell: `scripts/build.sh`, `scripts/deploy.sh`, `scripts/deploy-kyc-registry.sh` y `scripts/generate-bindings.sh`.
- Orquestación de tareas: `Makefile`.
- Integración continua: `.github/workflows/ci.yml` y `.github/workflows/release.yml`.

La configuración de CI confirma esta separación: ejecuta pruebas y análisis de Rust, pruebas y validaciones Python, pruebas de ejemplos Node.js y la compilación del binding TypeScript; además, utiliza los scripts y comandos del repositorio para construir los contratos WASM.
