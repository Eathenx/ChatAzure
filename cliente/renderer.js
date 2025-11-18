const sendBtn = document.getElementById('sendBtn');
const promptInput = document.getElementById('prompt');
const log = document.getElementById('log');

function appendLog(text) {
  // Accept either a single string or an array of strings
  if (Array.isArray(text)) {
    text.forEach(t => appendLog(t));
    return;
  }

  const line = document.createElement('div');
  line.className = 'log-line';
  line.textContent = String(text);
  log.appendChild(line);
  // Scroll the new line into view
  line.scrollIntoView({ behavior: 'smooth', block: 'end' });
}


function appendMessage(role, text) {
  const wrapper = document.createElement('div');
  if (role === 'user') {
    wrapper.className = 'user-message';
  } else {
    wrapper.className = 'assistant-message';
  }
  wrapper.textContent = text;
  log.appendChild(wrapper);
  // scroll to bottom
  wrapper.scrollIntoView({ behavior: 'smooth', block: 'end' });
}
// Persistent socket connection for the renderer
let conn = null;

function setupPersistentSocket() {
  if (!window.api) return;
  if (conn) return;
  conn = window.api.connectSocket(
    (status) => {
      // optional: could show a silent indicator
      console.debug('socket status:', status && status.message);
    },
    (data) => {
      // show assistant response bubble
      if (data && data.answer) appendMessage('assistant', data.answer);
      try { sendBtn.disabled = false; } catch (e) {}
    },
    (err) => {
      appendLog('[remoteError] ' + (err && (err.message || JSON.stringify(err))));
      try { conn && conn.disconnect(); } catch (e) {}
      conn = null;
      try { sendBtn.disabled = false; } catch (e) {}
    }
  );
}


window.addEventListener('DOMContentLoaded', () => {
  try { setupPersistentSocket(); } catch (e) { console.error('setup socket failed', e); }
});

promptInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendBtn.click();
  }
});

sendBtn.addEventListener('click', async () => {
  const prompt = promptInput.value.trim();
  if (!prompt) return;

  appendMessage('user', prompt);

  try {
    promptInput.value = '';
    if (typeof autoExpand === 'function') try { autoExpand(promptInput); } catch (e) {}
    promptInput.focus();
  } catch (e) {}

  sendBtn.disabled = true;

  try {
    if (!window.api) {
      appendLog('Preload no se cargó o fallo');
      console.error('window keys:', Object.keys(window).slice(0,50));
      sendBtn.disabled = false;
      return;
    }


    try { setupPersistentSocket(); } catch (e) { appendLog('No se pudo asegurar websocket: ' + (e && e.message)); }

    await new Promise(res => setTimeout(res, 200));

    const r = await window.api.invokeRemoteChat(prompt);
    if (!r || !r.ok) {
      appendLog('RMI Error ' + (r ? r.error : 'Error desconocido'));
      sendBtn.disabled = false;
      return;
    }
    if (r.answer) appendMessage('assistant', r.answer);


  } catch (err) {
    appendLog('Error inesperado' + (err && err.message ? err.message : String(err)));
    sendBtn.disabled = false;
  }
});