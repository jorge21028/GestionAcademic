/**
 * utils.js
 * Funciones utilitarias reutilizables en todos los módulos.
 */
const Utils = {
  uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  },

  formatDate(isoOrDate, opts = {}) {
    if (!isoOrDate) return '—';
    const d = new Date(isoOrDate);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('es-DO', {
      day: '2-digit', month: 'short', year: 'numeric', ...opts,
    });
  },

  formatTime(isoOrDate) {
    if (!isoOrDate) return '—';
    const d = new Date(isoOrDate);
    if (isNaN(d)) return isoOrDate; // puede ser "HH:MM" plano
    return d.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
  },

  edadDesde(fechaNacimientoISO) {
    if (!fechaNacimientoISO) return '—';
    const nacimiento = new Date(fechaNacimientoISO);
    if (isNaN(nacimiento)) return '—';
    const hoy = new Date();
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const m = hoy.getMonth() - nacimiento.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
    return edad;
  },

  debounce(fn, wait = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  },

  /** Convierte un File (imagen) a base64 para guardarlo en IndexedDB. */
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  descargarArchivo(contenido, nombreArchivo, tipoMime = 'application/json') {
    const blob = new Blob([contenido], { type: tipoMime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  leerArchivoComoTexto(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  },

  arrayToCSV(rows, columnas) {
    const header = columnas.map((c) => `"${c.label}"`).join(',');
    const body = rows
      .map((row) => columnas.map((c) => `"${String(row[c.key] ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    return `${header}\n${body}`;
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /** Genera iniciales a partir de nombre y apellido, para avatares por defecto. */
  iniciales(nombre = '', apellido = '') {
    return `${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase() || '?';
  },
};

window.Utils = Utils;
