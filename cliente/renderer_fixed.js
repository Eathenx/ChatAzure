const sendBtn = document.getElementById('sendBtn');
const promptInput = document.getElementById('prompt');
const log = document.getElementById('log');

function appendLog(text) {
  log.textContent += text + "\n";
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

sendBtn.addEventListener('click', async () => {
  const prompt = promptInput.value.trim();
  if (!prompt) return;
  // show user message in conversation
  appendMessage('user', prompt);
  const r = await window.api.invokeRemoteChat(prompt);
  if (!r.ok) {
    appendLog('[RMI Error] ' + r.error);
    return;
  }
  // we won't show RMI OK; server may include answer in HTTP response
  if (r.answer) {
    appendMessage('assistant', r.answer);
  }

  // Conectar websocket para escuchar respuesta (will append when arrives)
  const conn = window.api.connectSocket(
    (status) => {/* optional: could show status */},
    (data) => {
      // show assistant response bubble
      appendMessage('assistant', data.answer);
      try { conn.disconnect(); } catch (e) {}
    },
    (err) => {
      appendLog('[remoteError] ' + (err.message || JSON.stringify(err)));
      try { conn.disconnect(); } catch (e) {}
    }
  );
});
