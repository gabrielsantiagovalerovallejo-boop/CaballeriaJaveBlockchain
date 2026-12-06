# Truway · KYC/KYB sobre Stellar

**Confianza verificable entre donantes y fundaciones, sin exponer datos personales.**

## Pitch de 30 segundos

Donar da miedo por una razón: no sabes si quien recibe tu dinero es quien dice ser, y la fundación tampoco sabe quién le dona. Construimos un flujo KYC/KYB de punta a punta sobre Stellar. El donante y la fundación se verifican con un anchor estándar (SEP-10 y SEP-12), la decisión queda registrada en un contrato Soroban y la tesorería solo permite fondear si ambas partes están vigentes. Si una verificación se revoca, el dinero se bloquea en el mismo instante, y cualquiera puede comprobarlo en la cadena sin ver un solo dato personal.

## El problema y nuestra solución

- **Problema:** la verificación de identidad suele vivir en sistemas cerrados. Donantes y fundaciones tienen que confiar a ciegas, y subir documentos a cada contraparte multiplica el riesgo de filtración.
- **Solución:** separamos la prueba de la privacidad. El anchor guarda los datos sensibles; Stellar guarda solo el resultado (aprobado, rechazado, revocado y hasta cuándo), firmado por un verificador autorizado.
- **Resultado:** la regla de cumplimiento deja de ser un proceso manual y se convierte en una condición del contrato que se aplica en cada donación.

## Cómo funciona

1. **SEP-10 — Autenticación:** la cuenta Stellar se autentica firmando un desafío y recibe un token JWT.
2. **SEP-12 — Verificación del cliente:** se envía la información del cliente al anchor, que responde con un estado como `ACCEPTED`, `NEEDS_INFO` o `REJECTED`.
3. **Registro — Decisión verificable:** un verificador autorizado escribe la decisión en `kyc-registry`, con vigencia y posibilidad de revocación.
4. **Tesorería — Control de fondeo:** `budget-treasury` consulta el registro y solo ejecuta `fund` si el KYC del donante y el KYB de la fundación están activos.
5. **Auditoría — Transparencia pública:** cualquier persona puede verificar el resultado con herramientas de solo lectura y consultar los eventos públicos.

## Cumplimiento de la rúbrica

| Criterio | Peso | Evidencia del proyecto |
|---|---:|---|
| Demo de verificación de punta a punta | 30 % | Un recorrido reproducible: cuenta Stellar → SEP-10 → SEP-12 → decisión en el registro Soroban → fondeo permitido o bloqueado. Desplegado en Testnet, con seis transacciones verificables en Stellar Expert (aprobación, revocación y re-aprobación para donante y fundación). |
| Uso de SEP-10 y SEP-12 | 25 % | Autenticación SEP-10 contra `testanchor.stellar.org` (desafío firmado → JWT) y envío SEP-12 de un donante y una fundación ficticios; ambos recibieron estado `ACCEPTED`. |
| Privacidad y seguridad | 20 % | En cadena solo se registran dirección, tipo (KYC/KYB), estado y vigencia. Datos personales, IDs de cliente, tokens y llaves quedan fuera de la cadena y de Git. El modelo contempla verificador principal, delegados, expiración, revocación y rotación en dos pasos, además de revisión interna de seguridad y modelo de amenazas. |
| Confianza donante–fundación | 15 % | El contrato revisa KYC del donante y KYB de la fundación en una sola consulta. Si cualquiera se revoca, `fund` falla con `Error #18` (`CounterpartyNotVerified`). |
| Commits y trabajo en equipo | 10 % | Historial público en GitHub con trabajo atribuible de ambos integrantes, más de 130 commits de un integrante en la auditoría del repositorio, cambios incrementales, pruebas y documentación. |

## Prueba en vivo: qué mostrar

- **Contratos desplegados en Testnet:**
  - `kyc-registry`: `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` · [Despliegue en Stellar Expert](https://stellar.expert/explorer/testnet/tx/b08913fc5e4034f6bfc601782f705d83810fb3e2dfd002e6d91aa9c657357992).
  - `budget-treasury`: `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR` · [Despliegue en Stellar Expert](https://stellar.expert/explorer/testnet/tx/6b58ea821db4ff6ad38f4691f84fcff8c33de67820ad795031e6bbbf16bcf140).
- **Caso exitoso:** con el KYC del donante y el KYB de la fundación activos, la simulación de `fund` se aprueba.
- **Caso de bloqueo:** se revoca una de las dos verificaciones y `fund` falla con `Error #18`; al volver a aprobarla, el flujo vuelve a permitir el fondeo.
- **Calidad:** 43 pruebas Rust y 152 pruebas Python reportadas como exitosas.

## Transparencia: lo que es y lo que no es

Es una demostración en Testnet con datos ficticios, y lo decimos abiertamente porque la confianza empieza por ahí. Los chequeos de `fund` se ejecutan como simulaciones (`--send=no`), las decisiones del registro de esta demostración se fijaron con `set_status` y las compilaciones desplegadas son locales. El camino a producción está documentado: sincronización mediante `kyc_attest`, builds verificables y conexión con un proveedor KYC/KYB real.

## Cierre

No pedimos que confíen en nosotros. Pedimos que verifiquen: cada aprobación, cada revocación y cada bloqueo está en la cadena, y la privacidad de las personas queda fuera de ella.

---

**Nota de alcance:** este pitch describe el resultado demostrado en Stellar Testnet. SEP-10 acredita el control de una cuenta Stellar, no la identidad legal por sí solo; la asociación entre un caso SEP-12 y una dirección Stellar requiere revisión humana fuera de la cadena. Los resultados de `fund` descritos aquí son simulaciones y no transferencias broadcast.
