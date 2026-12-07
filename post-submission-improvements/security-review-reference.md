# Security review reference

## Áreas de revisión

- Autorización de funciones administrativas y de verificador.
- Separación entre primario y delegados.
- Rotación y revocación de claves.
- Vínculo entre identidad del proveedor y dirección Stellar.
- Protección de JWT, semillas y credenciales.
- Datos personales en eventos, logs y repositorio.
- Validación de parámetros y límites de entrada.
- Dependencias externas y artefactos de release.
- Compatibilidad de almacenamiento en upgrades.
- Puerta de fondeo y transferencias directas.
- Disponibilidad y retención de RPC/eventos.
- Manejo de documentos y hashes de soporte.

## Riesgos específicos

El contrato prueba qué clave autorizada registró una decisión, pero no la corrección de la revisión humana. El hash prueba coincidencia de bytes, no veracidad. SEP-10 prueba control de cuenta, no identidad legal. La puerta de fondeo no bloquea transferencias arbitrarias de tokens.

## Checklist

- [ ] Revisar alcance y versión exacta del código.
- [ ] Revisar permisos y firmas requeridas.
- [ ] Revisar almacenamiento, TTL y migraciones.
- [ ] Revisar eventos y datos públicos.
- [ ] Revisar scripts de despliegue y fuentes de artefactos.
- [ ] Revisar dependencias y licencias.
- [ ] Documentar hallazgos, severidad y evidencia.
- [ ] Distinguir revisión interna de auditoría independiente.

No se afirma que se haya ejecutado un análisis nuevo de vulnerabilidades. Fuentes: [SECURITY.md](../SECURITY.md) y [audits](../audits/README.md).
