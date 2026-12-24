'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApp', {
  platform: process.platform,
  loadStateSync: () => ipcRenderer.sendSync('sim-state:load'),
  saveStateSync: (value) => ipcRenderer.sendSync('sim-state:save', value),
  fetchMarketData: () => ipcRenderer.invoke('market:fetch')
});
