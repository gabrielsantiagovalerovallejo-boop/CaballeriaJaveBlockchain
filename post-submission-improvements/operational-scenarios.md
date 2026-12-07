# Operational scenarios

Los siguientes escenarios describen recorridos conceptuales basados en las capacidades documentadas. No representan nuevas pruebas ni transacciones.

## Incorporación de donante

1. Se abre un caso KYC en el sistema externo.
2. Se autentica control de cuenta mediante SEP-10.
3. Se consulta el estado SEP-12.
4. Un revisor confirma el vínculo entre expediente y dirección.
5. Un verificador autorizado registra la decisión KYC.
6. Se consulta el estado on-chain y se reconcilia el evento.

## Incorporación de fundación

El flujo es equivalente, pero utiliza el tipo KYB y verifica la entidad legal y la autoridad de sus representantes conforme a la política externa aplicable.

## Incorporación de verificador

El primario concede una delegación. La acción emite el evento correspondiente. Para rotar al primario, el actual propone una dirección y el sucesor debe aceptar con su propia autorización.

## Acreditación expirada

Cuando el ledger actual alcanza o supera `expires_at_ledger`, una aprobación deja de satisfacer la condición de verificación. La tesorería rechaza el fondeo contable si cualquiera de los dos lados no está activo.

## Acreditación revocada

Un verificador autorizado actualiza el estado a `Revoked`. La decisión anterior permanece en la historia pública; la revocación no borra eventos ni expedientes externos.

## Contraparte no coincidente

Si la dirección del donante o la fundación configurada no corresponde al sujeto aprobado, la consulta de par no satisface la condición. El registro no realiza una inferencia de identidad para corregir la discrepancia.

## Rechazo o información pendiente

Un resultado SEP-12 `REJECTED`, `PROCESSING` o `NEEDS_INFO` no equivale a aprobación. La guía operativa describe cómo reflejar esos resultados sin conservar una aprobación anterior como si siguiera vigente.

Fuentes: [operations runbook](../docs/kyc-kyb-operations.md) y [contract README](../contracts/kyc-registry/README.md).
