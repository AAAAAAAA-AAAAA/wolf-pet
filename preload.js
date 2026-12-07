/* wolf-pet/preload.js — safe bridge between renderer and main process */
const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = [
  'ready',          // renderer -> main: boot finished
  'passthrough',    // renderer -> main: enable/disable click-through
  'state',          // renderer -> main: { sound, follow, sit }
  'show-menu',      // renderer -> main: { x, y } open context menu
  'cycle-screen',   // renderer -> main: move window to next display
  'quit',           // renderer -> main
  'cmd',            // main -> renderer: menu commands
  'resize'          // main -> renderer: window bounds changed
];

contextBridge.exposeInMainWorld('wolf', {
  ipc: {
    send(channel, data) {
      if (CHANNELS.includes(channel)) ipcRenderer.send(channel, data);
    },
    on(channel, fn) {
      if (!CHANNELS.includes(channel)) return;
      ipcRenderer.on(channel, (_event, data) => fn(data));
    },
  },
});