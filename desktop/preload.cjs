// The only thing pages can ask the desktop app to do: run Google sign-in in the normal browser.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('shinobiDesktop', { signIn: (url) => ipcRenderer.invoke('sign-in', url) });
