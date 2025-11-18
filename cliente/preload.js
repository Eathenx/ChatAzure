const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  invokeRemoteChat: async (prompt) => {
    // delegate HTTP POST to main process
    try {
      return await ipcRenderer.invoke('invokeRemoteChat', prompt);
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) };
    }
  },

  connectSocket: (onStatus, onResponse, onError) => {

    const responseListener = (ev, data) => onResponse && onResponse(data);
    const errorListener = (ev, data) => onError && onError(data);

    ipcRenderer.on('chatResponse', responseListener);
    ipcRenderer.on('remoteError', errorListener);
    ipcRenderer.send('socket-connect');

    return {
      disconnect: () => {
        try { 
          ipcRenderer.send('socket-disconnect');
        } catch (e) {}
        ipcRenderer.removeListener('chatResponse', responseListener);
        ipcRenderer.removeListener('remoteError', errorListener);
      }
    };
  }
});