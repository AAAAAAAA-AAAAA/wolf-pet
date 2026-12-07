/* wolf-pet/main.js
   Desktop pet overlay: a transparent, always-on-top window that covers the
   current screen. Clicks pass through everything except the wolf itself. */
const { app, BrowserWindow, screen, Menu, Tray, ipcMain, nativeImage } = require('electron');
const path = require('path');
const Sprites = require('./sprites.js');

let win = null;
let tray = null;
let passthrough = true;
let pinned = false; // float over fullscreen apps
const state = { sound: true, follow: false, sit: false, fullness: 0 };
const smoke = process.argv.slice(1).includes('--smoke');

function send(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

function trayIcon() {
  try {
    const r = Sprites.rasterize(Sprites.trayRects(), Sprites.TRAY_W, Sprites.TRAY_H, 1);
    return nativeImage.createFromBuffer(Buffer.from(r.data), { width: r.width, height: r.height });
  } catch (e) {
    return nativeImage.createEmpty();
  }
}

function buildMenu() {
  return Menu.buildFromTemplate([
    { label: state.sit ? '😃 Stand up' : '🦴 Sit down', click: () => send('cmd', { kind: 'sit' }) },
    { label: '🐾 Follow my cursor', type: 'checkbox', checked: state.follow, click: () => send('cmd', { kind: 'follow' }) },
    { type: 'separator' },
    { label: '🔊 Pet sounds', type: 'checkbox', checked: state.sound, click: () => send('cmd', { kind: 'sound' }) },
    { label: '🌙 Howl', click: () => send('cmd', { kind: 'howl' }) },
    { label: '🦴 Feed a bone', enabled: state.fullness < 1, click: () => send('cmd', { kind: 'feed' }) },
    { type: 'separator' },
    { label: '➕ Bigger wolf', click: () => send('cmd', { kind: 'zoom', dir: 1 }) },
    { label: '➖ Smaller wolf', click: () => send('cmd', { kind: 'zoom', dir: -1 }) },
    { label: '🖥️  Move to next screen', click: () => cycleScreen() },
    { label: '📌 Float over fullscreen apps', type: 'checkbox', checked: pinned, click: () => togglePin() },
    { label: '💬 Show tips', click: () => send('cmd', { kind: 'tips' }) },
    { type: 'separator' },
    { label: '❌ Quit wolf', click: () => app.quit() },
  ]);
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: state.sit ? '😃 Stand up' : '🦴 Sit down', click: () => send('cmd', { kind: 'sit' }) },
    { label: '💬 Show tips', click: () => send('cmd', { kind: 'tips' }) },
    { label: '🌙 Howl', click: () => send('cmd', { kind: 'howl' }) },
    { label: '🦴 Feed a bone', enabled: state.fullness < 1, click: () => send('cmd', { kind: 'feed' }) },
    { type: 'separator' },
    { label: '❌ Quit wolf', click: () => app.quit() },
  ]);
}

function cycleScreen() {
  if (!win) return;
  const displays = screen.getAllDisplays();
  if (displays.length < 2) {
    send('cmd', { kind: 'toast', text: 'There is only one screen 🙂' });
    return;
  }
  const b = win.getBounds();
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  let idx = displays.findIndex(d =>
    cx >= d.bounds.x && cx < d.bounds.x + d.bounds.width &&
    cy >= d.bounds.y && cy < d.bounds.y + d.bounds.height);
  if (idx < 0) idx = 0;
  const next = displays[(idx + 1) % displays.length];
  win.setBounds({ x: next.workArea.x, y: next.workArea.y, width: next.workArea.width, height: next.workArea.height }, false);
  send('resize', {});
}

function togglePin() {
  pinned = !pinned;
  if (win) win.setAlwaysOnTop(true, pinned ? 'screen-saver' : 'floating');
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    x: wa.x, y: wa.y, width: wa.width, height: wa.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    focusable: false,          // never steal keyboard focus from your apps
    hasShadow: false,
    fullscreenable: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile('index.html');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('wolf-pet: failed to load window', code, desc, url);
    if (smoke) app.exit(1);
  });
  win.on('closed', () => { win = null; });
}

/* ---------- ipc ---------- */
ipcMain.on('ready', () => {
  if (smoke) {
    setTimeout(() => {
      console.log('WOLF_SMOKE_OK: main process + renderer booted cleanly');
      app.exit(0);
    }, 1200);
  }
});
ipcMain.on('passthrough', (_e, ignore) => {
  if (!win || win.isDestroyed()) return;
  if (ignore !== passthrough) {
    passthrough = ignore;
    win.setIgnoreMouseEvents(ignore, { forward: true });
  }
});
ipcMain.on('state', (_e, s) => {
  Object.assign(state, s || {});
  if (tray && !tray.isDestroyed()) {
    tray.setToolTip(
      state.fullness >= 1 ? 'Wolf Pet 🐺 · full 😋'
      : state.fullness <= 0.15 ? 'Wolf Pet 🐺 · hungry 🦴'
      : 'Wolf Pet 🐺'
    );
    tray.setContextMenu(buildTrayMenu());
  }
});
ipcMain.on('show-menu', (_e, point) => {
  if (!point) return;
  buildMenu().popup({ x: point.x, y: point.y });
});
ipcMain.on('cycle-screen', () => cycleScreen());
ipcMain.on('quit', () => app.quit());

/* ---------- app lifecycle ---------- */
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  app.whenReady().then(() => {
    createWindow();
    try {
      tray = new Tray(trayIcon());
      tray.setToolTip('Wolf Pet 🐺');
      tray.setContextMenu(buildTrayMenu());
    } catch (e) { /* tray is a bonus */ }
    if (smoke) {
      setTimeout(() => {
        console.error('WOLF_SMOKE_FAIL: renderer never became ready in 20s');
        app.exit(1);
      }, 20000);
    }
  });
}

app.on('second-instance', () => {
  if (win) win.show();
});
app.on('window-all-closed', () => app.quit());
app.on('activate', () => {
  if (!win) createWindow();
});