const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld(
  'pratapsetuNative',
  Object.freeze({
    platform: 'electron',
    requestSystemAccess: () => ipcRenderer.invoke('pratapsetu:system'),
    openFiles: () => ipcRenderer.invoke('pratapsetu:open-files'),
    saveFile: (token, content) => ipcRenderer.invoke('pratapsetu:save-file', token, content),
    saveAs: (name, content) => ipcRenderer.invoke('pratapsetu:save-as', name, content),
  }),
)
