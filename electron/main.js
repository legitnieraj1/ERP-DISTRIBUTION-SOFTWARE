const { app, BrowserWindow, shell, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const http = require('http');

const PORT = 3199;
let serverProcess = null;
let mainWindow = null;
const isDev = !app.isPackaged;

// ─── Single instance lock ─────────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}
app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// ─── Start Next.js standalone server ─────────────────────────────────────────
function findServerScript(standaloneRoot, depth) {
  if (depth === undefined) depth = 0;
  if (depth > 4) return null;
  const rootScript = path.join(standaloneRoot, 'server.js');
  if (fs.existsSync(rootScript)) return { script: rootScript, cwd: standaloneRoot };
  try {
    const entries = fs.readdirSync(standaloneRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== 'node_modules') {
        const found = findServerScript(path.join(standaloneRoot, entry.name), depth + 1);
        if (found) return found;
      }
    }
  } catch (_) {}
  return null;
}

function requireServerScript(standaloneRoot) {
  const result = findServerScript(standaloneRoot);
  if (!result) throw new Error(`server.js not found under ${standaloneRoot}`);
  return result;
}

function freePort(port) {
  const { exec } = require('child_process');
  return new Promise(resolve => {
    exec(`lsof -ti :${port} | xargs kill -9 2>/dev/null; true`, { shell: true }, () => resolve());
  });
}

async function startServer() {
  await freePort(PORT); // kill any stale process holding the port

  return new Promise((resolve, reject) => {
    const standaloneDir = path.join(process.resourcesPath, 'app', '.next', 'standalone');
    const { script: serverScript, cwd: serverCwd } = requireServerScript(standaloneDir);

    let settled = false;

    // ELECTRON_RUN_AS_NODE=1 makes the Electron binary behave as Node.js
    serverProcess = spawn(process.execPath, [serverScript], {
      cwd: serverCwd,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        PORT: String(PORT),
        HOSTNAME: '127.0.0.1',
        NODE_ENV: 'production',
      },
      stdio: 'pipe',
    });

    serverProcess.stdout.on('data', d => console.log('[server]', String(d).trim()));
    serverProcess.stderr.on('data', d => console.error('[server-err]', String(d).trim()));
    serverProcess.on('error', err => { if (!settled) { settled = true; reject(err); } });
    serverProcess.on('exit', code => {
      if (!settled && code !== 0 && code !== null) { settled = true; reject(new Error(`Server exited with code ${code}`)); }
    });

    // Poll until the port responds
    const deadline = Date.now() + 20000;
    const poll = setInterval(() => {
      http.get(`http://127.0.0.1:${PORT}`, () => {
        clearInterval(poll);
        if (!settled) { settled = true; resolve(); }
      }).on('error', () => {
        if (Date.now() > deadline) {
          clearInterval(poll);
          if (!settled) { settled = true; reject(new Error('Server did not start within 20s')); }
        }
      });
    }, 400);
  });
}

// ─── Loading HTML (shown while server starts) ─────────────────────────────────
const LOADING_HTML = `data:text/html,<!DOCTYPE html>
<html>
<head><style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{background:#0F172A;display:flex;align-items:center;justify-content:center;
       height:100vh;font-family:-apple-system,sans-serif}
  .wrap{text-align:center;color:white}
  .icon{width:72px;height:72px;background:#F59E0B;border-radius:16px;
        display:flex;align-items:center;justify-content:center;
        font-size:36px;font-weight:900;margin:0 auto 20px;color:#0F172A}
  h2{font-size:22px;margin-bottom:8px}
  p{color:#94A3B8;font-size:14px}
  .dot{display:inline-block;animation:blink 1.2s infinite}
  .dot:nth-child(2){animation-delay:.2s}
  .dot:nth-child(3){animation-delay:.4s}
  @keyframes blink{0%,80%,100%{opacity:.2}40%{opacity:1}}
</style></head>
<body>
  <div class="wrap">
    <div class="icon">E</div>
    <h2>Distribution ERP</h2>
    <p>Starting<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span></p>
  </div>
</body>
</html>`;

// ─── Create Window ────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Distribution ERP',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: true,
    backgroundColor: '#0F172A',
  });

  mainWindow.loadURL(LOADING_HTML);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

function loadApp() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(`http://127.0.0.1:${PORT}`);
  }
}

// ─── Menu ─────────────────────────────────────────────────────────────────────
function buildMenu() {
  const tpl = [
    {
      label: 'File',
      submenu: [
        { label: 'New Invoice', accelerator: 'CmdOrCtrl+N', click: () => mainWindow?.webContents.executeJavaScript(`window.location.href='/billing/new'`) },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'zoomin' }, { role: 'zoomout' }, { role: 'resetzoom' }] },
  ];
  if (process.platform === 'darwin') {
    tpl.unshift({ label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, { role: 'quit' }] });
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  buildMenu();
  createWindow(); // show loading screen immediately

  try {
    if (!isDev) {
      await startServer();
    }
    loadApp();
  } catch (err) {
    console.error('Startup error:', err);
    dialog.showErrorBox('Distribution ERP — Startup Failed', `Could not start server:\n\n${err.message}\n\nPlease reinstall the app.`);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      loadApp();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    serverProcess = null;
  }
});
