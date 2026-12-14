const {
  app,
  BrowserWindow,
  shell,
  desktopCapturer,
  session,
  ipcMain,
  screen,
  Tray,
  Menu,
  nativeImage,
} = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');

let mainWindow = null;

// Feature 17: the app window shows the LIVE web app, so every web update reaches
// employees without a new installer. The installer only changes when Electron or
// the activity agent changes. For local testing set WORKMONITOR_ELECTRON_DEV_URL.
const LIVE_URL = 'https://workmonitor.webtester976.workers.dev';
const APP_URL = process.env.WORKMONITOR_ELECTRON_DEV_URL || LIVE_URL;
const APP_ORIGIN = new URL(APP_URL).origin;

function isTrustedUrl(url) {
  try {
    return new URL(url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

// Only one copy of the app may run (otherwise two timers can track together).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// ---------------------------------------------------------------------------
// workmonitor:// protocol - "Open in Desktop App" button on the web dashboard
// ---------------------------------------------------------------------------
const PROTOCOL = 'workmonitor';

function registerProtocol() {
  try {
    if (process.defaultApp && process.argv.length >= 2) {
      // `npm run desktop:dev` (electron .) - register with the project path.
      app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    } else {
      // Installed app.
      app.setAsDefaultProtocolClient(PROTOCOL);
    }
  } catch (e) {
    console.warn('Could not register workmonitor:// protocol:', e);
  }
}

function focusMainWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

// workmonitor://open?token=...&start=1
// token = one-time handoff token from the web dashboard (valid ~2 min).
// The renderer exchanges it for a login session and (start=1) starts tracking.
let pendingHandoff = null;

function sendHandoffToRenderer() {
  if (!pendingHandoff || !mainWindow || mainWindow.isDestroyed()) return;
  const wc = mainWindow.webContents;
  if (wc.isLoading()) return; // delivered after did-finish-load / by consume call
  wc.send('workmonitor:handoff', pendingHandoff);
}

function handleProtocolUrl(url) {
  if (typeof url !== 'string' || !url.toLowerCase().startsWith(PROTOCOL + '://')) return;
  console.log('[PROTOCOL] opened via', url.split('?')[0]);
  focusMainWindow();

  try {
    const parsed = new URL(url);
    const token = (parsed.searchParams.get('token') || '').trim();
    if (token && /^[a-zA-Z0-9_-]{16,200}$/.test(token)) {
      pendingHandoff = {
        token,
        start: parsed.searchParams.get('start') === '1',
        receivedAt: Date.now(),
      };
      sendHandoffToRenderer();
    }
  } catch (e) {
    console.warn('[PROTOCOL] bad url', e && e.message);
  }
}

// Renderer pulls the handoff once (covers cold start before React is ready).
ipcMain.handle('workmonitor:consume-handoff', () => {
  const value = pendingHandoff;
  pendingHandoff = null;
  return value;
});

function findProtocolArg(argv) {
  return (argv || []).find(
    (a) => typeof a === 'string' && a.toLowerCase().startsWith(PROTOCOL + '://')
  );
}

// Windows/Linux: link clicked while the app is already running.
app.on('second-instance', (_event, argv) => {
  focusMainWindow();
  const url = findProtocolArg(argv);
  if (url) handleProtocolUrl(url);
});

// macOS: link clicked.
app.on('open-url', (event, url) => {
  event.preventDefault();
  handleProtocolUrl(url);
});

// ---------------------------------------------------------------------------
// In-app updates (electron-updater)
// Releases are published to the GitHub repo set in package.json -> build.publish.
// The renderer shows "Update available" and the employee clicks to update.
// ---------------------------------------------------------------------------
let autoUpdater = null;
let updateStatus = { state: 'idle', version: app.getVersion(), percent: 0 };
let updateCheckTimer = null;

function setUpdateStatus(patch) {
  updateStatus = { ...updateStatus, ...patch };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('workmonitor:update-status', updateStatus);
  }
}

function checkForUpdatesSafe() {
  if (!autoUpdater) return Promise.resolve();
  return autoUpdater.checkForUpdates().catch((e) => {
    console.warn('[UPDATE] check failed:', e && e.message);
  });
}

function setupAutoUpdater() {
  // Updates only work in the installed app, never in `desktop:dev`.
  if (!app.isPackaged) return;

  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (e) {
    console.warn('[UPDATE] electron-updater not available:', e && e.message);
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on('checking-for-update', () => setUpdateStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (info) =>
    setUpdateStatus({ state: 'available', newVersion: info && info.version, percent: 0 })
  );
  autoUpdater.on('update-not-available', () => setUpdateStatus({ state: 'none' }));
  autoUpdater.on('download-progress', (p) =>
    setUpdateStatus({ state: 'downloading', percent: Math.round((p && p.percent) || 0) })
  );
  autoUpdater.on('update-downloaded', (info) =>
    setUpdateStatus({ state: 'downloaded', newVersion: info && info.version, percent: 100 })
  );
  autoUpdater.on('error', (e) => {
    console.warn('[UPDATE] error:', e && e.message);
    setUpdateStatus({ state: 'error' });
  });

  // First check shortly after start, then every 30 minutes.
  setTimeout(() => void checkForUpdatesSafe(), 15 * 1000);
  updateCheckTimer = setInterval(() => void checkForUpdatesSafe(), 30 * 60 * 1000);
}

ipcMain.handle('workmonitor:update-get-status', () => updateStatus);
ipcMain.handle('workmonitor:update-check', async () => {
  if (!autoUpdater) {
    setUpdateStatus({ state: 'none' });
    return updateStatus;
  }
  await checkForUpdatesSafe();
  return updateStatus;
});
ipcMain.handle('workmonitor:update-download', async () => {
  if (!autoUpdater) return false;
  try {
    setUpdateStatus({ state: 'downloading', percent: 0 });
    await autoUpdater.downloadUpdate();
    return true;
  } catch (e) {
    console.warn('[UPDATE] download failed:', e && e.message);
    setUpdateStatus({ state: 'error' });
    return false;
  }
});
ipcMain.handle('workmonitor:update-install', () => {
  if (!autoUpdater) return false;
  // Silent install, then start the app again.
  setImmediate(() => autoUpdater.quitAndInstall(true, true));
  return true;
});

// ---------------------------------------------------------------------------
// Window - small Hubstaff-style timer window
// ---------------------------------------------------------------------------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 380,
    height: 640,
    minWidth: 340,
    minHeight: 520,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    title: 'WorkMonitor',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Timer must keep ticking and screenshots must keep firing even when
      // the window is minimised / hidden behind other windows.
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow && mainWindow.show());
  mainWindow.webContents.on('did-finish-load', () => sendHandoffToRenderer());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Debug helpers: F12 or Ctrl+Shift+I opens DevTools; load errors are logged.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isF12 = input.type === 'keyDown' && input.key === 'F12';
    const isCtrlShiftI =
      input.type === 'keyDown' && input.control && input.shift && String(input.key).toLowerCase() === 'i';
    const isReload =
      input.type === 'keyDown' &&
      (input.key === 'F5' || (input.control && String(input.key).toLowerCase() === 'r'));
    if (isF12 || isCtrlShiftI) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    } else if (isReload) {
      loadMainPage();
      event.preventDefault();
    }
  });

  // Shows a readable message instead of a blank white window.
  const showErrorPage = (title, detail) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const msg =
      '<body style="font-family:Segoe UI,Arial;padding:24px;color:#0f172a">' +
      '<h3>' + title + '</h3><p>' + detail + '</p>' +
      '<p>Press <b>Ctrl + R</b> to try again. Version ' + app.getVersion() + '.</p></body>';
    mainWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(msg));
  };

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
    console.error('[LOAD FAILED]', code, desc, url);
    if (isMainFrame && code !== -3 && !String(url).startsWith('data:')) {
      showErrorPage('WorkMonitor could not load', String(desc || 'Unknown error'));
    }
  });

  // Watchdog: if React never rendered anything, show a message, not a blank window.
  mainWindow.webContents.on('did-finish-load', () => {
    const currentUrl = mainWindow.webContents.getURL();
    if (currentUrl.startsWith('data:')) return;
    setTimeout(async () => {
      try {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        const rendered = await mainWindow.webContents.executeJavaScript(
          "!!(document.getElementById('root') && document.getElementById('root').children.length)"
        );
        if (!rendered) {
          console.error('[WATCHDOG] React did not render. Showing error page.');
          showErrorPage('WorkMonitor did not start', 'The app screen stayed empty.');
        }
      } catch (e) {
        console.warn('[WATCHDOG] check failed:', e && e.message);
      }
    }, 10000);
  });

  function loadMainPage() {
    mainWindow.loadURL(APP_URL);
  }

  // Never navigate the app window away from the WorkMonitor site.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('data:') || isTrustedUrl(url)) return;
    event.preventDefault();
    if (url.startsWith('https://')) shell.openExternal(url);
  });

  loadMainPage();

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ---------------------------------------------------------------------------
// Screen capture
// ---------------------------------------------------------------------------
async function getPrimaryScreenSource() {
  const primary = screen.getPrimaryDisplay();
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 1, height: 1 },
  });
  if (!sources.length) return null;
  // Prefer the primary display, fall back to the first screen.
  return (
    sources.find((s) => String(s.display_id) === String(primary.id)) ||
    sources[0]
  );
}

// Renderer asks for the screen source id, then calls
// getUserMedia({ chromeMediaSource: 'desktop', chromeMediaSourceId }).
// This needs NO share-screen picker and works inside Electron.
ipcMain.handle('workmonitor:get-screen-source-id', async () => {
  try {
    const source = await getPrimaryScreenSource();
    return source ? source.id : null;
  } catch (error) {
    console.error('get-screen-source-id failed:', error);
    return null;
  }
});

ipcMain.handle('workmonitor:set-always-on-top', (_event, value) => {
  if (mainWindow) mainWindow.setAlwaysOnTop(!!value, 'floating');
  return !!value;
});

// ---------------------------------------------------------------------------
// Activity agent (global mouse/keyboard counters via uiohook-napi)
// ---------------------------------------------------------------------------
function startActivityAgent() {
  // Runs the agent INSIDE the Electron main process - no separate process,
  // no manual "npm run activity-agent". (Packaged: app.asar.unpacked.)
  const base = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'desktop-agent')
    : path.join(__dirname, '..', 'desktop-agent');
  const script = path.join(base, 'desktop-agent.cjs');
  if (!fs.existsSync(script)) {
    console.warn('Activity agent not found at', script);
    return;
  }
  // Program Files may be read-only: keep the agent state in the user's data folder.
  process.env.WM_STATE_FILE = path.join(app.getPath('userData'), 'activity-agent-state.json');
  process.env.WORKMONITOR_EMBEDDED = '1';
  try {
    require(script);
    console.log('Activity agent started in-process.');
  } catch (e) {
    console.error('Activity agent failed to start:', e);
  }
}

// Renderer -> local agent without browser CORS (file:// origin is "null").
ipcMain.handle('workmonitor:agent-request', (_event, endpoint, body) => {
  return new Promise((resolve) => {
    const payload = JSON.stringify(body || {});
    const req = http.request(
      {
        host: '127.0.0.1',
        port: 3210,
        path: String(endpoint || '/status'),
        method: 'POST',
        timeout: 1500,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let data = null;
          try { data = JSON.parse(raw); } catch {}
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data });
        });
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, status: 0, data: null }); });
    req.on('error', () => resolve({ ok: false, status: 0, data: null }));
    req.write(payload);
    req.end();
  });
});

// A second agent already owning port 3210 must not crash the app.
process.on('uncaughtException', (error) => {
  if (error && error.code === 'EADDRINUSE') {
    console.warn('Activity agent port already in use - using the running agent.');
    return;
  }
  console.error('Uncaught exception:', error);
});

// Feature 17b: tray. Closing the window hides it; agent and timer keep running.
let tray = null;
let isQuitting = false;

async function createTray() {
  try {
    let icon = nativeImage.createEmpty();
    try { icon = await app.getFileIcon(process.execPath, { size: 'small' }); } catch {}
    tray = new Tray(icon);
    tray.setToolTip('WorkMonitor');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show WorkMonitor', click: () => focusMainWindow() },
      { label: 'Open full dashboard', click: () => shell.openExternal(LIVE_URL) },
      { type: 'separator' },
      { label: 'Quit WorkMonitor', click: () => { isQuitting = true; app.quit(); } },
    ]));
    tray.on('click', () => focusMainWindow());
  } catch (e) {
    console.warn('[TRAY] could not create tray:', e && e.message);
    tray = null;
  }
}

app.on('before-quit', () => { isQuitting = true; });

app.whenReady().then(() => {
  registerProtocol();
  startActivityAgent();
  app.setAppUserModelId('com.workmonitor.desktop');

  // Allow the permissions the app needs (screen capture, notifications).
  session.defaultSession.setPermissionRequestHandler(
    (wc, permission, callback) => {
      if (!isTrustedUrl(wc.getURL())) return callback(false);
      const allowed = [
        'media',
        'display-capture',
        'notifications',
        'fullscreen',
      ];
      callback(allowed.includes(permission));
    }
  );
  session.defaultSession.setPermissionCheckHandler((wc, permission) =>
    (!wc || isTrustedUrl(wc.getURL())) &&
    ['media', 'display-capture', 'notifications', 'fullscreen'].includes(
      permission
    )
  );

  // Fallback for getDisplayMedia(): auto-pick the primary screen.
  session.defaultSession.setDisplayMediaRequestHandler(
    async (_request, callback) => {
      try {
        const source = await getPrimaryScreenSource();
        if (!source) {
          console.error('No screen source is available for capture.');
          callback({});
          return;
        }
        callback({ video: source });
      } catch (error) {
        console.error('Could not initialize Electron screen capture:', error);
        callback({});
      }
    },
    { useSystemPicker: false }
  );

  createWindow();
  void createTray();
  setupAutoUpdater();

  // App was closed and started by the link: window opens normally.
  const startupUrl = findProtocolArg(process.argv);
  if (startupUrl) handleProtocolUrl(startupUrl);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
