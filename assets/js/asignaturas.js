/**
 * asignaturas.js — Módulo de Gestión de Asignaturas.
 */
(function () {
  let asignaturasCache = [];
  let cursosCache = [];

  const tabla = document.getElementById('tablaAsignaturas');
  const emptyState = document.getElementById('asignaturasEmptyState');
  const inputBuscar = document.getElementById('buscarAsignatura');
  const filtroCurso = document.getElementById('filtroCursoAsig');
  const selectCursoModal = document.getElementById('asignaturaCurso');

  async function cargar() {
    [asignaturasCache, cursosCache] = await Promise.all([db.getAll('asignaturas'), db.getAll('cursos')]);
    asignaturasCache.sort((a, b) => a.nombre.localeCompare(b.nombre));
    poblarSelectsCursos();
    render();
  }

  function poblarSelectsCursos() {
    const opciones = cursosCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('');
    filtroCurso.innerHTML = '<option value="">Curso (todos)</option>' + opciones;
    selectCursoModal.innerHTML = cursosCache.length
      ? opciones
      : '<option value="">Crea un curso primero</option>';
  }

  function nombreCurso(id) {
    const c = cursosCache.find((x) => x.id === id);
    return c ? c.nombre : '—';
  }

  function render() {
    const texto = (inputBuscar.value || '').toLowerCase().trim();
    const cursoId = filtroCurso.value;

    const filtradas = asignaturasCache.filter((a) => {
      const coincideTexto = !texto || `${a.nombre} ${a.codigo || ''}`.toLowerCase().includes(texto);
      const coincideCurso = !cursoId || a.cursoId === cursoId;
      return coincideTexto && coincideCurso;
    });

    if (!filtradas.length) {
      tabla.innerHTML = '';
      emptyState.innerHTML = `<div class="empty-state"><i class="fa-solid fa-book"></i><p>${cursosCache.length ? 'No se encontraron asignaturas.' : 'Crea un curso antes de agregar asignaturas.'}</p></div>`;
      return;
    }
    emptyState.innerHTML = '';

    tabla.innerHTML = filtradas.map((a) => `
      <tr>
        <td><span class="color-dot" style="background:${a.color || '#16a34a'}"></span></td>
        <td><strong>${Utils.escapeHtml(a.nombre)}</strong></td>
        <td>${Utils.escapeHtml(a.codigo || '—')}</td>
        <td>${Utils.escapeHtml(nombreCurso(a.cursoId))}</td>
        <td>${a.horas || '—'}</td>
        <td>
          <div class="data-table__acciones">
            <button class="icon-btn btn--sm" title="Editar" onclick="AsignaturasModulo.editar('${a.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="icon-btn btn--sm" title="Eliminar" onclick="AsignaturasModulo.eliminar('${a.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');
  }

  function abrirNueva() {
    if (!cursosCache.length) {
      App.toast('Primero debes crear al menos un curso', 'warning');
      return;
    }
    document.getElementById('formAsignatura').reset();
    document.getElementById('asignaturaId').value = '';
    document.getElementById('asignaturaColor').value = '#16a34a';
    document.getElementById('modalAsignaturaTitulo').innerHTML = '<i class="fa-solid fa-book"></i> Nueva asignatura';
    App.abrirModal('modalAsignatura');
  }

  function editar(id) {
    const a = asignaturasCache.find((x) => x.id === id);
    if (!a) return;
    document.getElementById('asignaturaId').value = a.id;
    document.getElementById('asignaturaNombre').value = a.nombre || '';
    document.getElementById('asignaturaCodigo').value = a.codigo || '';
    document.getElementById('asignaturaCurso').value = a.cursoId || '';
    document.getElementById('asignaturaHoras').value = a.horas || '';
    document.getElementById('asignaturaColor').value = a.color || '#16a34a';
    document.getElementById('asignaturaCompetencias').value = a.competencias || '';
    document.getElementById('asignaturaRA').value = a.resultadosAprendizaje || '';
    document.getElementById('asignaturaDescripcion').value = a.descripcion || '';
    document.getElementById('modalAsignaturaTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar asignatura';
    App.abrirModal('modalAsignatura');
  }

  async function eliminar(id) {
    const ok = await App.confirmar('¿Eliminar esta asignatura?', 'Eliminar asignatura');
    if (!ok) return;
    await db.softDelete('asignaturas', id);
    App.toast('Asignatura eliminada', 'success');
    await cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    const nombre = document.getElementById('asignaturaNombre').value.trim();
    const cursoId = document.getElementById('asignaturaCurso').value;
    if (!nombre || !cursoId) {
      App.toast('Completa los campos obligatorios (*)', 'warning');
      return;
    }
    const id = document.getElementById('asignaturaId').value;
    const registro = {
      nombre, cursoId,
      codigo: document.getElementById('asignaturaCodigo').value.trim(),
      horas: Number(document.getElementById('asignaturaHoras').value) || 0,
      color: document.getElementById('asignaturaColor').value,
      competencias: document.getElementById('asignaturaCompetencias').value.trim(),
      resultadosAprendizaje: document.getElementById('asignaturaRA').value.trim(),
      descripcion: document.getElementById('asignaturaDescripcion').value.trim(),
    };
    if (id) {
      const existente = asignaturasCache.find((x) => x.id === id);
      await db.put('asignaturas', { ...existente, ...registro, id });
      App.toast('Asignatura actualizada', 'success');
    } else {
      await db.add('asignaturas', registro);
      App.toast('Asignatura creada', 'success');
    }
    App.cerrarModal('modalAsignatura');
    await cargar();
  }

  document.getElementById('btnNuevaAsignatura').addEventListener('click', abrirNueva);
  document.getElementById('formAsignatura').addEventListener('submit', guardar);
  document.getElementById('btnGuardarAsignatura').addEventListener('click', () => document.getElementById('formAsignatura').requestSubmit());
  inputBuscar.addEventListener('input', Utils.debounce(render, 200));
  filtroCurso.addEventListener('change', render);

  window.AsignaturasModulo = { editar, eliminar };
  document.addEventListener('DOMContentLoaded', cargar);
})();
