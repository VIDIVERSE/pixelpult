const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ppLite', {
  openOutput: () => ipcRenderer.invoke('openOutput'),
  closeOutput: () => ipcRenderer.invoke('closeOutput'),
  displays: () => ipcRenderer.invoke('displays'),
  version: () => ipcRenderer.invoke('version'),
  openRelease: url => ipcRenderer.invoke('openRelease', url),
  onOutState: cb => ipcRenderer.on('outState', (e, on) => cb(on)),
  onDisplays: cb => ipcRenderer.on('displays', (e, n) => cb(n))
});
