/* ---------------------------------------------------------------------------
   Safe bridge for the desktop app window. The page can only read and write
   its own simulated state and ask the main process for public market
   prices. It gets no Node.js or file access.
   --------------------------------------------------------------------------- */
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  platform: process.platform,
  loadStateSync: () => ipcRenderer.sendSync('sim-state:load'),
  saveStateSync: (value) => ipcRenderer.sendSync('sim-state:save', value),
  fetchMarketData: () => ipcRenderer.invoke('market:fetch')
});
