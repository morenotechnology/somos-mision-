# Activación del registro IPUC

Proyecto de destino: Somos Misión, `nthvztmrqhyaijulhinb`. El catálogo es público. No contiene perfiles, teléfonos ni direcciones particulares.

1. Generar el SQL completo con `python3 scripts/church_migration.py`. La plantilla `official_churches.sql` sola **no** es una migración ejecutable: el generador incluye las 5.189 sedes y el contador público.
2. Ejecutar el archivo generado de principio a fin en el SQL Editor del proyecto, en una única transacción. Primero puede ensayarse sustituyendo el **último** `commit;` por `rollback;`. Requiere las migraciones previas de permisos, seguimiento de superadmin, registro y contador de esta aplicación.
3. Verificar los indicadores devueltos: sedes, asignaciones seguras, perfiles pendientes y participantes activos. Si hay un error, la carga completa se revierte. No desplegar el nuevo frontend antes de este paso.
4. Publicar el frontend; comprobar la búsqueda por municipio, el estado pastoral pendiente y «Superadmin → Verificar pastores». En «Iglesias por confirmar» se resuelven las antiguas afiliaciones sin correspondencia única. No se conceden permisos editoriales. El código de referencia y el disparador de la primera publicación compartida no se modifican.
5. Para un canal de difusión distinto de la comunidad existente, configurar `VITE_WHATSAPP_CHANNEL_URL` con la URL oficial y reconstruir. La preferencia del aviso se guarda por destino y dispositivo.

Las sedes usan identificadores negativos estables que no interfieren con los registros históricos. Los nombres sin coincidencia y las sedes antiguas no se eliminan. El esquema privado `church_migration_private` conserva los campos de afiliación originales y las definiciones anteriores de registro y contador; una restauración debe preservar las selecciones manuales posteriores. No reejecutar los parches históricos de creación libre de congregaciones después de esta migración.

Después de la migración base, aplica `church_proposals.sql` (también si se reinstala la base). Incorpora IPUC Asturias, Cartagena, distrito 19 y el flujo de propuestas. Las 5.189 sedes originales se conservan en el archivo importado; las altas aprobadas se consultan al abrir el buscador. Una solicitud pendiente está en el perfil privado, no en el directorio público. En «Superadmin → Iglesias por confirmar» se puede aprobar, vincular a una sede existente o rechazar sin bloquear la cuenta. La verificación pastoral es independiente.

La prueba local se ejecuta con `PGLITE_MODULE=/ruta/a/pglite/dist/index.js node scripts/test_church_migration.mjs`; solo usa registros sintéticos y PostgreSQL en memoria. Para regenerar el catálogo se usa `scripts/import_congregations.py` con el Excel original. La guía y la tarjeta se generan con `scripts/make_network_guide.py`.
