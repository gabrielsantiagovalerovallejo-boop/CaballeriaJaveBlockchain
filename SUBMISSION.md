# PACTO — Entrega del reto KYC/KYB

**Proyecto:** PACTO  
**Equipo:** Juanda y Santi  
**Hackathon:** Legacy Ledger · Truway × Comunidad JaveBlockchain · BAF × Stellar  
**Track:** KYC/KYB  
**Red:** Stellar Testnet  
**Repositorio:** [santimaxx/CaballeriaJaveBlockchain](https://github.com/santimaxx/CaballeriaJaveBlockchain)  
**Demo en producción:** [https://caballeriajaveblockchain-santimaxx.vercel.app](https://caballeriajaveblockchain-santimaxx.vercel.app)

## 1. Resumen ejecutivo

**PACTO es una capa de confianza verificable para relaciones de donación.** Permite representar por separado la verificación KYC de un donante y la verificación KYB de una fundación u organización receptora, registrar decisiones y vigencias en Stellar y utilizar ambas aprobaciones como condición de autorización antes de que una tesorería acepte su operación contable de fondeo.

La propuesta responde al reto KYC/KYB con una combinación de protocolos del ecosistema Stellar (SEP-10 y SEP-12), un contrato Soroban de registro de verificaciones, una integración con la tesorería Proof of Spend y una demo web pública de solo lectura.

## 2. Problema, propuesta y valor

En una donación no basta con conocer a quien aporta: también importa verificar a la organización que recibe y administra los recursos. PACTO separa esas dos comprobaciones y las hace consultables como estados on-chain con vigencia, revocación y atribución del verificador.

La información personal y los expedientes permanecen fuera de la cadena. En Stellar se publica la decisión mínima necesaria para que una contraparte o una aplicación pueda comprobar si el estado está aprobado y vigente.

## 3. Recorrido de la solución

1. **Autenticación — SEP-10:** la cuenta Stellar demuestra control ante un anchor y obtiene una sesión autenticada.
2. **Expediente — SEP-12:** se envían o consultan los perfiles ficticios de donante y fundación con el proveedor. El ejercicio registrado recibió `ACCEPTED` para ambos.
3. **Revisión humana:** una persona autorizada revisa el resultado y confirma la relación entre el expediente del proveedor y la dirección Stellar.
4. **Registro on-chain:** el verificador autorizado registra KYC o KYB en `kyc-registry`, con estado y expiración. Se admiten revocaciones y delegados autorizados.
5. **Autorización de fondeo:** `budget-treasury` consulta `is_pair_verified`; si el KYC del donante o el KYB de la fundación configurada no están aprobados y vigentes, `fund` se rechaza.
6. **Consulta pública:** la demo PACTO lee el registro y permite inspeccionar seis transacciones históricas y probar otras direcciones públicas.

## 4. Demo pública

**[Abrir PACTO en producción](https://caballeriajaveblockchain-santimaxx.vercel.app)**

La interfaz muestra el estado actual de KYC del donante y KYB de la fundación, el resultado conjunto, la referencia del ledger y la evidencia histórica. Actualiza automáticamente cada 10 segundos, permite refresco manual, muestra hora local/UTC y ofrece una herramienta de consulta por dirección Stellar pública.

La aplicación no conecta una wallet, no pide claves, no firma ni transmite transacciones y no ejecuta `fund` ni `set_status`. El mensaje “Donación permitida” representa únicamente la condición del registro; no prueba que una transferencia haya ocurrido.

Para ejecutarla localmente:

```bash
cd web
python3 -m http.server 8080
```

## 5. Contratos y despliegue

Los identificadores oficiales, hashes WASM, revisiones de código y configuración están en [`deployments/testnet.json`](deployments/testnet.json).

| Componente | ID de Testnet | Función |
|---|---|---|
| `kyc-registry` | `CD6KKQUGBQFIC7KDJFRDIFBW7OAJFG6QWJCFNE3DDO7DUDHYU4TVJ7AX` | Registro de estados KYC/KYB, vigencia, revocación y verificadores |
| `budget-treasury` v0.5.0 | `CDU4LTBTYOCAJ3OXBGW4FACCGRZVJ4C2W7T2CJCHPN3XPBY5R63FEOPR` | Tesorería Proof of Spend con puerta KYC/KYB obligatoria en `fund` |

### Evidencia pública

- [Donante KYC aprobado](https://stellar.expert/explorer/testnet/tx/6140557ccc454ddf919945edbb3c9c88b03e161f5589bdce967093d36d639eaf)
- [Fundación KYB aprobada](https://stellar.expert/explorer/testnet/tx/22fc76f41924eabc19829a28db9ce0d57431feffb22178f722a75ca79181a52f)
- [Fundación KYB revocada](https://stellar.expert/explorer/testnet/tx/df6bf2104cfd68e6519b4ad0a154fca5afb1ff15db6b419aef733dc4de484ec8)
- [Fundación KYB reaprobada](https://stellar.expert/explorer/testnet/tx/daaa2788ff8028a20e01a890d0345dbaaf45b3b42204b06aa66b77ddda005f98)
- [Donante KYC revocado](https://stellar.expert/explorer/testnet/tx/84f0ab7cb879ea795312e8b74cfb758eee804ccb0e6c138274d3e1b7f32c8ee5)
- [Donante KYC reaprobado](https://stellar.expert/explorer/testnet/tx/f8c40298f3d37b1bc7642b59e4ccac1ccb18933fa59a45365880c29a3599c4fb)

## 6. Alcance y limitaciones declaradas

PACTO es una demostración de hackathon sobre Stellar Testnet. Los siguientes puntos son importantes para interpretar correctamente la evidencia:

- Los WASM desplegados tienen `build_verified: false` y no cuentan con atestación de procedencia SEP-55.
- El flujo SEP-10/SEP-12 con perfiles ficticios se ejecutó y ambos envíos SEP-12 recibieron `ACCEPTED`. Las decisiones históricas del registro se escribieron con `set_status`, no mediante sincronización automática SEP-12 → `kyc_attest`.
- Las pruebas de éxito y rechazo de `fund` fueron simulaciones CLI con `--send=no`; no se transmitió una transacción de fondeo en esas comprobaciones.
- SEP-10 prueba control de cuenta, no identidad legal. Vincular el expediente SEP-12 con la dirección Stellar exige revisión humana externa.
- El control protege la función contable `fund`; no bloquea transferencias directas de tokens a la dirección del contrato.
- No es una implementación Mainnet, una certificación de cumplimiento legal, un servicio productivo de KYC ni una auditoría de seguridad independiente.

## 7. Navegación para evaluación

1. Leer el [README principal](README.md) para comprender PACTO y su arquitectura.
2. Abrir la [demo pública](https://caballeriajaveblockchain-santimaxx.vercel.app).
3. Revisar la [visión integral de PACTO](docs/pacto-project-overview.md).
4. Consultar la [guía técnica KYC/KYB](docs/kyc-kyb.md) y la [matriz de evidencias](docs/kyc-kyb-evaluation-matrix.md).
5. Contrastar los contratos desplegados y su configuración en [`deployments/testnet.json`](deployments/testnet.json).

## 8. Equipo, contexto y licencia

PACTO fue construido por **Juanda y Santi** como respuesta al track KYC/KYB de Legacy Ledger, con el contexto de impacto social del reto. El repositorio incluye la implementación técnica, herramientas, demo y documentación de soporte. Se distribuye bajo [Apache License 2.0](LICENSE).

Agradecemos a **Truway**, **Comunidad JaveBlockchain**, **The Blockchain Acceleration Foundation (BAF)**, **Stellar** y a los mentores y participantes que hicieron posible la experiencia.
