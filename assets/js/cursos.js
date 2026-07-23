/**
 * cursos.js — Módulo de Gestión de Cursos.
 */
(function () {
  let cursosCache = [];
  let estudiantesPorCurso = {};

  const tabla = document.getElementById('tablaCursos');
  const emptyState = document.getElementById('cursosEmptyState');
  const inputBuscar = document.getElementById('buscarCurso');
  const filtroAnio = document.getElementById('filtroAnio');
  const filtroTurno = document.getElementById('filtroTurno');

  async function cargar() {
    const [cursos, estudiantes] = await Promise.all([db.getAll('cursos'), db.getAll('estudiantes')]);
    cursosCache = cursos.sort((a, b) => a.nombre.localeCompare(b.nombre));
    estudiantesPorCurso = {};
    estudiantes.forEach((e) => {
      estudiantesPorCurso[e.cursoId] = (estudiantesPorCurso[e.cursoId] || 0) + 1;
    });
    poblarFiltroAnios();
    render();
  }

  function poblarFiltroAnios() {
    const anios = [...new Set(cursosCache.map((c) => c.anioEscolar).filter(Boolean))];
    const actual = filtroAnio.value;
    filtroAnio.innerHTML = '<option value="">Año escolar (todos)</option>' +
      anios.map((a) => `<option value="${Utils.escapeHtml(a)}">${Utils.escapeHtml(a)}</option>`).join('');
    filtroAnio.value = actual;
  }

  function render() {
    const texto = (inputBuscar.value || '').toLowerCase().trim();
    const anio = filtroAnio.value;
    const turno = filtroTurno.value;

    const filtrados = cursosCache.filter((c) => {
      const coincideTexto = !texto || `${c.nombre} ${c.grado} ${c.seccion}`.toLowerCase().includes(texto);
      const coincideAnio = !anio || c.anioEscolar === anio;
      const coincideTurno = !turno || c.turno === turno;
      return coincideTexto && coincideAnio && coincideTurno;
    });

    if (!filtrados.length) {
      tabla.innerHTML = '';
      emptyState.innerHTML = `<div class="empty-state"><i class="fa-solid fa-chalkboard"></i><p>No se encontraron cursos. ${cursosCache.length ? 'Ajusta los filtros.' : 'Crea tu primer curso.'}</p></div>`;
      return;
    }
    emptyState.innerHTML = '';

    tabla.innerHTML = filtrados.map((c) => `
      <tr>
        <td><span class="color-dot" style="background:${c.color || '#2563eb'}"></span></td>
        <td><strong>${Utils.escapeHtml(c.nombre)}</strong></td>
        <td>${Utils.escapeHtml(c.grado || '—')}</td>
        <td>${Utils.escapeHtml(c.seccion || '—')}</td>
        <td><span class="badge badge--info">${Utils.escapeHtml(c.turno || '—')}</span></td>
        <td>${Utils.escapeHtml(c.anioEscolar || '—')}</td>
        <td>${estudiantesPorCurso[c.id] || 0}</td>
        <td>
          <div class="data-table__acciones">
            <button class="icon-btn btn--sm" title="Duplicar" onclick="CursosModulo.duplicar('${c.id}')"><i class="fa-regular fa-copy"></i></button>
            <button class="icon-btn btn--sm" title="Editar" onclick="CursosModulo.editar('${c.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="icon-btn btn--sm" title="Eliminar" onclick="CursosModulo.eliminar('${c.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');
  }

  function abrirNuevo() {
    document.getElementById('formCurso').reset();
    document.getElementById('cursoId').value = '';
    document.getElementById('cursoColor').value = '#2563eb';
    document.getElementById('modalCursoTitulo').innerHTML = '<i class="fa-solid fa-chalkboard"></i> Nuevo curso';
    App.abrirModal('modalCurso');
  }

  function editar(id) {
    const curso = cursosCache.find((c) => c.id === id);
    if (!curso) return;
    document.getElementById('cursoId').value = curso.id;
    document.getElementById('cursoNombre').value = curso.nombre || '';
    document.getElementById('cursoGrado').value = curso.grado || '';
    document.getElementById('cursoSeccion').value = curso.seccion || '';
    document.getElementById('cursoAnio').value = curso.anioEscolar || '';
    document.getElementById('cursoTurno').value = curso.turno || 'matutino';
    document.getElementById('cursoTutor').value = curso.tutor || '';
    document.getElementById('cursoColor').value = curso.color || '#2563eb';
    document.getElementById('cursoObservaciones').value = curso.observaciones || '';
    document.getElementById('modalCursoTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar curso';
    App.abrirModal('modalCurso');
  }

  async function duplicar(id) {
    const curso = cursosCache.find((c) => c.id === id);
    if (!curso) return;
    const copia = { ...curso };
    delete copia.id;
    copia.nombre = `${curso.nombre} (copia)`;
    await db.add('cursos', copia);
    App.toast('Curso duplicado', 'success');
    await cargar();
  }

  async function eliminar(id) {
    const ok = await App.confirmar('¿Eliminar este curso? Podrás recuperarlo desde la papelera del sistema.', 'Eliminar curso');
    if (!ok) return;
    await db.softDelete('cursos', id);
    App.toast('Curso eliminado', 'success');
    await cargar();
  }

  async function guardar(e) {
    e.preventDefault();
    const nombre = document.getElementById('cursoNombre').value.trim();
    const grado = document.getElementById('cursoGrado').value.trim();
    const anioEscolar = document.getElementById('cursoAnio').value.trim();
    if (!nombre || !grado || !anioEscolar) {
      App.toast('Completa los campos obligatorios (*)', 'warning');
      return;
    }

    const id = document.getElementById('cursoId').value;
    const registro = {
      nombre, grado, anioEscolar,
      seccion: document.getElementById('cursoSeccion').value.trim(),
      turno: document.getElementById('cursoTurno').value,
      tutor: document.getElementById('cursoTutor').value.trim(),
      color: document.getElementById('cursoColor').value,
      observaciones: document.getElementById('cursoObservaciones').value.trim(),
    };

    if (id) {
      const existente = cursosCache.find((c) => c.id === id);
      await db.put('cursos', { ...existente, ...registro, id });
      App.toast('Curso actualizado', 'success');
    } else {
      await db.add('cursos', registro);
      App.toast('Curso creado', 'success');
    }
    App.cerrarModal('modalCurso');
    await cargar();
  }

  document.getElementById('btnNuevoCurso').addEventListener('click', abrirNuevo);
  document.getElementById('formCurso').addEventListener('submit', guardar);
  document.getElementById('btnGuardarCurso').addEventListener('click', () => document.getElementById('formCurso').requestSubmit());
  inputBuscar.addEventListener('input', Utils.debounce(render, 200));
  filtroAnio.addEventListener('change', render);
  filtroTurno.addEventListener('change', render);

  window.CursosModulo = { editar, duplicar, eliminar };
  document.addEventListener('DOMContentLoaded', cargar);
})();
