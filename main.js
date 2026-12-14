/* PixelPult Lite – Electron-Hauptprozess
   Pult-Fenster + Ausgabe-Fenster (Vollbild auf dem zweiten Bildschirm = LED-Wand). */
const { app, BrowserWindow, ipcMain, screen, Menu, session, shell } = require('electron');
const path = require('path');

let win = null, out = null;
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function openOutput() {
  if (out && !out.isDestroyed()) { out.focus(); return; }
  const prim = screen.getPrimaryDisplay();
  const ext = screen.getAllDisplays().find(d => d.id !== prim.id);
  const b = ext ? ext.bounds : { x: prim.bounds.x + 60, y: prim.bounds.y + 60, width: 960, height: 540 };
  out = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height, frame: !ext, fullscreen: !!ext, backgroundColor: '#000000',
    title: 'PixelPult Lite – Ausgabe', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  out.setMenu(null);
  out.loadFile(path.join(__dirname, 'index.html'), { hash: 'output' });
  out.on('closed', () => { out = null; if (win && !win.isDestroyed()) win.webContents.send('outState', false); });
  if (win) win.webContents.send('outState', true);
}
function closeOutput() { if (out && !out.isDestroyed()) out.close(); }

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 1000, minHeight: 640, backgroundColor: '#0f1012', title: 'PixelPult Lite',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { win = null; closeOutput(); app.quit(); });
  screen.on('display-added', () => { if (win) win.webContents.send('displays', screen.getAllDisplays().length); });
  screen.on('display-removed', () => { if (win) win.webContents.send('displays', screen.getAllDisplays().length); });
});
ipcMain.handle('openOutput', () => openOutput());
ipcMain.handle('closeOutput', () => closeOutput());
ipcMain.handle('displays', () => screen.getAllDisplays().length);
ipcMain.handle('version', () => app.getVersion());
/* Nur Seiten dieses Projekts auf GitHub im Browser öffnen (Update-Hinweis, Kontaktformular) */
ipcMain.handle('openRelease', (e, url) => { if (typeof url === 'string' && (/^https:\/\/github\.com\/VIDIVERSE\/pixelpult(\/|$)/.test(url) || /^https:\/\/vidiverse\.github\.io\/pixelpult(\/|$)/.test(url))) shell.openExternal(url); });
app.on('window-all-closed', () => app.quit());
