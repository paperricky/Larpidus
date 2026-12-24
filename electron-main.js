/* ---------------------------------------------------------------------------
   Exodus desktop shell.
   A thin window around the page in index.html. The main process fetches
   public market prices (CoinGecko and Yahoo Finance) for the page. The
   renderer itself stays offline, and the app never asks for wallet keys,
   addresses or payments.
   --------------------------------------------------------------------------- */
'use strict';

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain, session, Menu, nativeTheme } = require('electron');
const { fetchMarketSnapshot } = require('./market-data');

const appName = 'Exodus';
const appTitle = 'EXODUS 26.12.14';
const STATE_KEY = 'exodus-ui-v1';
const LEGACY_STATE_KEY = 'exodus-larp-sim-v1';
app.setName(appName);
if (process.platform === 'win32') app.setAppUserModelId('com.exodus.ui.clone');
nativeTheme.themeSource = 'dark';

// Keep profile data and the single-instance lock separate from any real Exodus install.
const customDataDir = process.env.EXODUS_UI_DATA_DIR ? path.resolve(process.env.EXODUS_UI_DATA_DIR) : '';
app.setPath('userData', customDataDir || path.join(app.getPath('appData'), 'ExodusUI'));

// Icon and sandbox flags must be set before the app is ready.
if (process.platform === 'win32') {
  app.commandLine.appendSwitch('high-dpi-support', '1');
  app.commandLine.appendSwitch('force-device-scale-factor', '1');
}

let mainWindow = null;

function profileStatePath() {
  return path.join(app.getPath('userData'), 'sim-state.json');
}

function readStateFile(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed[STATE_KEY] || parsed[LEGACY_STATE_KEY] || '' : '';
  } catch (error) {
    return '';
  }
}

function readProfileState() {
  const primary = readStateFile(profileStatePath());
  if (primary) return primary;
  if (customDataDir) return '';
  // Keep saved balances from builds that used the older app name and folder.
  const legacy = path.join(app.getPath('appData'), 'Exodus Simulator', 'sim-state.json');
  return readStateFile(legacy);
}

function writeProfileState(value) {
  try {
    const file = profileStatePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (!value) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
      return true;
    }
    fs.writeFileSync(file, JSON.stringify({ [STATE_KEY]: String(value) }), 'utf8');
    return true;
  } catch (error) {
    return false;
  }
}

function buildAppMenu() {
  const template = [
    {
      label: 'Exodus',
      submenu: [
        { label: 'Reload', role: 'reload' },
        { label: 'Full screen', role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Quit', role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { label: 'Undo', role: 'undo' },
        { label: 'Redo', role: 'redo' },
        { type: 'separator' },
        { label: 'Cut', role: 'cut' },
        { label: 'Copy', role: 'copy' },
        { label: 'Paste', role: 'paste' },
        { label: 'Select all', role: 'selectAll' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'brand', 'icon.ico');
  const win = new BrowserWindow({
    width: 1232,
    height: 692,
    minWidth: 980,
    minHeight: 660,
    show: false,
    title: appTitle,
    backgroundColor: '#0c0e0f',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    frame: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  mainWindow = win;
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  // Keep the page local: never open new windows or leave the local file.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('file:')) event.preventDefault();
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.on('sim-state:load', (event) => {
  event.returnValue = readProfileState();
});
ipcMain.on('sim-state:save', (event, value) => {
  event.returnValue = writeProfileState(value == null ? '' : String(value));
});
ipcMain.handle('market:fetch', () => fetchMarketSnapshot());

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    buildAppMenu();
    // Keep the renderer offline even if a link points somewhere else.
    // Public market prices are fetched by the main process, not the page.
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      const allowed = details.url.startsWith('file:') || details.url.startsWith('devtools:') || details.url.startsWith('data:') || details.url.startsWith('blob:');
      callback({ cancel: !allowed });
    });
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
