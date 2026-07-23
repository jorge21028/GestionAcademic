/**
 * estudiantes.js — Módulo de Gestión de Estudiantes.
 */
(function () {
  let estudiantesCache = [];
  let cursosCache = [];
  let fotoBase64Actual = '';

  const tabla = document.getElementById('tablaEstudiantes');
  const emptyState = document.getElementById('estudiantesEmptyState');
  const inputBuscar = document.getElementById('buscarEstudiante');
  const filtroCurso = document.getElementById('filtroCursoEst');
  const filtroEstado = document.getElementById('filtroEstado');
  const selectCursoModal = document.getElementById('estudianteCurso');
  const fotoInput = document.getElementById('estudianteFoto');
  const fotoPreview = document.getElementById('fotoPreview');

  async function cargar() {
    [estudiantesCache, cursosCache] = await Promise.all([db.getAll('estudiantes'), db.getAll('cursos')]);
    estudiantesCache.sort((a, b) => (a.apellido || '').localeCompare(b.apellido || ''));
    poblarSelectsCursos();
    render();
  }

  function poblarSelectsCursos() {
    const opciones = cursosCache.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.nombre)}</option>`).join('');
    filtroCurso.innerHTML = '<option value="">Curso (todos)</option>' + opciones;
    selectCursoModal.innerHTML = cursosCache.length ? opciones : '<option value="">Crea un curso primero</option>';
  }

  function nombreCurso(id) {
    const c = cursosCache.find((x) => x.id === id);
    return c ? c.nombre : '—';
  }

  function render() {
    const texto = (inputBuscar.value || '').toLowerCase().trim();
    const cursoId = filtroCurso.value;
    const estado = filtroEstado.value;

    const filtrados = estudiantesCache.filter((e) => {
      const coincideTexto = !texto || `${e.nombre} ${e.apellido} ${e.matricula || ''}`.toLowerCase().includes(texto);
      const coincideCurso = !cursoId || e.cursoId === cursoId;
      const coincideEstado = !estado || (e.estado || 'activo') === estado;
      return coincideTexto && coincideCurso && coincideEstado;
    });

    if (!filtrados.length) {
      tabla.innerHTML = '';
      emptyState.innerHTML = `<div class="empty-state"><i class="fa-solid fa-user-graduate"></i><p>${cursosCache.length ? 'No se encontraron estudiantes.' : 'Crea un curso antes de registrar estudiantes.'}</p></div>`;
      return;
    }
    emptyState.innerHTML = '';

    tabla.innerHTML = filtrados.map((e) => `
      <tr>
        <td>${e.foto ? `<img class="avatar" src="${e.foto}">` : `<div class="avatar">${Utils.iniciales(e.nombre, e.apellido)}</div>`}</td>
        <td><a href="#" onclick="EstudiantesModulo.verFicha('${e.id}'); return false;"><strong>${Utils.escapeHtml(e.nombre)} ${Utils.escapeHtml(e.apellido)}</strong></a></td>
        <td>${Utils.escapeHtml(e.matricula || '—')}</td>
        <td>${Utils.escapeHtml(nombreCurso(e.cursoId))}</td>
        <td>${Utils.edadDesde(e.fechaNacimiento)}</td>
        <td><span class="badge ${e.estado === 'inactivo' ? 'badge--danger' : 'badge--success'}">${e.estado === 'inactivo' ? 'Inactivo' : 'Activo'}</span></td>
        <td>
          <div class="data-table__acciones">
            <button class="icon-btn btn--sm" title="Ver ficha" onclick="EstudiantesModulo.verFicha('${e.id}')"><i class="fa-solid fa-id-card"></i></button>
            <button class="icon-btn btn--sm" title="Editar" onclick="EstudiantesModulo.editar('${e.id}')"><i class="fa-solid fa-pen"></i></button>
            <button class="icon-btn btn--sm" title="Eliminar" onclick="EstudiantesModulo.eliminar('${e.id}')"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`).join('');
  }

  function limpiarFormulario() {
    document.getElementById('formEstudiante').reset();
    document.getElementById('estudianteId').value = '';
    fotoBase64Actual = '';
    fotoPreview.src = '';
    fotoPreview.style.display = 'none';
  }

  function abrirNuevo() {
    if (!cursosCache.length) {
      App.toast('Primero debes crear al menos un curso', 'warning');
      return;
    }
    limpiarFormulario();
    document.getElementById('modalEstudianteTitulo').innerHTML = '<i class="fa-solid fa-user-graduate"></i> Nuevo estudiante';
    App.abrirModal('modalEstudiante');
  }

  function editar(id) {
    const e = estudiantesCache.find((x) => x.id === id);
    if (!e) return;
    limpiarFormulario();
    document.getElementById('estudianteId').value = e.id;
    document.getElementById('estudianteNombre').value = e.nombre || '';
    document.getElementById('estudianteApellido').value = e.apellido || '';
    document.getElementById('estudianteSexo').value = e.sexo || 'M';
    document.getElementById('estudianteMatricula').value = e.matricula || '';
    document.getElementById('estudianteCurso').value = e.cursoId || '';
    document.getElementById('estudianteFechaNacimiento').value = e.fechaNacimiento || '';
    document.getElementById('estudianteTelefono').value = e.telefono || '';
    document.getElementById('estudianteCorreo').value = e.correo || '';
    document.getElementById('estudianteEstado').value = e.estado || 'activo';
    document.getElementById('estudiantePadre').value = e.padre || '';
    document.getElementById('estudianteMadre').value = e.madre || '';
    document.getElementById('estudianteTutor').value = e.tutor || '';
    document.getElementById('estudianteDireccion').value = e.direccion || '';
    document.getElementById('estudianteObservaciones').value = e.observaciones || '';
    if (e.foto) {
      fotoBase64Actual = e.foto;
      fotoPreview.src = e.foto;
      fotoPreview.style.display = 'block';
    }
    document.getElementById('modalEstudianteTitulo').innerHTML = '<i class="fa-solid fa-pen"></i> Editar estudiante';
    App.abrirModal('modalEstudiante');
  }

  async function eliminar(id) {
    const ok = await App.confirmar('¿Eliminar este estudiante? Podrás recuperarlo desde la papelera.', 'Eliminar estudiante');
    if (!ok) return;
    await db.softDelete('estudiantes', id);
    App.toast('Estudiante eliminado', 'success');
    await cargar();
  }

  function verFicha(id) {
    const e = estudiantesCache.find((x) => x.id === id);
    if (!e) return;
    const cont = document.getElementById('fichaContenido');
    cont.innerHTML = `
      <div class="flex gap-8" style="align-items:center; margin-bottom:18px;">
        ${e.foto ? `<img class="avatar" style="width:72px;height:72px;font-size:1.4rem;" src="${e.foto}">` : `<div class="avatar" style="width:72px;height:72px;font-size:1.4rem;">${Utils.iniciales(e.nombre, e.apellido)}</div>`}
        <div>
          <h3 style="margin:0;">${Utils.escapeHtml(e.nombre)} ${Utils.escapeHtml(e.apellido)}</h3>
          <p class="text-secondary" style="margin:2px 0 0;">${Utils.escapeHtml(nombreCurso(e.cursoId))} · Matrícula ${Utils.escapeHtml(e.matricula || '—')}</p>
        </div>
      </div>
      <div class="form-grid">
        <p><strong>Sexo:</strong> ${e.sexo === 'F' ? 'Femenino' : 'Masculino'}</p>
        <p><strong>Edad:</strong> ${Utils.edadDesde(e.fechaNacimiento)}</p>
        <p><strong>Fecha nacimiento:</strong> ${Utils.formatDate(e.fechaNacimiento)}</p>
        <p><strong>Teléfono:</strong> ${Utils.escapeHtml(e.telefono || '—')}</p>
        <p><strong>Correo:</strong> ${Utils.escapeHtml(e.correo || '—')}</p>
        <p><strong>Estado:</strong> ${e.estado === 'inactivo' ? 'Inactivo' : 'Activo'}</p>
        <p><strong>Padre:</strong> ${Utils.escapeHtml(e.padre || '—')}</p>
        <p><strong>Madre:</strong> ${Utils.escapeHtml(e.madre || '—')}</p>
        <p><strong>Tutor(a):</strong> ${Utils.escapeHtml(e.tutor || '—')}</p>
        <p class="form-field--full"><strong>Dirección:</strong> ${Utils.escapeHtml(e.direccion || '—')}</p>
        <p class="form-field--full"><strong>Observaciones:</strong> ${Utils.escapeHtml(e.observaciones || '—')}</p>
      </div>
      <p class="text-secondary mt-16" style="font-size:0.8rem;"><i class="fa-solid fa-circle-info"></i> El historial académico y de asistencia estará disponible cuando se activen esos módulos.</p>`;
    App.abrirModal('modalFicha');
  }

  async function guardar(e) {
    e.preventDefault();
    const nombre = document.getElementById('estudianteNombre').value.trim();
    const apellido = document.getElementById('estudianteApellido').value.trim();
    const matricula = document.getElementById('estudianteMatricula').value.trim();
    const cursoId = document.getElementById('estudianteCurso').value;
    if (!nombre || !apellido || !matricula || !cursoId) {
      App.toast('Completa los campos obligatorios (*)', 'warning');
      return;
    }

    // Validar matrícula duplicada
    const id = document.getElementById('estudianteId').value;
    const duplicado = estudiantesCache.find((x) => x.matricula === matricula && x.id !== id);
    if (duplicado) {
      App.toast('Ya existe un estudiante con esa matrícula', 'error');
      return;
    }

    const registro = {
      nombre, apellido, matricula, cursoId,
      sexo: document.getElementById('estudianteSexo').value,
      fechaNacimiento: document.getElementById('estudianteFechaNacimiento').value,
      telefono: document.getElementById('estudianteTelefono').value.trim(),
      correo: document.getElementById('estudianteCorreo').value.trim(),
      estado: document.getElementById('estudianteEstado').value,
      padre: document.getElementById('estudiantePadre').value.trim(),
      madre: document.getElementById('estudianteMadre').value.trim(),
      tutor: document.getElementById('estudianteTutor').value.trim(),
      direccion: document.getElementById('estudianteDireccion').value.trim(),
      observaciones: document.getElementById('estudianteObservaciones').value.trim(),
      foto: fotoBase64Actual || '',
    };

    if (id) {
      const existente = estudiantesCache.find((x) => x.id === id);
      await db.put('estudiantes', { ...existente, ...registro, id });
      App.toast('Estudiante actualizado', 'success');
    } else {
      await db.add('estudiantes', registro);
      App.toast('Estudiante registrado', 'success');
    }
    App.cerrarModal('modalEstudiante');
    await cargar();
  }

  function exportarCSV() {
    if (!estudiantesCache.length) {
      App.toast('No hay estudiantes para exportar', 'warning');
      return;
    }
    const csv = Utils.arrayToCSV(
      estudiantesCache.map((e) => ({ ...e, curso: nombreCurso(e.cursoId) })),
      [
        { key: 'nombre', label: 'Nombre' }, { key: 'apellido', label: 'Apellido' },
        { key: 'matricula', label: 'Matrícula' }, { key: 'curso', label: 'Curso' },
        { key: 'sexo', label: 'Sexo' }, { key: 'telefono', label: 'Teléfono' },
        { key: 'correo', label: 'Correo' }, { key: 'estado', label: 'Estado' },
      ]
    );
    Utils.descargarArchivo(csv, 'estudiantes.csv', 'text/csv');
  }

  fotoInput.addEventListener('change', async () => {
    const file = fotoInput.files[0];
    if (!file) return;
    fotoBase64Actual = await Utils.fileToBase64(file);
    fotoPreview.src = fotoBase64Actual;
    fotoPreview.style.display = 'block';
  });

  document.getElementById('btnNuevoEstudiante').addEventListener('click', abrirNuevo);
  document.getElementById('formEstudiante').addEventListener('submit', guardar);
  document.getElementById('btnGuardarEstudiante').addEventListener('click', () => document.getElementById('formEstudiante').requestSubmit());
  document.getElementById('btnExportarEstudiantes').addEventListener('click', exportarCSV);
  inputBuscar.addEventListener('input', Utils.debounce(render, 200));
  filtroCurso.addEventListener('change', render);
  filtroEstado.addEventListener('change', render);

  window.EstudiantesModulo = { editar, eliminar, verFicha };
  document.addEventListener('DOMContentLoaded', cargar);
})();
