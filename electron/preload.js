const { contextBridge, ipcRenderer } = require('electron');

const SEND_CHANNELS = new Set([
    'window-minimize',
    'window-maximize',
    'window-close',
    'pet-ignore-mouse',
    'pet-move',
    'set-pet-visible',
    'pet-action',
]);

const INVOKE_CHANNELS = new Set([
    'select-folder',
    'get-screen-sources',
]);

const RECEIVE_CHANNELS = new Set([
    'pet-action',
]);

const listeners = new WeakMap();

contextBridge.exposeInMainWorld('auraDesktop', {
    isElectron: true,
    send(channel, ...args) {
        if (SEND_CHANNELS.has(channel)) {
            ipcRenderer.send(channel, ...args);
        }
    },
    invoke(channel, ...args) {
        if (INVOKE_CHANNELS.has(channel)) {
            return ipcRenderer.invoke(channel, ...args);
        }
        return Promise.reject(new Error(`Blocked IPC invoke channel: ${channel}`));
    },
    on(channel, callback) {
        if (!RECEIVE_CHANNELS.has(channel) || typeof callback !== 'function') return;
        const wrapped = (_event, ...args) => callback(_event, ...args);
        listeners.set(callback, wrapped);
        ipcRenderer.on(channel, wrapped);
    },
    removeListener(channel, callback) {
        if (!RECEIVE_CHANNELS.has(channel) || typeof callback !== 'function') return;
        const wrapped = listeners.get(callback);
        if (wrapped) {
            ipcRenderer.removeListener(channel, wrapped);
            listeners.delete(callback);
        }
    },
    openExternal(url) {
        if (typeof url === 'string' && /^https?:|^mailto:/i.test(url)) {
            ipcRenderer.send('open-external', url);
        }
    },
    getAuthToken() {
        return ipcRenderer.sendSync('get-auth-token');
    },
});
