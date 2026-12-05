# Vistas guardadas y reportes de inventario

El propietario puede guardar combinaciones de filtros del inventario con un nombre, volver a consultarlas y descargar sus resultados como Excel. Las vistas son privadas y consultan información actualizada: no son instantáneas históricas ni archivos almacenados.

## Uso

1. En `/inventory`, aplica filtros, busca un código o selecciona una pestaña de revisión distinta de Todos.
2. Pulsa **Guardar vista**, escribe un nombre y guarda.
3. En **Reportes → Inventario** (`/reports/inventory`), pulsa **Ver reporte** para consultar sus resultados, renómbrala, elimínala o descarga su Excel. El nombre también sigue siendo un acceso a la vista.
4. Una vista se abre en `/reports/inventory/:reportId`. Puedes ajustar los filtros y pulsar **Guardar cambios de la vista**, o **Guardar como nueva** para crear una copia.

Las acciones están dentro de la barra de la tabla. **Descargar Excel** está disponible con o sin filtros. **Guardar vista** aparece únicamente si hay una selección personalizada: búsqueda, filtros restrictivos o una pestaña de revisión. Los valores generales por defecto, el número de página y el tamaño de página no habilitan el guardado.

En una vista guardada, **Guardar cambios de la vista** aparece únicamente cuando cambia su configuración. Reordenar las mismas selecciones o seleccionar todos los valores de un filtro no se considera un cambio efectivo. Se puede guardar la eliminación de filtros de una vista existente, pero no crear ni copiar una vista nueva sin filtros.

Los botones se muestran directamente cuando caben. Si el ancho disponible en la barra no alcanza, se agrupan en un Dropdown de HeroUI llamado **Acciones**. En móvil siempre se usa este menú. El cálculo responde al ancho real del contenedor, incluidos cambios de tamaño de la ventana y de la barra lateral. La medición de botones no expone controles duplicados al teclado o a lectores de pantalla. Durante la exportación se muestra progreso y se bloquea la repetición de la descarga.

El filtro **Estado de revisión** está disponible en el inventario y en las vistas guardadas. En **Todos** permite seleccionar Pendiente, En revisión, Aprobado, Suspendido o Rechazado. En las pestañas Aprobados, En revisión y Requieren atención, las opciones se limitan a los estados correspondientes a esa pestaña. Seleccionar todas sus opciones conserva el alcance original de la pestaña.

Para una vista de espacios aprobados y públicos: en **Todos → Filtros**, selecciona únicamente **Aprobado** en Estado de revisión y **Público** en Visibilidad. Ambos criterios se aplican juntos (AND), además del propietario actual y la exclusión de retirados. Guarda la vista con un nombre como «Aprobados públicos». Al abrirla o exportarla se conservan los dos criterios. El estado de revisión de la pestaña original también se conserva al guardar desde otra pestaña; en la vista guardada puede modificarse desde los filtros. Cambiar filtros no sobrescribe la vista automáticamente. La exportación desde una vista abierta usa sus filtros actuales, aunque todavía no se hayan guardado; desde la lista usa la configuración guardada.

El menú y las rutas requieren rol `owner`. Las operaciones comprueban que el perfil siga activo y conserve el rol. Admin/moderator no reciben acceso al inventario ni a estos reportes por su rol de moderación.

## Persistencia y permisos

`public.saved_reports` guarda `user_id`, nombre, tipo `inventory`, configuración versionada, y fechas. La configuración contiene filtros técnicos y orden de consulta (`created_at DESC, id DESC`), sin traducciones, SQL, paginación ni resultados.

- La base valida la versión, claves, tipos, enums y límites de filtros/nombre.
- Los clientes solo pueden insertar sus propias vistas y modificar nombre/configuración. No pueden reasignar propietario, cambiar IDs ni establecer timestamps.
- RLS restringe SELECT/INSERT/UPDATE/DELETE al propietario autenticado con rol owner y perfil activo.
- Las comprobaciones de rol reutilizan `private.user_has_any_role`. Los perfiles tienen permisos por columna: `roles` no es legible directamente por el cliente. El frontend reutiliza `profileService.getProfile`, sin ampliar grants.
- No se añadieron funciones `SECURITY DEFINER`. Las funciones de validación y timestamp son `SECURITY INVOKER` con `search_path` vacío.
- Actualizar o eliminar incluye `updated_at` como control de concurrencia. Si otra sesión cambió la vista, se pide recargar antes de continuar.
- La consulta del inventario se limita al usuario actual y excluye espacios `withdrawn`, además de respetar RLS. Los filtros guardados nunca conceden nuevos permisos.

Migraciones aplicadas al proyecto conectado:

- `20261204232023_inventory_saved_reports.sql`
- `20261205000303_fix_saved_reports_role_access.sql`

Los archivos coinciden con las versiones y sentencias del historial desplegado. No se deben reaplicar allí. Las diferencias históricas anteriores entre repositorio y Supabase siguen pendientes; no ejecutar reset ni reconstruir la base con este historial incompleto.

## Excel

ExcelJS `4.4.0` está fijado en `package.json` y `pnpm-lock.yaml` y se carga dinámicamente al exportar. El archivo `.xlsx` contiene tres hojas, traducidas al idioma seleccionado al iniciar la descarga:

- **Resumen:** nombre, filtros, inicio de generación en UTC, moneda y cantidades.
- **Espacios:** una fila por espacio, con código, tipo, ubicación, caras, altura, visibilidad y estados.
- **Caras:** una fila por cara, vinculada al código del espacio, con dimensiones, precio por periodo y días.

Los importes son números en MXN; cambiar idioma no convierte la moneda. `[15,31)` se muestra como días 15–30. El texto del usuario se escribe como texto, nunca como fórmula. No se exportan tokens de enlace compartido.

Se consultan todos los resultados filtrados, sin limitarse a la página visible. Se comparte la lógica de filtros con el listado de inventario y se recorren lotes mediante cursor compuesto, incluso si la API devuelve lotes más pequeños que los solicitados. La descarga se cancela si cambia la cuenta durante la operación.

Esta primera versión admite hasta 10,000 espacios y 100,000 caras. Si se supera el límite o se detectan caras incompletas, muestra un error sin descargar un archivo parcial. La exportación se realiza en el navegador y no conserva una instantánea transaccional: los datos pueden cambiar mientras se consultan los lotes. Para grandes volúmenes o reportes históricos se requerirá otro flujo.

## Verificación

```bash
pnpm install --frozen-lockfile
pnpm check:i18n
pnpm test
pnpm lint
pnpm build
```

Las pruebas Node cubren serialización y validación de filtros, versiones, búsqueda y estado de revisión, detección de filtros efectivos y comparación de selecciones sin depender de su orden, recorrido de varios lotes, límites y fallos de exportación, y lectura del Excel generado para comprobar hojas, tipos numéricos, rangos de días, idioma y exclusión de tokens.

`supabase/verification/saved_reports.sql` prueba en una transacción con usuarios generados: CRUD propio, aislamiento entre owners, propiedad inmutable, escrituras obsoletas, rechazo de configuración inválida, cuentas advertiser/admin/inactivas, metadata editable y acceso anónimo. Todos los datos de prueba se revierten con ROLLBACK. Se ejecuta con una conexión privilegiada; no reproduce el historial de migraciones.

La prueba en navegador con respuestas de API simuladas pasó guardado desde pestaña de revisión, edición explícita de filtros, navegación lista/detalle, recarga, renombrado, copia, eliminación, descarga XLSX, cambio de idioma, controles en móvil y bloqueo de rutas para advertiser/admin. No sustituye una prueba completa con una sesión real del propietario y sus datos.

Comprobación manual de integración:

1. Con un owner activo, guarda filtros desde cada pestaña y comprueba la vista tras recargar.
2. Cambia filtros sin guardar, revisa el aviso y descarga; guarda después y comprueba que el aviso desaparece.
3. Renombra, guarda una copia y elimina sin afectar los espacios.
4. Comprueba otro owner, cuentas sin rol owner y un perfil inactivo.
5. Exporta más de una página; valida filas, caras, precios y días.
6. Cambia entre español e inglés y revisa escritorio/móvil.

Los asesores de seguridad después de las migraciones no añadieron advertencias. Persisten dos advertencias previas, fuera del alcance de esta función:

- [Ejecución autenticada de get_profile como SECURITY DEFINER](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).
- [Protección contra contraseñas filtradas desactivada](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
