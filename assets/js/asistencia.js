/**
 * asistencia.js — Módulo de Control de Asistencia.
 * Regla MINERD aplicada: 2 tardanzas = 1 ausente, 2 excusas = 1 ausente.
 */
(function () {
  const ESTADOS = [
    { key: 'presente', label: 'Presente', clase: 'badge--success' },
    { key: 'ausente', label: 'Ausente', clase: 'badge--danger' },
    { key: 'tardanza', label: 'Tardanza', clase: 'badge--warning' },
    { key: 'excusa', label: 'Excusa', clase: 'badge--info' },
    { key: 'permiso', label: 'Permiso', clase: 'badge--info' },
  ];

  let cursosCache = [];
  let estudiantesCache = [];
  let asistenciaHoyCache = {}; // { estudianteId: estado }
  let chartAsistencia = null;

  const selectCurso = document.getElementById('asistenciaCurso');
  const inputFecha = document.getElementById('asistenciaFecha');
  const tabla = document.getElementById('tablaAsistenciaEstudiantes');
  const emptyState = document.getElementById('asistenciaEmptyState');

  const selectReporteCurso = document.getElementById('reporteCurso');
  const inputDesde = document.getElementById('reporteDesde');
  const inputHasta = document.getElementById('reporteHasta');

  /* ---------------------------- Utilidades de fecha ---------------------------- */
  function hoyISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function inicioMesISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }

  /* ---------------------------- Tabs ---------------------------- */
  function cambiarTab(tab) {
    document.getElementById('tabRegistrar').classList.toggle('hidden', tab !== 'registrar');
    document.getElementById('tabReportes').classList.toggle('hidden', tab !== 'reportes');
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('btn--primary', btn.dataset.tab === tab);
      btn.classList.toggle('btn--ghost', btn.dataset.tab !== tab);
    });
  }

  /* ---------------------------- Carga inicial ---------------------------- */
  async function cargar() {
    [cursosCache, estudiantesCache] = await Promise.all([db.getAll('cursos'), db.getAll('estudiantes')]);
    const opciones = cursosCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('');
    selectCurso.innerHTML = opciones || '<option value="">Crea un curso primero</option>';
    selectReporteCurso.innerHTML = opciones || '<option value="">Crea un curso primero</option>';
    inputFecha.value = hoyISO();
    inputDesde.value = inicioMesISO();
    inputHasta.value = hoyISO();
    await renderRegistro();
  }

  /* ---------------------------- Registrar asistencia ---------------------------- */
  async function renderRegistro() {
    const cursoId = selectCurso.value;
    const fecha = inputFecha.value;
    const estudiantesDelCurso = estudiantesCache.filter((e) => e.cursoId === cursoId && e.estado !== 'inactivo');

    if (!cursoId || !estudiantesDelCurso.length) {
      tabla.innerHTML = '';
      emptyState.innerHTML = `<div class="empty-state"><i class="fa-solid fa-clipboard-user"></i><p>No hay estudiantes activos en este curso.</p></div>`;
      return;
    }
    emptyState.innerHTML = '';

    const registrosCurso = await db.getAllByIndex('asistencia', 'cursoId', cursoId);
    asistenciaHoyCache = {};
    registrosCurso.filter((r) => r.fecha === fecha).forEach((r) => { asistenciaHoyCache[r.estudianteId] = r.estado; });

    tabla.innerHTML = estudiantesDelCurso
      .sort((a, b) => (a.apellido || '').localeCompare(b.apellido || ''))
      .map((e) => `
        <tr>
          <td>${e.foto ? `<img class="avatar" src="${e.foto}">` : `<div class="avatar">${Utils.iniciales(e.nombre, e.apellido)}</div>`}</td>
          <td>${Utils.escapeHtml(e.nombre)} ${Utils.escapeHtml(e.apellido)}</td>
          <td>${Utils.escapeHtml(e.matricula || '—')}</td>
          <td style="text-align:center;">
            <select class="filtro" data-estudiante="${e.id}" onchange="AsistenciaModulo.marcar('${e.id}', this.value)">
              ${ESTADOS.map((s) => `<option value="${s.key}" ${(asistenciaHoyCache[e.id] || 'presente') === s.key ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </td>
        </tr>`).join('');
  }

  function marcar(estudianteId, estado) {
    asistenciaHoyCache[estudianteId] = estado;
  }

  function marcarTodosPresentes() {
    document.querySelectorAll('#tablaAsistenciaEstudiantes select').forEach((sel) => {
      sel.value = 'presente';
      asistenciaHoyCache[sel.dataset.estudiante] = 'presente';
    });
    App.toast('Todos marcados como presentes (recuerda guardar)', 'info');
  }

  async function guardarAsistencia() {
    const cursoId = selectCurso.value;
    const fecha = inputFecha.value;
    if (!cursoId || !fecha) {
      App.toast('Selecciona curso y fecha', 'warning');
      return;
    }
    const registrosExistentes = await db.getAllByIndex('asistencia', 'cursoId', cursoId);

    const filas = document.querySelectorAll('#tablaAsistenciaEstudiantes select[data-estudiante]');
    for (const sel of filas) {
      const estudianteId = sel.dataset.estudiante;
      const estado = sel.value;
      const existente = registrosExistentes.find((r) => r.estudianteId === estudianteId && r.fecha === fecha);
      if (existente) {
        await db.put('asistencia', { ...existente, estado });
      } else {
        await db.add('asistencia', { cursoId, estudianteId, fecha, estado });
      }
    }
    App.toast('Asistencia guardada correctamente', 'success');
  }

  /* ---------------------------- Reportes ---------------------------- */
  function calcularResumen(registros) {
    const conteos = { presente: 0, ausente: 0, tardanza: 0, excusa: 0, permiso: 0 };
    registros.forEach((r) => { if (conteos[r.estado] !== undefined) conteos[r.estado]++; });
    const diasTrabajados = registros.length;
    const ausentesConvertidos = Math.floor(conteos.tardanza / 2) + Math.floor(conteos.excusa / 2);
    const ausentesEfectivos = conteos.ausente + ausentesConvertidos;
    const porcentaje = diasTrabajados ? Math.max(0, ((diasTrabajados - ausentesEfectivos) / diasTrabajados) * 100) : 0;
    return { ...conteos, diasTrabajados, ausentesEfectivos, porcentaje };
  }

  let ultimoReporte = [];

  async function generarReporte() {
    const cursoId = selectReporteCurso.value;
    const desde = inputDesde.value;
    const hasta = inputHasta.value;
    if (!cursoId) { App.toast('Selecciona un curso', 'warning'); return; }

    const estudiantesDelCurso = estudiantesCache.filter((e) => e.cursoId === cursoId);
    const registros = (await db.getAllByIndex('asistencia', 'cursoId', cursoId))
      .filter((r) => (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta));

    const tbody = document.getElementById('cuerpoReporteAsistencia');
    const emptyReporte = document.getElementById('reporteEmptyState');

    if (!estudiantesDelCurso.length) {
      tbody.innerHTML = '';
      emptyReporte.innerHTML = `<div class="empty-state"><i class="fa-solid fa-chart-column"></i><p>Este curso no tiene estudiantes.</p></div>`;
      renderResumenCurso(null);
      renderGrafico([]);
      return;
    }
    emptyReporte.innerHTML = '';

    ultimoReporte = estudiantesDelCurso.map((e) => {
      const propios = registros.filter((r) => r.estudianteId === e.id);
      const resumen = calcularResumen(propios);
      return { estudiante: e, ...resumen };
    }).sort((a, b) => (a.estudiante.apellido || '').localeCompare(b.estudiante.apellido || ''));

    tbody.innerHTML = ultimoReporte.map((f) => `
      <tr>
        <td>${Utils.escapeHtml(f.estudiante.nombre)} ${Utils.escapeHtml(f.estudiante.apellido)}</td>
        <td>${f.diasTrabajados}</td>
        <td>${f.presente}</td>
        <td>${f.ausentesEfectivos}</td>
        <td>${f.tardanza}</td>
        <td>${f.excusa}</td>
        <td><span class="badge ${f.porcentaje >= 85 ? 'badge--success' : f.porcentaje >= 70 ? 'badge--warning' : 'badge--danger'}">${f.porcentaje.toFixed(1)}%</span></td>
      </tr>`).join('');

    renderResumenCurso(ultimoReporte);
    renderGrafico(ultimoReporte);
  }

  function renderResumenCurso(reporte) {
    const cont = document.getElementById('resumenCursoAsistencia');
    if (!reporte || !reporte.length) {
      cont.innerHTML = `<p class="text-secondary">Genera un reporte para ver el resumen.</p>`;
      return;
    }
    const promedio = reporte.reduce((acc, f) => acc + f.porcentaje, 0) / reporte.length;
    const totalAusencias = reporte.reduce((acc, f) => acc + f.ausentesEfectivos, 0);
    cont.innerHTML = `
      <p><strong>Promedio de asistencia del curso:</strong> ${promedio.toFixed(1)}%</p>
      <p><strong>Estudiantes evaluados:</strong> ${reporte.length}</p>
      <p><strong>Total de ausencias efectivas:</strong> ${totalAusencias}</p>`;
  }

  function renderGrafico(reporte) {
    const canvas = document.getElementById('graficoAsistencia');
    if (!canvas || typeof Chart === 'undefined') return;
    if (chartAsistencia) chartAsistencia.destroy();
    chartAsistencia = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: reporte.map((f) => `${f.estudiante.nombre} ${f.estudiante.apellido}`.slice(0, 18)),
        datasets: [{ label: '% Asistencia', data: reporte.map((f) => Number(f.porcentaje.toFixed(1))), backgroundColor: '#2563eb' }],
      },
      options: { scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
    });
  }

  function exportarReporte() {
    if (!ultimoReporte.length) { App.toast('Genera un reporte primero', 'warning'); return; }
    const csv = Utils.arrayToCSV(
      ultimoReporte.map((f) => ({
        estudiante: `${f.estudiante.nombre} ${f.estudiante.apellido}`,
        diasTrabajados: f.diasTrabajados, presentes: f.presente, ausentes: f.ausentesEfectivos,
        tardanzas: f.tardanza, excusas: f.excusa, porcentaje: f.porcentaje.toFixed(1) + '%',
      })),
      [
        { key: 'estudiante', label: 'Estudiante' }, { key: 'diasTrabajados', label: 'Días trabajados' },
        { key: 'presentes', label: 'Presentes' }, { key: 'ausentes', label: 'Ausentes' },
        { key: 'tardanzas', label: 'Tardanzas' }, { key: 'excusas', label: 'Excusas' }, { key: 'porcentaje', label: '% Asistencia' },
      ]
    );
    Utils.descargarArchivo(csv, 'reporte-asistencia.csv', 'text/csv');
  }

  selectCurso.addEventListener('change', renderRegistro);
  inputFecha.addEventListener('change', renderRegistro);
  document.getElementById('btnMarcarTodosPresentes').addEventListener('click', marcarTodosPresentes);
  document.getElementById('btnGuardarAsistencia').addEventListener('click', guardarAsistencia);
  document.getElementById('btnGenerarReporte').addEventListener('click', generarReporte);
  document.getElementById('btnImprimirReporte').addEventListener('click', () => window.print());
  document.getElementById('btnExportarReporte').addEventListener('click', exportarReporte);

  window.AsistenciaModulo = { cambiarTab, marcar };
  document.addEventListener('DOMContentLoaded', cargar);
})();
