/**
 * horario.js — Módulo de Gestión del Horario semanal.
 */
(function () {
  const DIAS = [
    { key: 'lunes', label: 'Lunes' }, { key: 'martes', label: 'Martes' },
    { key: 'miércoles', label: 'Miércoles' }, { key: 'jueves', label: 'Jueves' },
    { key: 'viernes', label: 'Viernes' },
  ];
  const FRANJAS_DEFECTO = [
    '08:00-08:50', '08:50-09:40', '09:40-10:30', '10:50-11:40', '11:40-12:30',
    '13:30-14:20', '14:20-15:10', '15:10-16:00',
  ];

  let franjas = [];
  let horarioCache = [];
  let cursosCache = [];
  let asignaturasCache = [];
  const grid = document.getElementById('horarioGridWrap');

  async function obtenerConfig() {
    const config = await db.get('configuracion', 'config');
    return config || { id: 'config' };
  }

  async function cargarFranjas() {
    const config = await obtenerConfig();
    franjas = config.franjasHorarias && config.franjasHorarias.length ? config.franjasHorarias : FRANJAS_DEFECTO;
  }

  async function cargar() {
    await cargarFranjas();
    [horarioCache, cursosCache, asignaturasCache] = await Promise.all([
      db.getAll('horario'), db.getAll('cursos'), db.getAll('asignaturas'),
    ]);
    poblarSelects();
    render();
  }

  function poblarSelects() {
    document.getElementById('claseCurso').innerHTML = cursosCache.length
      ? cursosCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('')
      : '<option value="">Crea un curso primero</option>';
    actualizarSelectAsignaturas();
    document.getElementById('claseCurso').addEventListener('change', actualizarSelectAsignaturas);
  }

  function actualizarSelectAsignaturas() {
    const cursoId = document.getElementById('claseCurso').value;
    const disponibles = asignaturasCache.filter((a) => a.cursoId === cursoId);
    document.getElementById('claseAsignatura').innerHTML = disponibles.length
      ? disponibles.map((a) => `<option value="${a.id}">${Utils.escapeHtml(a.nombre)}</option>`).join('')
      : '<option value="">Sin asignaturas para este curso</option>';
  }

  function buscarClase(dia, horaInicio) {
    return horarioCache.find((h) => h.dia === dia && h.horaInicio === horaInicio.split('-')[0]);
  }

  function render() {
    let html = `<div class="horario-grid__head"></div>`;
    DIAS.forEach((d) => { html += `<div class="horario-grid__head">${d.label}</div>`; });

    franjas.forEach((franja) => {
      const [inicio] = franja.split('-');
      html += `<div class="horario-grid__hora">${franja}</div>`;
      DIAS.forEach((d) => {
        const clase = buscarClase(d.key, franja);
        if (clase) {
          const curso = cursosCache.find((c) => c.id === clase.cursoId);
          const asig = asignaturasCache.find((a) => a.id === clase.asignaturaId);
          const color = (curso && curso.color) || '#2563eb';
          html += `<div class="horario-celda horario-celda--ocupada" style="background:${color}" onclick="HorarioModulo.abrirCelda('${d.key}','${franja}')">
              <div class="horario-celda__curso">${curso ? Utils.escapeHtml(curso.nombre) : '—'}</div>
              <div class="horario-celda__asig">${asig ? Utils.escapeHtml(asig.nombre) : '—'}</div>
            </div>`;
        } else {
          html += `<div class="horario-celda" onclick="HorarioModulo.abrirCelda('${d.key}','${franja}')">
              <span class="text-secondary"><i class="fa-solid fa-plus"></i></span>
            </div>`;
        }
      });
    });
    grid.style.gridTemplateRows = `auto repeat(${franjas.length}, 1fr)`;
    grid.innerHTML = html;
  }

  function abrirCelda(dia, franja) {
    if (!cursosCache.length) {
      App.toast('Primero debes crear al menos un curso', 'warning');
      return;
    }
    const [horaInicio, horaFin] = franja.split('-');
    const clase = buscarClase(dia, franja);

    document.getElementById('formClase').reset();
    document.getElementById('claseId').value = clase ? clase.id : '';
    document.getElementById('claseDia').value = dia;
    document.getElementById('claseHoraInicio').value = horaInicio;
    document.getElementById('claseHoraFin').value = horaFin;
    document.getElementById('claseHorarioLabel').textContent = `${DIAS.find((d) => d.key === dia).label} · ${franja}`;
    document.getElementById('btnQuitarClase').style.display = clase ? 'inline-flex' : 'none';

    if (clase) {
      document.getElementById('claseCurso').value = clase.cursoId;
      actualizarSelectAsignaturas();
      document.getElementById('claseAsignatura').value = clase.asignaturaId;
      document.getElementById('claseAula').value = clase.aula || '';
      document.getElementById('claseObservaciones').value = clase.observaciones || '';
    } else {
      actualizarSelectAsignaturas();
    }
    App.abrirModal('modalClase');
  }

  async function guardarClase(e) {
    e.preventDefault();
    const cursoId = document.getElementById('claseCurso').value;
    const asignaturaId = document.getElementById('claseAsignatura').value;
    if (!cursoId || !asignaturaId) {
      App.toast('Selecciona curso y asignatura', 'warning');
      return;
    }
    const id = document.getElementById('claseId').value;
    const registro = {
      dia: document.getElementById('claseDia').value,
      horaInicio: document.getElementById('claseHoraInicio').value,
      horaFin: document.getElementById('claseHoraFin').value,
      cursoId, asignaturaId,
      aula: document.getElementById('claseAula').value.trim(),
      observaciones: document.getElementById('claseObservaciones').value.trim(),
    };
    if (id) {
      const existente = horarioCache.find((h) => h.id === id);
      await db.put('horario', { ...existente, ...registro, id });
    } else {
      await db.add('horario', registro);
    }
    App.toast('Horario actualizado', 'success');
    App.cerrarModal('modalClase');
    await cargar();
  }

  async function quitarClase() {
    const id = document.getElementById('claseId').value;
    if (!id) { App.cerrarModal('modalClase'); return; }
    await db.delete('horario', id);
    App.toast('Clase removida del horario', 'success');
    App.cerrarModal('modalClase');
    await cargar();
  }

  function abrirConfigHoras() {
    document.getElementById('franjasTexto').value = franjas.join('\n');
    App.abrirModal('modalHoras');
  }

  async function guardarFranjas() {
    const lineas = document.getElementById('franjasTexto').value
      .split('\n').map((l) => l.trim()).filter(Boolean);
    const validas = lineas.every((l) => /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(l));
    if (!validas || !lineas.length) {
      App.toast('Formato inválido. Usa HH:MM-HH:MM por línea', 'error');
      return;
    }
    const config = await obtenerConfig();
    await db.put('configuracion', { ...config, id: 'config', franjasHorarias: lineas });
    App.toast('Franjas horarias actualizadas', 'success');
    App.cerrarModal('modalHoras');
    await cargar();
  }

  document.getElementById('formClase').addEventListener('submit', guardarClase);
  document.getElementById('btnGuardarClase').addEventListener('click', () => document.getElementById('formClase').requestSubmit());
  document.getElementById('btnQuitarClase').addEventListener('click', quitarClase);
  document.getElementById('btnConfigurarHoras').addEventListener('click', abrirConfigHoras);
  document.getElementById('btnGuardarFranjas').addEventListener('click', guardarFranjas);

  window.HorarioModulo = { abrirCelda };
  document.addEventListener('DOMContentLoaded', cargar);
})();
