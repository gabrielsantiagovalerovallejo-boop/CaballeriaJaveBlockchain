# Software quality and maintainability assessment

## Criterios de lectura

Esta evaluación es cualitativa y documental. No representa una medición automatizada ni un resultado de benchmark.

| Área | Evidencia disponible | Consideración |
|---|---|---|
| Separación de responsabilidades | Contratos separados, paquete común, demo y herramientas. | Revisar límites al modificar interfaces compartidas. |
| Pruebas | Suites Rust, Python y Node.js. | La existencia de pruebas no implica cobertura completa. |
| Automatización | Workflows de CI y release. | Consultar su configuración para conocer qué ejecutan realmente. |
| Especificaciones | ADR, esquemas, referencias de eventos y almacenamiento. | Mantenerlas sincronizadas con los contratos. |
| Trazabilidad | Manifiestos y evidencia de transacciones. | Diferenciar simulación, transacción broadcast y estado consultado. |
| Mantenibilidad | README por componentes y guías de contribución. | Evitar documentación duplicada y mantener enlaces. |

## Principios de calidad

- Una afirmación técnica debe apuntar a una fuente verificable.
- Las limitaciones deben permanecer visibles.
- Los errores públicos y esquemas de eventos requieren compatibilidad deliberada.
- Los cambios de almacenamiento necesitan una estrategia de migración.
- Las integraciones externas deben tener límites explícitos.
- Los ejemplos deben utilizar datos ficticios y no exponer credenciales.

## Patrones de diseño

No se atribuyen patrones formales al código sin revisar su implementación. La arquitectura documentada sí muestra separación de contratos, interfaz compartida, eventos como evidencia y lectores de solo lectura.
