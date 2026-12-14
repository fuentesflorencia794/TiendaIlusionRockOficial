# Ilusión Rock — entrega técnica inicial

## Ver localmente
Descomprimir, abrir la carpeta en VS Code y usar Live Server sobre index.html. Alternativa: desde la terminal de la carpeta, `python -m http.server 8000` y abrir http://localhost:8000. No abrir por doble clic: los módulos y fetch requieren HTTP. El catálogo de muestra usa fotos reales aportadas; precios, talles y stock quedan a confirmar. La bolsa y favoritos se guardan en el navegador. Los pedidos y personalizados se consultan por WhatsApp; no hay cobro automático ni reserva de stock.

## Activar el panel real
1. Crear un proyecto Supabase a nombre del cliente. En SQL Editor ejecutar database.sql y luego seed.sql una sola vez, en un proyecto nuevo.
2. En Authentication > Users crear las cuentas de los dueños con contraseñas únicas; deshabilitar el registro público en la configuración de Auth. Copiar cada UUID y ejecutar en SQL Editor: `insert into public.admins(user_id) values ('UUID-DE-USUARIO');` (reemplazar el valor).
3. En config.js completar URL y KEY con Project URL y clave publishable (o anon). Jamás incluir service_role o secret key. La seguridad depende de las políticas RLS, no de ocultar admin.html.
4. Publicar toda la carpeta como sitio estático (Netlify, por ejemplo). La tienda queda en / y el panel en /admin.html. Entregar URLs y cuentas; no enviar contraseñas por canales públicos. La cuenta y dominio deberían pertenecer al cliente.
5. Probar con cuenta autorizada: editar, agregar fotos, guardar y abrir la tienda en otro navegador. Probar sin sesión y con una cuenta no autorizada: deben fallar las escrituras. Revisar el catálogo y confirmar precios, talles, stock, envíos, políticas comerciales y derechos de uso de estampas antes del lanzamiento.

## Uso del panel
Entrar en admin.html, iniciar sesión, cargar nombre, categoría, descripción, precio, stock total, talles y fotos (JPG/PNG/WebP hasta 5 MB). Guardar. Editar desde el listado; desmarcar Visible para ocultar sin borrar. Las fotos nuevas se agregan a las anteriores; para reemplazar o eliminar fotos existentes se requiere mantenimiento técnico en esta versión. Stock es total, no por talle. Los pedidos por WhatsApp no descuentan stock automáticamente. No cargar fotos personales sensibles: el almacenamiento de productos es público.

## Archivos
index.html: tienda; styles.css: diseño; shop.js: catálogo, filtros, favoritos, bolsa y WhatsApp; admin.html y admin.js: panel; config.js: conexión; catalog.json: muestra; assets: fotos; database.sql: tablas y permisos; seed.sql: catálogo inicial.

## Pendientes antes de producción
Conexión y pruebas reales con Supabase, revisión móvil en dispositivos, dominio, precios y stock, fotografías originales sin interfaz de Instagram cuando estén disponibles, condiciones de compra/devolución y privacidad. Mercado Pago automático exige backend, validación de importes, webhook y gestión de pedidos; no incluido. No se han verificado derechos sobre logos de bandas. No compartir credenciales de administración con compradores.
