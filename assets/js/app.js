/**
 * app.js
 * Lógica global compartida por todas las páginas: tema claro/oscuro,
 * sidebar responsive, sistema de notificaciones (toasts), helper de
 * modales y el temporizador de "próxima clase" (usado en Dashboard y
 * en el módulo de Horario).
 */

const App = {
  DIAS: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],

  init() {
    this.initTheme();
    this.initSidebar();
    this.initClock();
    this.marcarEnlaceActivo();
    this.registrarServiceWorker();
  },

  /* ---------------- Tema claro / oscuro ---------------- */
  initTheme() {
    const guardado = localStorage.getItem('mided_theme');
    const prefiereOscuro = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const tema = guardado || (prefiereOscuro ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', tema);

    const btn = document.getElementById('themeToggle');
    if (btn) {
      this.actualizarIconoTema(tema);
      btn.addEventListener('click', () => {
        const actual = document.documentElement.getAttribute('data-theme');
        const nuevo = actual === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', nuevo);
        localStorage.setItem('mided_theme', nuevo);
        this.actualizarIconoTema(nuevo);
      });
    }
  },

  actualizarIconoTema(tema) {
    const icon = document.querySelector('#themeToggle i');
    if (!icon) return;
    icon.className = tema === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  },

  /* ---------------- Sidebar / navegación responsive ---------------- */
  initSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('sidebarToggle');
    const overlay = document.getElementById('sidebarOverlay');
    const collapseBtn = document.getElementById('sidebarCollapse');

    if (toggle && sidebar) {
      toggle.addEventListener('click', () => {
        sidebar.classList.toggle('sidebar--abierto');
        if (overlay) overlay.classList.toggle('activo');
      });
    }
    if (overlay) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('sidebar--abierto');
        overlay.classList.remove('activo');
      });
    }
    if (collapseBtn && sidebar) {
      const colapsado = localStorage.getItem('mided_sidebar_colapsado') === '1';
      if (colapsado) document.body.classList.add('sidebar-colapsado');
      collapseBtn.addEventListener('click', () => {
        document.body.classList.toggle('sidebar-colapsado');
        localStorage.setItem(
          'mided_sidebar_colapsado',
          document.body.classList.contains('sidebar-colapsado') ? '1' : '0'
        );
      });
    }
  },

  marcarEnlaceActivo() {
    const ruta = window.location.pathname.replace(/\/$/, '') || '/';
    document.querySelectorAll('.sidebar__link').forEach((link) => {
      const href = link.getAttribute('href')?.replace(/\/$/, '') || '';
      if (href && (ruta === href || ruta.endsWith(href))) {
        link.classList.add('activo');
      }
    });
  },

  /* ---------------- Reloj / fecha en la topbar ---------------- */
  initClock() {
    const el = document.getElementById('relojActual');
    if (!el) return;
    const actualizar = () => {
      const ahora = new Date();
      el.textContent = ahora.toLocaleString('es-DO', {
        weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
      });
    };
    actualizar();
    setInterval(actualizar, 30000);
  },

  /* ---------------- Notificaciones tipo toast ---------------- */
  toast(mensaje, tipo = 'info', duracion = 3500) {
    let contenedor = document.getElementById('toastContainer');
    if (!contenedor) {
      contenedor = document.createElement('div');
      contenedor.id = 'toastContainer';
      contenedor.className = 'toast-container';
      document.body.appendChild(contenedor);
    }
    const iconos = {
      info: 'fa-circle-info', success: 'fa-circle-check',
      error: 'fa-circle-exclamation', warning: 'fa-triangle-exclamation',
    };
    const toast = document.createElement('div');
    toast.className = `toast toast--${tipo}`;
    toast.innerHTML = `<i class="fa-solid ${iconos[tipo] || iconos.info}"></i><span>${Utils.escapeHtml(mensaje)}</span>`;
    contenedor.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast--visible'));
    setTimeout(() => {
      toast.classList.remove('toast--visible');
      setTimeout(() => toast.remove(), 300);
    }, duracion);
  },

  /* ---------------- Confirmación (reemplaza confirm() nativo) ---------------- */
  confirmar(mensaje, titulo = 'Confirmar acción') {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay modal-overlay--visible';
      overlay.innerHTML = `
        <div class="modal modal--pequeño">
          <div class="modal__header">
            <h3><i class="fa-solid fa-triangle-exclamation"></i> ${Utils.escapeHtml(titulo)}</h3>
          </div>
          <div class="modal__body"><p>${Utils.escapeHtml(mensaje)}</p></div>
          <div class="modal__footer">
            <button class="btn btn--ghost" data-accion="cancelar">Cancelar</button>
            <button class="btn btn--danger" data-accion="confirmar">Confirmar</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      overlay.querySelector('[data-accion="cancelar"]').onclick = () => { overlay.remove(); resolve(false); };
      overlay.querySelector('[data-accion="confirmar"]').onclick = () => { overlay.remove(); resolve(true); };
      overlay.addEventListener('click', (e) => { if (e.target === overlay) { overlay.remove(); resolve(false); } });
    });
  },

  /* ---------------- Helpers de modal genérico ---------------- */
  abrirModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('modal-overlay--visible');
  },
  cerrarModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('modal-overlay--visible');
  },

  /* ---------------- Próxima clase / temporizador (usado en Dashboard y Horario) ---------------- */
  async obtenerProximaClase() {
    const horario = await db.getAll('horario');
    if (!horario.length) return null;

    const ahora = new Date();
    const diaHoy = this.DIAS[ahora.getDay()];
    const minutosAhora = ahora.getHours() * 60 + ahora.getMinutes();

    const aMinutos = (hhmm) => {
      const [h, m] = (hhmm || '00:00').split(':').map(Number);
      return h * 60 + m;
    };

    // Clases restantes hoy, ordenadas por hora de inicio
    const clasesHoy = horario
      .filter((c) => c.dia === diaHoy)
      .sort((a, b) => aMinutos(a.horaInicio) - aMinutos(b.horaInicio));

    const enCurso = clasesHoy.find(
      (c) => aMinutos(c.horaInicio) <= minutosAhora && minutosAhora < aMinutos(c.horaFin)
    );
    if (enCurso) return { clase: enCurso, estado: 'en_curso', dia: diaHoy };

    const siguienteHoy = clasesHoy.find((c) => aMinutos(c.horaInicio) > minutosAhora);
    if (siguienteHoy) return { clase: siguienteHoy, estado: 'proxima', dia: diaHoy };

    // Buscar en los próximos días (hasta 6 días adelante)
    for (let i = 1; i <= 6; i++) {
      const idx = (ahora.getDay() + i) % 7;
      const diaBuscado = this.DIAS[idx];
      const clasesDia = horario
        .filter((c) => c.dia === diaBuscado)
        .sort((a, b) => aMinutos(a.horaInicio) - aMinutos(b.horaInicio));
      if (clasesDia.length) return { clase: clasesDia[0], estado: 'proxima', dia: diaBuscado, diasAdelante: i };
    }
    return null;
  },

  formatearCuentaRegresiva(ms) {
    if (ms < 0) ms = 0;
    const totalSeg = Math.floor(ms / 1000);
    const h = Math.floor(totalSeg / 3600);
    const m = Math.floor((totalSeg % 3600) / 60);
    const s = totalSeg % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },

  registrarServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js').catch(() => {
          /* silencioso: PWA es opcional para el funcionamiento */
        });
      });
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
window.App = App;
