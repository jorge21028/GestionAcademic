/**
 * dashboard.js — Lógica del panel principal.
 */
(function () {
  const ICONOS = {
    clases: { icon: 'fa-solid fa-chalkboard-user', color: '#2563eb' },
    cursos: { icon: 'fa-solid fa-chalkboard', color: '#7c3aed' },
    estudiantes: { icon: 'fa-solid fa-users', color: '#0891b2' },
    asignaturas: { icon: 'fa-solid fa-book', color: '#16a34a' },
    planificaciones: { icon: 'fa-solid fa-file-pen', color: '#d97706' },
    asistencia: { icon: 'fa-solid fa-clipboard-user', color: '#dc2626' },
  };

  function statCardHTML({ icon, color }, valor, etiqueta) {
    return `
      <div class="stat-card">
        <div class="stat-card__icon" style="background:${color}">
          <i class="${icon}"></i>
        </div>
        <div>
          <div class="stat-card__value">${valor}</div>
          <div class="stat-card__label">${etiqueta}</div>
        </div>
      </div>`;
  }

  async function cargarEstadisticas() {
    const [cursos, estudiantes, asignaturas, horario] = await Promise.all([
      db.getAll('cursos'), db.getAll('estudiantes'), db.getAll('asignaturas'), db.getAll('horario'),
    ]);

    const hoyDia = App.DIAS[new Date().getDay()];
    const clasesHoy = horario.filter((h) => h.dia === hoyDia);
    const estudiantesActivos = estudiantes.filter((e) => e.estado !== 'inactivo');

    const grid = document.getElementById('statsGrid');
    grid.innerHTML = [
      statCardHTML(ICONOS.clases, clasesHoy.length, 'Clases hoy'),
      statCardHTML(ICONOS.cursos, cursos.length, 'Cursos'),
      statCardHTML(ICONOS.estudiantes, estudiantesActivos.length, 'Estudiantes activos'),
      statCardHTML(ICONOS.asignaturas, asignaturas.length, 'Asignaturas'),
      statCardHTML(ICONOS.planificaciones, 0, 'Planificaciones pendientes'),
      statCardHTML(ICONOS.asistencia, '—', 'Promedio asistencia'),
    ].join('');

    renderClasesHoy(clasesHoy, cursos, asignaturas);
  }

  async function renderClasesHoy(clasesHoy, cursos, asignaturas) {
    const cont = document.getElementById('clasesHoyLista');
    if (!clasesHoy.length) {
      cont.innerHTML = `<div class="empty-state"><i class="fa-regular fa-calendar-check"></i><p>No tienes clases programadas hoy.</p></div>`;
      return;
    }
    const aMin = (h) => { const [hh, mm] = (h || '0:0').split(':').map(Number); return hh * 60 + mm; };
    clasesHoy.sort((a, b) => aMin(a.horaInicio) - aMin(b.horaInicio));

    cont.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr>
        <th>Hora</th><th>Curso</th><th>Asignatura</th><th>Aula</th>
      </tr></thead><tbody>
      ${clasesHoy.map((c) => {
        const curso = cursos.find((x) => x.id === c.cursoId);
        const asig = asignaturas.find((x) => x.id === c.asignaturaId);
        return `<tr>
          <td>${c.horaInicio || '--'} - ${c.horaFin || '--'}</td>
          <td>${curso ? Utils.escapeHtml(curso.nombre) : '—'}</td>
          <td>${asig ? Utils.escapeHtml(asig.nombre) : '—'}</td>
          <td>${Utils.escapeHtml(c.aula || '—')}</td>
        </tr>`;
      }).join('')}
      </tbody></table></div>`;
  }

  async function actualizarProximaClase() {
    const [info, cursos, asignaturas] = await Promise.all([
      App.obtenerProximaClase(), db.getAll('cursos'), db.getAll('asignaturas'),
    ]);
    const badge = document.getElementById('proximaClaseEstado');
    const contInfo = document.getElementById('proximaClaseInfo');

    if (!info) {
      badge.textContent = 'Sin horario configurado';
      contInfo.innerHTML = `<p style="margin:6px 0 0;">Agrega tu horario semanal para ver aquí tu próxima clase.</p>`;
      return;
    }

    const { clase, estado, diasAdelante } = info;
    const curso = cursos.find((c) => c.id === clase.cursoId);
    const asig = asignaturas.find((a) => a.id === clase.asignaturaId);

    badge.textContent = estado === 'en_curso' ? 'Clase en curso' : (diasAdelante ? `Próxima clase (en ${diasAdelante} día${diasAdelante > 1 ? 's' : ''})` : 'Próxima clase');

    const aMin = (h) => { const [hh, mm] = (h || '0:0').split(':').map(Number); return hh * 60 + mm; };
    const ahora = new Date();

    function tick() {
      const ahora2 = new Date();
      let objetivo;
      if (estado === 'en_curso') {
        objetivo = new Date(ahora2);
        objetivo.setHours(0, aMin(clase.horaFin), 0, 0);
      } else {
        objetivo = new Date(ahora2);
        objetivo.setDate(objetivo.getDate() + (diasAdelante || 0));
        objetivo.setHours(0, aMin(clase.horaInicio), 0, 0);
      }
      const restante = objetivo - ahora2;
      const timerEl = contInfo.querySelector('.proxima-clase__timer');
      if (timerEl) timerEl.textContent = App.formatearCuentaRegresiva(restante);
    }

    contInfo.innerHTML = `
      <div class="proxima-clase__timer">--:--:--</div>
      <div class="proxima-clase__meta">
        <strong>${curso ? Utils.escapeHtml(curso.nombre) : 'Curso'}</strong> · ${asig ? Utils.escapeHtml(asig.nombre) : 'Asignatura'}<br>
        ${clase.horaInicio || ''} - ${clase.horaFin || ''} ${clase.aula ? '· Aula ' + Utils.escapeHtml(clase.aula) : ''}
      </div>`;
    tick();
    if (window._dashboardTimerInterval) clearInterval(window._dashboardTimerInterval);
    window._dashboardTimerInterval = setInterval(tick, 1000);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await cargarEstadisticas();
    await actualizarProximaClase();
  });
})();
