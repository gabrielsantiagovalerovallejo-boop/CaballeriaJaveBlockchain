# Verifier governance and accreditation lifecycle

## Gobernanza de verificadores

El registro dispone de un verificador primario y delegados. El primario puede conceder o retirar delegaciones. La rotación del primario utiliza un proceso de propuesta y aceptación por la dirección sucesora; el primario actual puede cancelar una transferencia pendiente. Los delegados existentes permanecen activos tras la rotación.

Retirar un delegado impide futuras actualizaciones por ese delegado, pero no invalida automáticamente decisiones anteriores. Estas permanecen vigentes hasta expirar o ser actualizadas por un verificador autorizado.

## Ciclo de una acreditación

1. Apertura del caso fuera de la cadena.
2. Autenticación de control de cuenta mediante SEP-10.
3. Envío/consulta del expediente con SEP-12.
4. Revisión humana de la contraparte y del vínculo expediente-dirección.
5. Decisión del revisor.
6. Registro de `Approved`, `Rejected`, `Revoked` o estado no verificado, según el resultado.
7. Lectura de confirmación y reconciliación del evento.
8. Renovación mediante nueva revisión y vencimiento, o revocación cuando corresponda.

## Responsabilidad

La firma on-chain atribuye la actualización a una clave autorizada. No prueba por sí sola la calidad del proceso de revisión, la legitimidad legal de la entidad ni la exactitud de la evidencia externa.

## Fallos de gobernanza a considerar

- Clave de verificador comprometida.
- Revisor y aprobador concentrados en una sola persona.
- Vínculo incorrecto entre customer y dirección Stellar.
- Delegado no retirado oportunamente.
- Expiración excesivamente larga.
- Evidencia externa incompleta o fraudulenta.

La política operativa y los controles aplicables se detallan en [kyc-kyb-operations](../docs/kyc-kyb-operations.md) y [trust controls](../docs/kyc-kyb-trust-controls.md).
