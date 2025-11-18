const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const axios = require('axios');
const { io } = require('socket.io-client');

const RMI_ENDPOINT = "http://localhost:3000/chat";
const WEBSOCKET_URL = "ws://localhost:3000";
const CLIENT_ID = "USER_12345";
const SIMPLE_AUTH_KEY = "mi-clave-secreta-123";

const sockets = new Map();

ipcMain.handle('invokeRemoteChat', async (event, prompt) => {
  const maxAttempts = 3;
  const timeoutMs = 60000; 
  const delay = (ms) => new Promise(res => setTimeout(res, ms));

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const resp = await axios.post(RMI_ENDPOINT, { prompt, clientId: CLIENT_ID }, {
        headers: { 'Content-Type': 'application/json', 'X-Auth-Key': SIMPLE_AUTH_KEY },
        timeout: timeoutMs
      });
      return { ok: true, message: resp.data.message, taskId: resp.data.taskId };
    } catch (err) {
      return { ok: false, error: msg, details: err.response?.data || null };
    }
  }
});

ipcMain.on('socket-connect', (event) => {
  const wcId = event.sender.id;
  if (sockets.has(wcId)) return;
  const socket = io(WEBSOCKET_URL, { query: { clientId: CLIENT_ID } });

  socket.on('chatResponse', (data) => event.sender.send('chatResponse', data));
  socket.on('remoteError', (err) => event.sender.send('remoteError', err));
  socket.on('connect_error', (err) => event.sender.send('remoteError', { message: 'connect_error', details: err && err.message }));
  sockets.set(wcId, socket);
});

ipcMain.on('socket-disconnect', (event) => {
  const wcId = event.sender.id;

  const socket = sockets.get(wcId);
  if (socket) {
    try { socket.disconnect(); } catch (e) { console.error('error al desconectar socket', e && e.message); }
    sockets.delete(wcId);
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.setMenuBarVisibility(false);
  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});