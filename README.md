# MiDED — Sistema de Gestión Docente (MINERD · Técnico Profesional)

Sistema web 100% cliente para la gestión docente de un profesor de Educación
Secundaria Técnico Profesional (MINERD, República Dominicana). No usa backend,
PHP, Node ni bases de datos externas: todos los datos se guardan en el propio
navegador mediante **IndexedDB**, y el sitio se sirve como HTML/CSS/JS estático
generado con **Jekyll**, listo para **GitHub Pages**.

## Estado del proyecto — Fase 1

Esta primera fase entrega la **arquitectura completa del sistema** y los
módulos núcleo, totalmente funcionales:

- ✅ Arquitectura Jekyll (layouts, includes, datos) + capa de datos IndexedDB
  con el esquema completo de los 14 módulos (aunque solo algunos tengan UI aún).
- ✅ Dashboard con tarjetas estadísticas, próxima clase y temporizador en vivo.
- ✅ Módulo de **Cursos** (crear, editar, eliminar, duplicar, buscar, filtrar, color).
- ✅ Módulo de **Asignaturas** (vinculadas a curso, competencias, RA, horas).
- ✅ Módulo de **Estudiantes** (ficha completa, foto, filtros, exportar CSV).
- ✅ Módulo de **Horario** semanal (franjas configurables, asignación por celda).
- ✅ Tema claro/oscuro, sidebar responsive y colapsable, notificaciones (toasts).
- ✅ Respaldo y restauración completa del sistema en JSON.
- ✅ PWA básica (manifest + service worker con caché del app shell) — funciona sin internet.

Los módulos restantes (Planificaciones, Actividades, Incidencias, Asistencia,
Evaluación, Ruleta, Calendario, Documental, Reportes, Configuración) están
**mapeados en el menú como "Próximamente"** y su esquema de datos ya existe en
`assets/js/db.js`, listo para que la siguiente fase los implemente sin
migraciones ni cambios estructurales.

## Estructura del proyecto

```
mided/
├── _config.yml          # Configuración de Jekyll
├── _data/menu.yml        # Menú de navegación (editable sin tocar HTML)
├── _includes/             # sidebar.html, topbar.html
├── _layouts/default.html  # Layout único de la app
├── assets/
│   ├── css/main.css       # Sistema de diseño (variables, tema claro/oscuro)
│   ├── js/
│   │   ├── db.js           # Capa IndexedDB (esquema completo + CRUD genérico)
│   │   ├── utils.js         # Utilidades (fechas, CSV, base64, etc.)
│   │   ├── app.js            # Tema, sidebar, toasts, modales, próxima clase
│   │   ├── backup.js          # Exportar/importar respaldo JSON
│   │   ├── dashboard.js        # Lógica del panel principal
│   │   ├── cursos.js            # Módulo Cursos
│   │   ├── asignaturas.js        # Módulo Asignaturas
│   │   ├── estudiantes.js         # Módulo Estudiantes
│   │   └── horario.js              # Módulo Horario
│   └── icons/               # Iconos PWA (72px–512px)
├── pages/                # Cursos, Asignaturas, Estudiantes, Horario
├── index.html            # Dashboard (página de inicio)
├── 404.html
├── manifest.json          # Manifiesto PWA
└── service-worker.js       # Caché offline del app shell
```

## Cómo ejecutarlo localmente

Necesitas Ruby y Bundler instalados.

```bash
bundle install
bundle exec jekyll serve
```

Abre `http://localhost:4000`.

> Nota: como todo corre con `fetch`/IndexedDB del lado del navegador, **no
> puedes simplemente abrir los archivos HTML con doble clic** (protocolo
> `file://`); necesitas un servidor local, ya sea `jekyll serve` o cualquier
> servidor estático (`python3 -m http.server`, extensión "Live Server", etc.).

## Cómo publicarlo en GitHub Pages

1. Crea un repositorio en GitHub y sube el contenido de esta carpeta.
2. En **Settings → Pages**, selecciona la rama `main` (o `gh-pages`) como fuente.
3. Si tu sitio quedará en `usuario.github.io/nombre-repo` (no en un dominio
   raíz), edita `_config.yml` y pon `baseurl: "/nombre-repo"`. Además, en
   `manifest.json` ajusta `start_url` y las rutas de los íconos para incluir
   ese mismo prefijo (ese archivo no pasa por Liquid).
4. Espera unos minutos y tu sistema estará disponible en la URL de GitHub Pages.

## Respaldos

- **Exportar**: botón de nube en la barra superior, o desde el Dashboard
  ("Generar respaldo ahora"). Descarga un `.json` con todos los datos.
- **Restaurar**: se implementará la pantalla de Configuración en la Fase 2;
  mientras tanto, `Backup.importarDesdeArchivo(file, 'combinar' | 'reemplazar')`
  está disponible desde la consola del navegador para pruebas.

## Importante sobre IndexedDB

- Los datos son **locales a ese navegador y ese dispositivo**. Si cambias de
  navegador, de PC o borras los datos de navegación, perderás la información
  a menos que hayas hecho un respaldo.
- Se recomienda exportar un respaldo `.json` con frecuencia (semanal o al
  finalizar cada período).

## Próximos pasos (Fase 2 sugerida)

1. Planificaciones (diaria/semanal/mensual/por unidad) + exportación PDF/Word/TXT.
2. Actividades + modo presentación con temporizador.
3. Asistencia con cálculo automático de tardanzas/excusas y reportes.
4. Sistema de evaluación (RA, competencias, rúbricas, notas).
5. Incidencias, Ruleta de estudiantes, Calendario docente, Gestión documental,
   Reportes y Configuración.

## Tecnología usada

HTML5 · CSS3 (variables CSS, sin frameworks) · JavaScript ES6+ vanilla ·
Jekyll/Liquid · IndexedDB · Chart.js (CDN, ya cargado y listo para Fase 2) ·
Font Awesome (CDN) · Google Fonts (Inter).

Sin PHP, sin Node en producción, sin backend, sin bases de datos externas.
