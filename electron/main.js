const { app, BrowserWindow, ipcMain, dialog, desktopCapturer, screen, shell } = require('electron');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

// Per-launch secret token shared only with the local Python backend and trusted preload bridge
const AURA_AUTH_TOKEN = process.env.AURA_AUTH_TOKEN || crypto.randomBytes(32).toString('hex');

// Use ANGLE D3D11 backend - more stable on Windows while keeping WebGL working
// This fixes "GPU state invalid after WaitForGetOffsetInRange" error
app.commandLine.appendSwitch('use-angle', 'd3d11');
app.commandLine.appendSwitch('enable-features', 'Vulkan');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

let mainWindow;
let petWindow;
let pythonProcess;

function createWindow() {
    mainWindow = new BrowserWindow({
        title: 'Aura AI',
        icon: path.join(__dirname, '../public/aura-icon.png'),
        width: 1400,
        height: 850,
        minWidth: 1024,
        minHeight: 700,
        center: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
        },
        backgroundColor: '#000000',
        frame: false, // Frameless for custom UI
        show: false, // Don't show until ready
    });

    // In dev, load Vite server. In packaged/prod, load dist/index.html
    const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

    const loadFrontend = (retries = 3) => {
        const url = isDev ? 'http://localhost:5173' : null;
        const loadPromise = isDev
            ? mainWindow.loadURL(url)
            : mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));

        loadPromise
            .then(() => {
                console.log('Frontend loaded successfully!');
                windowWasShown = true;
                mainWindow.show();
                mainWindow.focus();
                if (isDev) {
                    mainWindow.webContents.openDevTools({ mode: 'detach' });
                }
            })
            .catch((err) => {
                console.error(`Failed to load frontend: ${err.message}`);
                if (retries > 0) {
                    console.log(`Retrying in 1 second... (${retries} retries left)`);
                    setTimeout(() => loadFrontend(retries - 1), 1000);
                } else {
                    console.error('Failed to load frontend after all retries. Keeping window open.');
                    windowWasShown = true;
                    mainWindow.show(); // Show anyway so user sees something
                }
            });
    };

    loadFrontend();

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:|^mailto:/i.test(url)) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });

    mainWindow.webContents.on('will-navigate', (event, url) => {
        const isLocalDev = url.startsWith('http://localhost:5173') || url.startsWith('http://127.0.0.1:5173');
        const isLocalFile = url.startsWith('file://');
        if (!isLocalDev && !isLocalFile) {
            event.preventDefault();
            if (/^https?:|^mailto:/i.test(url)) {
                shell.openExternal(url);
            }
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
        if (petWindow && !petWindow.isDestroyed()) {
            petWindow.close();
            petWindow = null;
        }
    });

    createPetWindow();
}

function createPetWindow() {
    if (petWindow && !petWindow.isDestroyed()) return;
    const display = screen.getPrimaryDisplay();
    const area = display.workArea;
    petWindow = new BrowserWindow({
        title: 'Aura Pet',
        width: 300,
        height: 260,
        x: area.x + area.width - 310,
        y: area.y + 60,
        transparent: true,
        frame: false,
        alwaysOnTop: true,
        focusable: false,
        skipTaskbar: true,
        resizable: false,
        hasShadow: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
        },
        show: false,
    });
    petWindow.setAlwaysOnTop(true, 'screen-saver');
    petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    petWindow.setIgnoreMouseEvents(true, { forward: true });
    const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';
    if (isDev) {
        petWindow.loadURL('http://localhost:5173/#pet');
    } else {
        petWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: 'pet' });
    }
    petWindow.once('ready-to-show', () => {
        if (petWindow && !petWindow.isDestroyed()) petWindow.showInactive();
    });
}

function startPythonBackend() {
    const backendEnv = { ...process.env, AURA_AUTH_TOKEN };
    if (app.isPackaged) {
        const bundledExe = path.join(process.resourcesPath, 'backend', 'aura-backend.exe');
        if (fs.existsSync(bundledExe)) {
            console.log(`Starting bundled backend: ${bundledExe}`);
            pythonProcess = spawn(bundledExe, [], {
                cwd: path.join(process.resourcesPath, 'backend'),
                env: backendEnv,
            });
        } else {
            const bundledScript = path.join(process.resourcesPath, 'backend', 'server.py');
            console.log(`Fallback starting Python backend: ${bundledScript}`);
            pythonProcess = spawn('python', [bundledScript], {
                cwd: path.join(process.resourcesPath, 'backend'),
                env: backendEnv,
            });
        }
    } else {
        const scriptPath = path.join(__dirname, '../backend/server.py');
        console.log(`Starting Python backend: ${scriptPath}`);
        pythonProcess = spawn('python', [scriptPath], {
            cwd: path.join(__dirname, '../backend'),
            env: backendEnv,
        });
    }

    pythonProcess.stdout.on('data', (data) => {
        console.log(`[Python]: ${data}`);
    });

    pythonProcess.stderr.on('data', (data) => {
        console.error(`[Python Error]: ${data}`);
    });
}

app.whenReady().then(() => {
    ipcMain.on('get-auth-token', (event) => {
        event.returnValue = AURA_AUTH_TOKEN;
    });

    ipcMain.on('open-external', (_, url) => {
        if (typeof url === 'string' && /^https?:|^mailto:/i.test(url)) {
            shell.openExternal(url);
        }
    });

    ipcMain.on('window-minimize', () => {
        if (mainWindow) mainWindow.minimize();
    });

    ipcMain.on('window-maximize', () => {
        if (mainWindow) {
            if (mainWindow.isMaximized()) {
                mainWindow.unmaximize();
            } else {
                mainWindow.maximize();
            }
        }
    });

    ipcMain.on('window-close', () => {
        if (mainWindow) mainWindow.close();
    });

    checkBackendPort(8000).then((isAuraBackend) => {
        if (isAuraBackend && !app.isPackaged) {
            console.log('Verified Aura AI backend already running on 127.0.0.1:8000 (dev mode).');
            waitForBackend().then(createWindow);
        } else {
            startPythonBackend();
            // Give it a moment to start, then wait for health check
            setTimeout(() => {
                waitForBackend().then(createWindow);
            }, 1000);
        }
    });

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

function checkBackendPort(port) {
    return new Promise((resolve) => {
        const http = require('http');
        const req = http.get(`http://127.0.0.1:${port}/status`, (res) => {
            if (res.statusCode !== 200) {
                res.resume();
                resolve(false);
                return;
            }
            let body = '';
            res.on('data', (chunk) => {
                if (body.length < 4096) body += chunk;
            });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    resolve(parsed && parsed.service === 'Aura AI Backend');
                } catch {
                    resolve(false);
                }
            });
        });
        req.on('error', () => {
            resolve(false);
        });
        req.setTimeout(1500, () => {
            req.destroy();
            resolve(false);
        });
    });
}

function waitForBackend() {
    return new Promise((resolve) => {
        const check = () => {
            const http = require('http');
            http.get('http://127.0.0.1:8000/status', (res) => {
                if (res.statusCode === 200) {
                    console.log('Backend is ready!');
                    resolve();
                } else {
                    console.log('Backend not ready, retrying...');
                    setTimeout(check, 1000);
                }
            }).on('error', (err) => {
                console.log('Waiting for backend...');
                setTimeout(check, 1000);
            });
        };
        check();
    });
}

let windowWasShown = false;

app.on('window-all-closed', () => {
    // Only quit if the window was actually shown at least once
    // This prevents quitting during startup if window creation fails
    if (process.platform !== 'darwin' && windowWasShown) {
        app.quit();
    } else if (!windowWasShown) {
        console.log('Window was never shown - keeping app alive to allow retries');
    }
});

app.on('will-quit', () => {
    console.log('App closing... Killing Python backend.');
    if (pythonProcess) {
        if (process.platform === 'win32') {
            // Windows: Force kill the process tree synchronously
            try {
                const { execSync } = require('child_process');
                execSync(`taskkill /pid ${pythonProcess.pid} /f /t`);
            } catch (e) {
                console.error('Failed to kill python process:', e.message);
            }
        } else {
            // Unix: SIGKILL
            pythonProcess.kill('SIGKILL');
        }
        pythonProcess = null;
    }
});

ipcMain.handle('select-folder', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory', 'createDirectory'],
        title: 'Select Project Folder',
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
    return res.filePaths[0];
});

ipcMain.on('pet-ignore-mouse', (_, ignore) => {
    if (!petWindow || petWindow.isDestroyed()) return;
    if (ignore) {
        petWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
        petWindow.setIgnoreMouseEvents(false);
    }
});

ipcMain.on('pet-move', (_, { dx, dy }) => {
    if (!petWindow || petWindow.isDestroyed()) return;
    const bounds = petWindow.getBounds();
    petWindow.setBounds({
        x: Math.round(bounds.x + dx),
        y: Math.round(bounds.y + dy),
        width: 300,
        height: 260,
    });
});

ipcMain.on('set-pet-visible', (_, visible) => {
    if (!petWindow || petWindow.isDestroyed()) {
        if (visible) createPetWindow();
        return;
    }
    if (visible) {
        petWindow.showInactive();
    } else {
        petWindow.hide();
    }
});

ipcMain.on('pet-action', (_, action) => {
    if (action === 'hide-pet') {
        if (petWindow && !petWindow.isDestroyed()) petWindow.hide();
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
        if (action !== 'hide-pet') {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
        }
        mainWindow.webContents.send('pet-action', action);
    }
});

ipcMain.handle('get-screen-sources', async () => {
    try {
        const sources = await desktopCapturer.getSources({
            types: ['window', 'screen'],
            thumbnailSize: { width: 420, height: 240 },
            fetchWindowIcons: true,
        });
        return sources
            .filter((s) => s.name && s.name !== 'Aura Pet')
            .map((s) => ({
                id: s.id,
                name: s.name,
                kind: s.id.startsWith('screen:') ? 'screen' : 'window',
                thumbnail: s.thumbnail ? s.thumbnail.toDataURL() : null,
                appIcon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null,
            }));
    } catch (err) {
        console.error('desktopCapturer error:', err);
        return [];
    }
});
