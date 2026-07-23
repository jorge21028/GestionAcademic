/**
 * evaluacion.js — Sistema de Evaluación.
 * Escala oficial de valoración: Estratégico(4) · Autónomo(3) · Resolutivo(2) · Receptivo(1)
 * Nota de una actividad = (suma de niveles obtenidos / (nº indicadores * 4)) * valor máximo de la actividad.
 */
(function () {
  const NIVELES = [
    { valor: 4, label: 'Estratégico' }, { valor: 3, label: 'Autónomo' },
    { valor: 2, label: 'Resolutivo' }, { valor: 1, label: 'Receptivo' },
  ];
  const INDICADORES_SUGERIDOS = ['Dominio de conocimientos', 'Aplicación práctica', 'Autonomía en el trabajo', 'Responsabilidad y actitud'];

  let raCache = [], compCache = [], instrCache = [], actCache = [], cursosCache = [], asignaturasCache = [], estudiantesCache = [], notasCache = [];
  let indicadoresTemp = [];
  let chartEval = null;

  /* ---------------------------- Carga general ---------------------------- */
  async function cargarTodo() {
    [raCache, compCache, instrCache, actCache, cursosCache, asignaturasCache, estudiantesCache, notasCache] = await Promise.all([
      db.getAll('resultadosAprendizaje'), db.getAll('competencias'), db.getAll('instrumentosEvaluacion'),
      db.getAll('actividades'), db.getAll('cursos'), db.getAll('asignaturas'), db.getAll('estudiantes'), db.getAll('notas'),
    ]);
    actCache = actCache.filter((a) => a.tipo === 'evaluativa');
    poblarSelectsGlobales();
    renderRA(); renderCompetencias(); renderInstrumentos(); renderActividadesEval();
  }

  const nombreCurso = (id) => (cursosCache.find((c) => c.id === id) || {}).nombre || '—';
  const nombreAsignatura = (id) => (asignaturasCache.find((a) => a.id === id) || {}).nombre || '—';
  const nombreRA = (id) => (raCache.find((r) => r.id === id) || {}).nombre || '—';
  const nombreInstrumento = (id) => (instrCache.find((i) => i.id === id) || {}).nombre || '—';

  function poblarSelectsGlobales() {
    const opCursos = cursosCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('');
    const opAsignaturas = asignaturasCache.map((a) => `<option value="${a.id}" data-curso="${a.cursoId}">${Utils.escapeHtml(a.nombre)}</option>`).join('');
    const opRA = raCache.map((r) => `<option value="${r.id}" data-asignatura="${r.asignaturaId}">${Utils.escapeHtml(r.nombre)}</option>`).join('');
    const opInstr = instrCache.map((i) => `<option value="${i.id}">${Utils.escapeHtml(i.nombre)}</option>`).join('');
    const opComp = compCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('');

    document.getElementById('raAsignatura').innerHTML = opAsignaturas || '<option value="">Crea una asignatura primero</option>';
    document.getElementById('raCompetencia').innerHTML = '<option value="">Ninguna</option>' + opComp;
    document.getElementById('actEvalCurso').innerHTML = opCursos || '<option value="">Crea un curso primero</option>';
    document.getElementById('actEvalInstrumento').innerHTML = opInstr || '<option value="">Crea un instrumento primero</option>';
    document.getElementById('reporteEvalCurso').innerHTML = opCursos || '<option value="">Crea un curso primero</option>';
  }

  /* ---------------------------- Tabs ---------------------------- */
  function cambiarTab(tab) {
    const mapa = { ra: 'tabRa', instrumentos: 'tabInstrumentos', actividades: 'tabActividades', calificar: 'tabCalificar', reportes: 'tabReportesEval' };
    Object.values(mapa).forEach((id) => document.getElementById(id).classList.add('hidden'));
    document.getElementById(mapa[tab]).classList.remove('hidden');
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('btn--primary', btn.dataset.tab === tab);
      btn.classList.toggle('btn--ghost', btn.dataset.tab !== tab);
    });
    if (tab === 'calificar') poblarSelectActividadCalificar();
  }

  /* ============================================================
     RA (Resultados de Aprendizaje)
     ============================================================ */
  function renderRA() {
    const tabla = document.getElementById('tablaRA');
    const empty = document.getElementById('raEmptyState');
    if (!raCache.length) {
      tabla.innerHTML = '';
      empty.innerHTML = `<div class="empty-state"><i class="fa-solid fa-bullseye"></i><p>Aún no hay RA registrados.</p></div>`;
      return;
    }
    empty.innerHTML = '';
    tabla.innerHTML = raCache.map((r) => `
      <tr>
        <td>${Utils.escapeHtml(r.codigo || '—')}</td>
        <td>${Utils.escapeHtml(r.nombre)}</td>
        <td>${Utils.escapeHtml(nombreAsignatura(r.asignaturaId))}</td>
        <td>${r.valor ? r.valor + '%' : '—'}</td>
        <td><div class="data-table__acciones">
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.editarRA('${r.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.eliminarRA('${r.id}')"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('');
  }

  function abrirNuevoRA() {
    if (!asignaturasCache.length) { App.toast('Crea una asignatura primero', 'warning'); return; }
    document.getElementById('formRA').reset();
    document.getElementById('raId').value = '';
    document.getElementById('modalRATitulo').innerHTML = '<i class="fa-solid fa-bullseye"></i> Nuevo RA';
    App.abrirModal('modalRA');
  }

  function editarRA(id) {
    const r = raCache.find((x) => x.id === id);
    if (!r) return;
    document.getElementById('raId').value = r.id;
    document.getElementById('raNombre').value = r.nombre || '';
    document.getElementById('raCodigo').value = r.codigo || '';
    document.getElementById('raValor').value = r.valor || '';
    document.getElementById('raAsignatura').value = r.asignaturaId || '';
    document.getElementById('raCompetencia').value = r.competenciaId || '';
    document.getElementById('modalRATitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar RA';
    App.abrirModal('modalRA');
  }

  async function eliminarRA(id) {
    const ok = await App.confirmar('¿Eliminar este RA?', 'Eliminar RA');
    if (!ok) return;
    await db.softDelete('resultadosAprendizaje', id);
    App.toast('RA eliminado', 'success');
    await cargarTodo();
  }

  async function guardarRA(e) {
    e.preventDefault();
    const nombre = document.getElementById('raNombre').value.trim();
    const asignaturaId = document.getElementById('raAsignatura').value;
    if (!nombre || !asignaturaId) { App.toast('Completa los campos obligatorios (*)', 'warning'); return; }
    const id = document.getElementById('raId').value;
    const registro = {
      nombre, asignaturaId,
      codigo: document.getElementById('raCodigo').value.trim(),
      valor: Number(document.getElementById('raValor').value) || 0,
      competenciaId: document.getElementById('raCompetencia').value || null,
    };
    if (id) { const ex = raCache.find((x) => x.id === id); await db.put('resultadosAprendizaje', { ...ex, ...registro, id }); }
    else { await db.add('resultadosAprendizaje', registro); }
    App.toast('RA guardado', 'success');
    App.cerrarModal('modalRA');
    await cargarTodo();
  }

  /* ============================================================
     Competencias
     ============================================================ */
  function renderCompetencias() {
    const tabla = document.getElementById('tablaCompetencias');
    const empty = document.getElementById('competenciasEmptyState');
    if (!compCache.length) {
      tabla.innerHTML = '';
      empty.innerHTML = `<div class="empty-state"><i class="fa-solid fa-star"></i><p>Aún no hay competencias registradas.</p></div>`;
      return;
    }
    empty.innerHTML = '';
    tabla.innerHTML = compCache.map((c) => `
      <tr>
        <td>${Utils.escapeHtml(c.nombre)}</td>
        <td><span class="badge badge--info">${c.tipo === 'especifica' ? 'Específica' : 'Fundamental'}</span></td>
        <td><div class="data-table__acciones">
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.editarCompetencia('${c.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.eliminarCompetencia('${c.id}')"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('');
  }

  function abrirNuevaCompetencia() {
    document.getElementById('formCompetencia').reset();
    document.getElementById('competenciaId').value = '';
    document.getElementById('modalCompetenciaTitulo').innerHTML = '<i class="fa-solid fa-star"></i> Nueva competencia';
    App.abrirModal('modalCompetencia');
  }

  function editarCompetencia(id) {
    const c = compCache.find((x) => x.id === id);
    if (!c) return;
    document.getElementById('competenciaId').value = c.id;
    document.getElementById('competenciaNombre').value = c.nombre || '';
    document.getElementById('competenciaTipo').value = c.tipo || 'fundamental';
    document.getElementById('competenciaDescripcion').value = c.descripcion || '';
    document.getElementById('modalCompetenciaTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar competencia';
    App.abrirModal('modalCompetencia');
  }

  async function eliminarCompetencia(id) {
    const ok = await App.confirmar('¿Eliminar esta competencia?', 'Eliminar competencia');
    if (!ok) return;
    await db.softDelete('competencias', id);
    App.toast('Competencia eliminada', 'success');
    await cargarTodo();
  }

  async function guardarCompetencia(e) {
    e.preventDefault();
    const nombre = document.getElementById('competenciaNombre').value.trim();
    if (!nombre) { App.toast('El nombre es obligatorio', 'warning'); return; }
    const id = document.getElementById('competenciaId').value;
    const registro = {
      nombre, tipo: document.getElementById('competenciaTipo').value,
      descripcion: document.getElementById('competenciaDescripcion').value.trim(),
    };
    if (id) { const ex = compCache.find((x) => x.id === id); await db.put('competencias', { ...ex, ...registro, id }); }
    else { await db.add('competencias', registro); }
    App.toast('Competencia guardada', 'success');
    App.cerrarModal('modalCompetencia');
    await cargarTodo();
  }

  /* ============================================================
     Instrumentos de evaluación
     ============================================================ */
  function renderInstrumentos() {
    const tabla = document.getElementById('tablaInstrumentos');
    const empty = document.getElementById('instrumentosEmptyState');
    if (!instrCache.length) {
      tabla.innerHTML = '';
      empty.innerHTML = `<div class="empty-state"><i class="fa-solid fa-ruler-combined"></i><p>Aún no hay instrumentos de evaluación.</p></div>`;
      return;
    }
    empty.innerHTML = '';
    const etiquetaTipo = { rubrica: 'Rúbrica', lista_cotejo: 'Lista de cotejo', escala: 'Escala de valoración' };
    tabla.innerHTML = instrCache.map((i) => `
      <tr>
        <td>${Utils.escapeHtml(i.nombre)}</td>
        <td><span class="badge badge--info">${etiquetaTipo[i.tipo] || i.tipo}</span></td>
        <td>${(i.indicadores || []).length} indicador(es)</td>
        <td><div class="data-table__acciones">
          <button class="icon-btn btn--sm" title="Duplicar" onclick="EvaluacionModulo.duplicarInstrumento('${i.id}')"><i class="fa-regular fa-copy"></i></button>
          <button class="icon-btn btn--sm" title="Editar" onclick="EvaluacionModulo.editarInstrumento('${i.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn btn--sm" title="Eliminar" onclick="EvaluacionModulo.eliminarInstrumento('${i.id}')"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('');
  }

  function renderIndicadoresTemp() {
    const cont = document.getElementById('listaIndicadores');
    if (!indicadoresTemp.length) {
      cont.innerHTML = `<p class="text-secondary" style="font-size:0.85rem;">Sin indicadores aún. Agrega uno o carga los sugeridos.</p>`;
      return;
    }
    cont.innerHTML = indicadoresTemp.map((ind, idx) => `
      <div class="flex gap-8 mb-16" style="align-items:center;">
        <input type="text" value="${Utils.escapeHtml(ind.nombre)}" data-idx="${idx}" class="indicador-input" style="flex:1; padding:9px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-surface-alt); color:var(--text-primary);" placeholder="Nombre del indicador">
        <button type="button" class="icon-btn btn--sm" onclick="EvaluacionModulo.quitarIndicador(${idx})"><i class="fa-solid fa-trash"></i></button>
      </div>`).join('');
    cont.querySelectorAll('.indicador-input').forEach((input) => {
      input.addEventListener('input', () => { indicadoresTemp[Number(input.dataset.idx)].nombre = input.value; });
    });
  }

  function agregarIndicador() {
    indicadoresTemp.push({ id: Utils.uuid(), nombre: '' });
    renderIndicadoresTemp();
  }
  function quitarIndicador(idx) {
    indicadoresTemp.splice(idx, 1);
    renderIndicadoresTemp();
  }
  function cargarIndicadoresDefecto() {
    indicadoresTemp = INDICADORES_SUGERIDOS.map((nombre) => ({ id: Utils.uuid(), nombre }));
    renderIndicadoresTemp();
  }

  function abrirNuevoInstrumento() {
    document.getElementById('formInstrumento').reset();
    document.getElementById('instrumentoId').value = '';
    indicadoresTemp = [];
    renderIndicadoresTemp();
    document.getElementById('modalInstrumentoTitulo').innerHTML = '<i class="fa-solid fa-ruler-combined"></i> Nuevo instrumento';
    document.getElementById('btnDuplicarInstrumento').classList.add('hidden');
    App.abrirModal('modalInstrumento');
  }

  function editarInstrumento(id) {
    const i = instrCache.find((x) => x.id === id);
    if (!i) return;
    document.getElementById('instrumentoId').value = i.id;
    document.getElementById('instrumentoNombre').value = i.nombre || '';
    document.getElementById('instrumentoTipo').value = i.tipo || 'rubrica';
    indicadoresTemp = (i.indicadores || []).map((ind) => ({ ...ind }));
    renderIndicadoresTemp();
    document.getElementById('modalInstrumentoTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar instrumento';
    document.getElementById('btnDuplicarInstrumento').classList.remove('hidden');
    App.abrirModal('modalInstrumento');
  }

  async function duplicarInstrumento() {
    const id = document.getElementById('instrumentoId').value;
    const original = instrCache.find((x) => x.id === id);
    const nombre = document.getElementById('instrumentoNombre').value.trim();
    const indicadoresValidos = indicadoresTemp.filter((ind) => ind.nombre.trim());
    await db.add('instrumentosEvaluacion', {
      nombre: `${nombre || (original ? original.nombre : 'Instrumento')} (copia)`,
      tipo: document.getElementById('instrumentoTipo').value,
      indicadores: indicadoresValidos,
    });
    App.toast('Instrumento duplicado', 'success');
    App.cerrarModal('modalInstrumento');
    await cargarTodo();
  }

  async function eliminarInstrumento(id) {
    const ok = await App.confirmar('¿Eliminar este instrumento?', 'Eliminar instrumento');
    if (!ok) return;
    await db.softDelete('instrumentosEvaluacion', id);
    App.toast('Instrumento eliminado', 'success');
    await cargarTodo();
  }

  async function guardarInstrumento(e) {
    e.preventDefault();
    const nombre = document.getElementById('instrumentoNombre').value.trim();
    const indicadoresValidos = indicadoresTemp.filter((ind) => ind.nombre.trim());
    if (!nombre || !indicadoresValidos.length) { App.toast('Agrega un nombre y al menos un indicador', 'warning'); return; }
    const id = document.getElementById('instrumentoId').value;
    const registro = { nombre, tipo: document.getElementById('instrumentoTipo').value, indicadores: indicadoresValidos };
    if (id) { const ex = instrCache.find((x) => x.id === id); await db.put('instrumentosEvaluacion', { ...ex, ...registro, id }); }
    else { await db.add('instrumentosEvaluacion', registro); }
    App.toast('Instrumento guardado', 'success');
    App.cerrarModal('modalInstrumento');
    await cargarTodo();
  }

  /* ============================================================
     Actividades evaluativas
     ============================================================ */
  function renderActividadesEval() {
    const tabla = document.getElementById('tablaActividadesEval');
    const empty = document.getElementById('actividadesEvalEmptyState');
    if (!actCache.length) {
      tabla.innerHTML = '';
      empty.innerHTML = `<div class="empty-state"><i class="fa-solid fa-list-check"></i><p>Aún no hay actividades evaluativas.</p></div>`;
      return;
    }
    empty.innerHTML = '';
    tabla.innerHTML = actCache.map((a) => `
      <tr>
        <td><strong>${Utils.escapeHtml(a.titulo)}</strong></td>
        <td>${Utils.escapeHtml(nombreCurso(a.cursoId))}</td>
        <td>${Utils.escapeHtml(nombreAsignatura(a.asignaturaId))}</td>
        <td>${Utils.escapeHtml(nombreRA(a.raId))}</td>
        <td>${a.valor || 0} pts</td>
        <td>${Utils.formatDate(a.fecha)}</td>
        <td><div class="data-table__acciones">
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.editarActividadEval('${a.id}')"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn btn--sm" onclick="EvaluacionModulo.eliminarActividadEval('${a.id}')"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join('');
  }

  function actualizarAsignaturasPorCurso(selectCursoId, selectAsigId) {
    const selCurso = document.getElementById(selectCursoId);
    const selAsig = document.getElementById(selectAsigId);
    selCurso.addEventListener('change', () => {
      const disponibles = asignaturasCache.filter((a) => a.cursoId === selCurso.value);
      selAsig.innerHTML = disponibles.length
        ? disponibles.map((a) => `<option value="${a.id}">${Utils.escapeHtml(a.nombre)}</option>`).join('')
        : '<option value="">Sin asignaturas</option>';
      selAsig.dispatchEvent(new Event('change'));
    });
  }

  function abrirNuevaActividadEval() {
    if (!cursosCache.length || !instrCache.length) {
      App.toast('Necesitas al menos un curso y un instrumento de evaluación', 'warning');
      return;
    }
    document.getElementById('formActividadEval').reset();
    document.getElementById('actEvalId').value = '';
    document.getElementById('actEvalCurso').dispatchEvent(new Event('change'));
    document.getElementById('modalActividadEvalTitulo').innerHTML = '<i class="fa-solid fa-list-check"></i> Nueva actividad evaluativa';
    App.abrirModal('modalActividadEval');
  }

  function editarActividadEval(id) {
    const a = actCache.find((x) => x.id === id);
    if (!a) return;
    document.getElementById('actEvalId').value = a.id;
    document.getElementById('actEvalTitulo').value = a.titulo || '';
    document.getElementById('actEvalCurso').value = a.cursoId || '';
    document.getElementById('actEvalCurso').dispatchEvent(new Event('change'));
    document.getElementById('actEvalAsignatura').value = a.asignaturaId || '';
    document.getElementById('actEvalAsignatura').dispatchEvent(new Event('change'));
    document.getElementById('actEvalRA').value = a.raId || '';
    document.getElementById('actEvalInstrumento').value = a.instrumentoId || '';
    document.getElementById('actEvalValor').value = a.valor || 100;
    document.getElementById('actEvalFecha').value = a.fecha || '';
    document.getElementById('modalActividadEvalTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar actividad evaluativa';
    App.abrirModal('modalActividadEval');
  }

  async function eliminarActividadEval(id) {
    const ok = await App.confirmar('¿Eliminar esta actividad evaluativa? Las notas asociadas dejarán de contarse en los reportes.', 'Eliminar actividad');
    if (!ok) return;
    await db.softDelete('actividades', id);
    App.toast('Actividad eliminada', 'success');
    await cargarTodo();
  }

  async function guardarActividadEval(e) {
    e.preventDefault();
    const titulo = document.getElementById('actEvalTitulo').value.trim();
    const cursoId = document.getElementById('actEvalCurso').value;
    const asignaturaId = document.getElementById('actEvalAsignatura').value;
    const raId = document.getElementById('actEvalRA').value;
    const instrumentoId = document.getElementById('actEvalInstrumento').value;
    if (!titulo || !cursoId || !asignaturaId || !raId || !instrumentoId) {
      App.toast('Completa los campos obligatorios (*)', 'warning');
      return;
    }
    const id = document.getElementById('actEvalId').value;
    const registro = {
      titulo, cursoId, asignaturaId, raId, instrumentoId, tipo: 'evaluativa',
      valor: Number(document.getElementById('actEvalValor').value) || 100,
      fecha: document.getElementById('actEvalFecha').value,
      estado: 'activa',
    };
    if (id) { const ex = actCache.find((x) => x.id === id); await db.put('actividades', { ...ex, ...registro, id }); }
    else { await db.add('actividades', registro); }
    App.toast('Actividad evaluativa guardada', 'success');
    App.cerrarModal('modalActividadEval');
    await cargarTodo();
  }

  /* ============================================================
     Calificar
     ============================================================ */
  function poblarSelectActividadCalificar() {
    const sel = document.getElementById('calificarActividad');
    sel.innerHTML = actCache.length
      ? actCache.map((a) => `<option value="${a.id}">${Utils.escapeHtml(a.titulo)} · ${Utils.escapeHtml(nombreCurso(a.cursoId))}</option>`).join('')
      : '<option value="">Crea una actividad evaluativa primero</option>';
    renderCalificar();
  }

  function calcularNota(nivelesSeleccionados, valorMax) {
    if (!nivelesSeleccionados.length) return 0;
    const suma = nivelesSeleccionados.reduce((acc, n) => acc + n, 0);
    const maxPosible = nivelesSeleccionados.length * 4;
    return (suma / maxPosible) * valorMax;
  }

  function renderCalificar() {
    const cont = document.getElementById('calificarContenido');
    const actividadId = document.getElementById('calificarActividad').value;
    const actividad = actCache.find((a) => a.id === actividadId);
    if (!actividad) {
      cont.innerHTML = `<div class="empty-state"><i class="fa-solid fa-pen-to-square"></i><p>Selecciona una actividad evaluativa para comenzar a calificar.</p></div>`;
      return;
    }
    const instrumento = instrCache.find((i) => i.id === actividad.instrumentoId);
    const indicadores = (instrumento && instrumento.indicadores) || [];
    const alumnos = estudiantesCache.filter((e) => e.cursoId === actividad.cursoId && e.estado !== 'inactivo')
      .sort((a, b) => (a.apellido || '').localeCompare(b.apellido || ''));

    if (!alumnos.length || !indicadores.length) {
      cont.innerHTML = `<div class="empty-state"><i class="fa-solid fa-triangle-exclamation"></i><p>Verifica que el curso tenga estudiantes activos y que el instrumento tenga indicadores.</p></div>`;
      return;
    }

    cont.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr>
            <th>Estudiante</th>
            ${indicadores.map((ind) => `<th>${Utils.escapeHtml(ind.nombre)}</th>`).join('')}
            <th>Nota (de ${actividad.valor})</th>
          </tr></thead>
          <tbody>
            ${alumnos.map((al) => `
              <tr data-fila-estudiante="${al.id}">
                <td>${Utils.escapeHtml(al.nombre)} ${Utils.escapeHtml(al.apellido)}</td>
                ${indicadores.map((ind) => `
                  <td>
                    <select class="filtro select-nivel" data-estudiante="${al.id}" data-indicador="${ind.id}">
                      ${NIVELES.map((n) => `<option value="${n.valor}">${n.label} (${n.valor})</option>`).join('')}
                    </select>
                  </td>`).join('')}
                <td><strong class="nota-calculada" data-nota-estudiante="${al.id}">—</strong></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="flex" style="justify-content:flex-end; margin-top:16px;">
        <button class="btn btn--primary" id="btnGuardarCalificaciones"><i class="fa-solid fa-floppy-disk"></i> Guardar calificaciones</button>
      </div>`;

    // Precargar notas existentes
    const notasActividad = notasCache.filter((n) => n.actividadId === actividadId);
    notasActividad.forEach((n) => {
      Object.entries(n.niveles || {}).forEach(([indicadorId, nivel]) => {
        const sel = cont.querySelector(`select[data-estudiante="${n.estudianteId}"][data-indicador="${indicadorId}"]`);
        if (sel) sel.value = nivel;
      });
    });

    function recalcularFila(estudianteId) {
      const selects = cont.querySelectorAll(`select[data-estudiante="${estudianteId}"]`);
      const niveles = [...selects].map((s) => Number(s.value));
      const nota = calcularNota(niveles, actividad.valor);
      const celda = cont.querySelector(`[data-nota-estudiante="${estudianteId}"]`);
      if (celda) celda.textContent = nota.toFixed(1);
    }

    cont.querySelectorAll('.select-nivel').forEach((sel) => {
      sel.addEventListener('change', () => recalcularFila(sel.dataset.estudiante));
    });
    alumnos.forEach((al) => recalcularFila(al.id));

    document.getElementById('btnGuardarCalificaciones').addEventListener('click', async () => {
      const notasExistentes = await db.getAllByIndex('notas', 'actividadId', actividadId);
      for (const al of alumnos) {
        const selects = cont.querySelectorAll(`select[data-estudiante="${al.id}"]`);
        const niveles = {};
        selects.forEach((s) => { niveles[s.dataset.indicador] = Number(s.value); });
        const nivelesArr = Object.values(niveles);
        const notaCalculada = calcularNota(nivelesArr, actividad.valor);
        const existente = notasExistentes.find((n) => n.estudianteId === al.id);
        const registro = {
          estudianteId: al.id, actividadId, raId: actividad.raId,
          cursoId: actividad.cursoId, asignaturaId: actividad.asignaturaId,
          niveles, notaCalculada,
        };
        if (existente) await db.put('notas', { ...existente, ...registro, id: existente.id });
        else await db.add('notas', registro);
      }
      App.toast('Calificaciones guardadas', 'success');
      notasCache = await db.getAll('notas');
    });
  }

  /* ============================================================
     Reportes
     ============================================================ */
  function poblarAsignaturasReporte() {
    const cursoId = document.getElementById('reporteEvalCurso').value;
    const sel = document.getElementById('reporteEvalAsignatura');
    const disponibles = asignaturasCache.filter((a) => a.cursoId === cursoId);
    sel.innerHTML = '<option value="">Todas</option>' + disponibles.map((a) => `<option value="${a.id}">${Utils.escapeHtml(a.nombre)}</option>`).join('');
  }

  async function generarReporteEval() {
    const cursoId = document.getElementById('reporteEvalCurso').value;
    const asignaturaId = document.getElementById('reporteEvalAsignatura').value;
    if (!cursoId) { App.toast('Selecciona un curso', 'warning'); return; }

    const actividadesFiltradas = actCache.filter((a) => a.cursoId === cursoId && (!asignaturaId || a.asignaturaId === asignaturaId));
    const idsActividades = new Set(actividadesFiltradas.map((a) => a.id));
    const notasFiltradas = notasCache.filter((n) => idsActividades.has(n.actividadId));

    const alumnos = estudiantesCache.filter((e) => e.cursoId === cursoId);
    const tbody = document.getElementById('cuerpoReporteEval');
    const empty = document.getElementById('reporteEvalEmptyState');

    if (!alumnos.length) {
      tbody.innerHTML = ''; empty.innerHTML = `<div class="empty-state"><i class="fa-solid fa-chart-column"></i><p>Este curso no tiene estudiantes.</p></div>`;
      renderGraficoEval([]); renderPromedioRA([]);
      return;
    }
    empty.innerHTML = '';

    const filas = alumnos.map((al) => {
      const notasAl = notasFiltradas.filter((n) => n.estudianteId === al.id);
      const promedio = notasAl.length ? notasAl.reduce((acc, n) => acc + n.notaCalculada, 0) / notasAl.length : null;
      return { estudiante: al, cantidad: notasAl.length, promedio };
    }).sort((a, b) => (a.estudiante.apellido || '').localeCompare(b.estudiante.apellido || ''));

    tbody.innerHTML = filas.map((f) => `
      <tr>
        <td>${Utils.escapeHtml(f.estudiante.nombre)} ${Utils.escapeHtml(f.estudiante.apellido)}</td>
        <td>${f.cantidad}</td>
        <td>${f.promedio !== null ? `<span class="badge ${f.promedio >= 70 ? 'badge--success' : f.promedio >= 60 ? 'badge--warning' : 'badge--danger'}">${f.promedio.toFixed(1)}</span>` : '<span class="text-secondary">Sin datos</span>'}</td>
      </tr>`).join('');

    renderGraficoEval(filas);

    // Promedio por RA
    const porRA = {};
    notasFiltradas.forEach((n) => {
      if (!porRA[n.raId]) porRA[n.raId] = [];
      porRA[n.raId].push(n.notaCalculada);
    });
    renderPromedioRA(Object.entries(porRA).map(([raId, notas]) => ({
      nombre: nombreRA(raId), promedio: notas.reduce((a, b) => a + b, 0) / notas.length,
    })));
  }

  function renderGraficoEval(filas) {
    const canvas = document.getElementById('graficoEvaluacion');
    if (!canvas || typeof Chart === 'undefined') return;
    if (chartEval) chartEval.destroy();
    chartEval = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: filas.map((f) => `${f.estudiante.nombre} ${f.estudiante.apellido}`.slice(0, 18)),
        datasets: [{ label: 'Promedio', data: filas.map((f) => f.promedio ? Number(f.promedio.toFixed(1)) : 0), backgroundColor: '#7c3aed' }],
      },
      options: { scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
    });
  }

  function renderPromedioRA(lista) {
    const cont = document.getElementById('promedioPorRA');
    if (!lista.length) { cont.innerHTML = `<p class="text-secondary">Sin datos aún.</p>`; return; }
    cont.innerHTML = lista.map((r) => `
      <div class="flex-between mb-16">
        <span>${Utils.escapeHtml(r.nombre)}</span>
        <span class="badge ${r.promedio >= 70 ? 'badge--success' : r.promedio >= 60 ? 'badge--warning' : 'badge--danger'}">${r.promedio.toFixed(1)}</span>
      </div>`).join('');
  }

  /* ---------------------------- Listeners ---------------------------- */
  document.getElementById('btnNuevoRA').addEventListener('click', abrirNuevoRA);
  document.getElementById('formRA').addEventListener('submit', guardarRA);
  document.getElementById('btnGuardarRA').addEventListener('click', () => document.getElementById('formRA').requestSubmit());

  document.getElementById('btnNuevaCompetencia').addEventListener('click', abrirNuevaCompetencia);
  document.getElementById('formCompetencia').addEventListener('submit', guardarCompetencia);
  document.getElementById('btnGuardarCompetencia').addEventListener('click', () => document.getElementById('formCompetencia').requestSubmit());

  document.getElementById('btnNuevoInstrumento').addEventListener('click', abrirNuevoInstrumento);
  document.getElementById('formInstrumento').addEventListener('submit', guardarInstrumento);
  document.getElementById('btnGuardarInstrumento').addEventListener('click', () => document.getElementById('formInstrumento').requestSubmit());
  document.getElementById('btnDuplicarInstrumento').addEventListener('click', duplicarInstrumento);
  document.getElementById('btnAgregarIndicador').addEventListener('click', agregarIndicador);
  document.getElementById('btnCargarIndicadoresDefecto').addEventListener('click', cargarIndicadoresDefecto);

  document.getElementById('btnNuevaActividadEval').addEventListener('click', abrirNuevaActividadEval);
  document.getElementById('formActividadEval').addEventListener('submit', guardarActividadEval);
  document.getElementById('btnGuardarActividadEval').addEventListener('click', () => document.getElementById('formActividadEval').requestSubmit());
  actualizarAsignaturasPorCurso('actEvalCurso', 'actEvalAsignatura');
  document.getElementById('actEvalAsignatura').addEventListener('change', () => {
    const asignaturaId = document.getElementById('actEvalAsignatura').value;
    const disponibles = raCache.filter((r) => r.asignaturaId === asignaturaId);
    document.getElementById('actEvalRA').innerHTML = disponibles.length
      ? disponibles.map((r) => `<option value="${r.id}">${Utils.escapeHtml(r.nombre)}</option>`).join('')
      : '<option value="">Sin RA para esta asignatura</option>';
  });

  document.getElementById('calificarActividad').addEventListener('change', renderCalificar);

  document.getElementById('reporteEvalCurso').addEventListener('change', poblarAsignaturasReporte);
  document.getElementById('btnGenerarReporteEval').addEventListener('click', generarReporteEval);

  window.EvaluacionModulo = {
    cambiarTab, editarRA, eliminarRA, editarCompetencia, eliminarCompetencia,
    editarInstrumento, eliminarInstrumento, duplicarInstrumento, quitarIndicador,
    editarActividadEval, eliminarActividadEval,
  };
  document.addEventListener('DOMContentLoaded', cargarTodo);
})();
