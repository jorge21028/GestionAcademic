/**
 * backup.js
 * Exportación e importación de toda la base de datos en formato JSON.
 * Usado desde Configuración y desde el botón de respaldo rápido del topbar.
 */
const Backup = {
  async exportar() {
    try {
      const respaldo = await db.exportAll();
      const fecha = new Date().toISOString().slice(0, 10);
      const contenido = JSON.stringify(respaldo, null, 2);
      Utils.descargarArchivo(contenido, `mided-respaldo-${fecha}.json`, 'application/json');
      App.toast('Respaldo generado correctamente', 'success');
    } catch (e) {
      console.error(e);
      App.toast('No se pudo generar el respaldo', 'error');
    }
  },

  async importarDesdeArchivo(file, modo = 'combinar') {
    try {
      const texto = await Utils.leerArchivoComoTexto(file);
      const json = JSON.parse(texto);
      if (!json.data) throw new Error('Archivo inválido');

      if (modo === 'reemplazar') {
        const ok = await App.confirmar(
          'Esto reemplazará TODOS los datos actuales por los del respaldo. Esta acción no se puede deshacer. ¿Deseas continuar?',
          'Restaurar respaldo (reemplazar todo)'
        );
        if (!ok) return false;
      }

      await db.importAll(json, modo);
      App.toast('Respaldo restaurado correctamente', 'success');
      return true;
    } catch (e) {
      console.error(e);
      App.toast('El archivo de respaldo no es válido', 'error');
      return false;
    }
  },
};

window.Backup = Backup;
