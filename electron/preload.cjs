const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workMonitorDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  getScreenSourceId: () => ipcRenderer.invoke('workmonitor:get-screen-source-id'),
  agentRequest: (endpoint, body) => ipcRenderer.invoke('workmonitor:agent-request', endpoint, body),
  consumeHandoff: () => ipcRenderer.invoke('workmonitor:consume-handoff'),
  onHandoff: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('workmonitor:handoff', listener);
    return () => ipcRenderer.removeListener('workmonitor:handoff', listener);
  },
  appVersion: () => ipcRenderer.invoke('workmonitor:update-get-status').then((s) => (s && s.version) || ''),
  getUpdateStatus: () => ipcRenderer.invoke('workmonitor:update-get-status'),
  checkForUpdates: () => ipcRenderer.invoke('workmonitor:update-check'),
  downloadUpdate: () => ipcRenderer.invoke('workmonitor:update-download'),
  installUpdate: () => ipcRenderer.invoke('workmonitor:update-install'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('workmonitor:update-status', listener);
    return () => ipcRenderer.removeListener('workmonitor:update-status', listener);
  },
  setAlwaysOnTop: (value) => ipcRenderer.invoke('workmonitor:set-always-on-top', !!value),
});