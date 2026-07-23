/**
 * db.js
 * -----------------------------------------------------------------------
 * Capa de acceso a datos (IndexedDB) para el Sistema de Gestión Docente.
 *
 * Define TODO el esquema de datos del sistema (los 14 módulos), aunque
 * en la Fase 1 solo se implementa la interfaz de: Cursos, Asignaturas,
 * Estudiantes y Horario. El resto de los object stores quedan creados
 * y listos para que las siguientes fases los usen sin migraciones.
 *
 * Patrón: Promesas nativas envolviendo la API de IndexedDB.
 * No depende de ninguna librería externa.
 * -----------------------------------------------------------------------
 */

const DB_NAME = 'MiDED_DB';
const DB_VERSION = 1;

/**
 * Definición de todos los object stores del sistema.
 * keyPath: 'id' (UUID generado por utils.uuid())
 * Cada store puede tener índices adicionales para búsquedas rápidas.
 */
const STORE_DEFINITIONS = [
  // ---- Núcleo académico ----
  { name: 'cursos', indexes: ['nombre', 'anioEscolar', 'grado'] },
  { name: 'asignaturas', indexes: ['cursoId', 'nombre', 'codigo'] },
  { name: 'estudiantes', indexes: ['cursoId', 'apellido', 'matricula', 'estado'] },
  { name: 'horario', indexes: ['cursoId', 'dia', 'asignaturaId'] },

  // ---- Planificación y actividades (fases siguientes) ----
  { name: 'planificaciones', indexes: ['cursoId', 'asignaturaId', 'fecha', 'tipo'] },
  { name: 'actividades', indexes: ['cursoId', 'asignaturaId', 'fecha', 'estado', 'raId'] },
  { name: 'bancoActividades', indexes: ['etiquetas'] },

  // ---- Seguimiento docente ----
  { name: 'incidencias', indexes: ['cursoId', 'fecha', 'tipo'] },
  { name: 'asistencia', indexes: ['cursoId', 'estudianteId', 'fecha'] },

  // ---- Evaluación ----
  { name: 'resultadosAprendizaje', indexes: ['asignaturaId', 'codigo'] }, // RA
  { name: 'competencias', indexes: ['tipo'] }, // fundamentales / específicas
  { name: 'instrumentosEvaluacion', indexes: ['tipo'] }, // rúbricas, listas de cotejo
  { name: 'notas', indexes: ['estudianteId', 'actividadId', 'raId', 'periodo'] },

  // ---- Herramientas ----
  { name: 'ruletaHistorial', indexes: ['cursoId', 'fecha'] },
  { name: 'calendario', indexes: ['fecha', 'tipo'] },
  { name: 'documentos', indexes: ['cursoId', 'asignaturaId', 'categoria'] },
  { name: 'recordatorios', indexes: ['fecha', 'estado'] },

  // ---- Sistema ----
  { name: 'configuracion', indexes: [] }, // key/value único (id fijo "config")
  { name: 'papelera', indexes: ['storeOrigen', 'fechaEliminacion'] },
  { name: 'bitacora', indexes: ['storeAfectado', 'fecha', 'accion'] },
];

class Database {
  constructor() {
    this._db = null;
    this._ready = this._open();
  }

  _open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        STORE_DEFINITIONS.forEach((def) => {
          if (!db.objectStoreNames.contains(def.name)) {
            const store = db.createObjectStore(def.name, { keyPath: 'id' });
            def.indexes.forEach((idx) => {
              store.createIndex(idx, idx, { unique: false });
            });
            store.createIndex('createdAt', 'createdAt', { unique: false });
          }
        });
      };

      request.onsuccess = (event) => {
        this._db = event.target.result;
        resolve(this._db);
      };

      request.onerror = (event) => {
        console.error('Error abriendo IndexedDB:', event.target.error);
        reject(event.target.error);
      };
    });
  }

  async ready() {
    if (!this._db) await this._ready;
    return this._db;
  }

  /** Inserta un registro. Genera id/createdAt/updatedAt si no existen. */
  async add(storeName, data) {
    const db = await this.ready();
    const record = {
      id: data.id || (window.Utils ? Utils.uuid() : String(Date.now())),
      createdAt: data.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data,
    };
    record.id = record.id; // asegurar id presente tras el spread
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.add(record);
      req.onsuccess = () => {
        this._log('crear', storeName, record.id);
        resolve(record);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  /** Actualiza (o crea si no existe) un registro completo. */
  async put(storeName, data) {
    const db = await this.ready();
    const record = { ...data, updatedAt: new Date().toISOString() };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);
      req.onsuccess = () => {
        this._log('editar', storeName, record.id);
        resolve(record);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async get(storeName, id) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async getAll(storeName) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  /** Obtiene todos los registros cuyo índice coincide con un valor. */
  async getAllByIndex(storeName, indexName, value) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      if (!store.indexNames.contains(indexName)) {
        resolve([]);
        return;
      }
      const req = store.index(indexName).getAll(value);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  /** Elimina definitivamente (uso interno / papelera). */
  async delete(storeName, id) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(id);
      req.onsuccess = () => {
        this._log('eliminar', storeName, id);
        resolve(true);
      };
      req.onerror = (e) => reject(e.target.error);
    });
  }

  /**
   * Elimina "suavemente": mueve el registro a la papelera y lo borra
   * del store original. Permite recuperación posterior.
   */
  async softDelete(storeName, id) {
    const record = await this.get(storeName, id);
    if (!record) return false;
    await this.add('papelera', {
      storeOrigen: storeName,
      registro: record,
      fechaEliminacion: new Date().toISOString(),
    });
    return this.delete(storeName, id);
  }

  async count(storeName) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async clearStore(storeName) {
    const db = await this.ready();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  /** Registra un evento en la bitácora del sistema. */
  async _log(accion, storeAfectado, registroId) {
    if (storeAfectado === 'bitacora') return; // evitar recursión
    try {
      const db = await this.ready();
      const tx = db.transaction('bitacora', 'readwrite');
      tx.objectStore('bitacora').add({
        id: (window.Utils ? Utils.uuid() : String(Date.now()) + Math.random()),
        accion,
        storeAfectado,
        registroId,
        fecha: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
    } catch (e) { /* silencioso: la bitácora nunca debe romper la app */ }
  }

  /** Exporta toda la base de datos a un objeto JSON plano (para respaldos). */
  async exportAll() {
    const data = {};
    for (const def of STORE_DEFINITIONS) {
      data[def.name] = await this.getAll(def.name);
    }
    return {
      meta: {
        app: 'MiDED',
        version: DB_VERSION,
        exportedAt: new Date().toISOString(),
      },
      data,
    };
  }

  /**
   * Importa un respaldo generado por exportAll().
   * modo: 'reemplazar' (borra todo antes) o 'combinar' (agrega/actualiza).
   */
  async importAll(backup, modo = 'combinar') {
    if (!backup || !backup.data) throw new Error('Formato de respaldo inválido');
    for (const storeName of Object.keys(backup.data)) {
      if (!STORE_DEFINITIONS.find((d) => d.name === storeName)) continue;
      if (modo === 'reemplazar') await this.clearStore(storeName);
      for (const record of backup.data[storeName]) {
        await this.put(storeName, record);
      }
    }
    return true;
  }
}

// Instancia única (singleton) usada por toda la aplicación.
const db = new Database();
