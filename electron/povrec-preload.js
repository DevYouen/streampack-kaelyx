// Pont minimal entre l'enregistreur des POV (fenêtre cachée) et l'application : état, niveaux du son et clips, rien d'autre
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kxRec', {
  status: list => ipcRenderer.send('kxrec:status', list),
  meter: list => ipcRenderer.send('kxrec:meter', list),
  clip: (req, buf, meta) => ipcRenderer.send('kxrec:clip', req, buf, meta)
});
