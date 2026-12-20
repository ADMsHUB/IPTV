const { app, BrowserWindow, Menu, Notification, ipcMain, shell } = require('electron');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch (_) {
  autoUpdater = null;
}

const GITHUB_RELEASES_API = 'https://api.github.com/repos/ADMsHUB/IPTV/releases/latest';
const GITHUB_RELEASES_PAGE = 'https://github.com/ADMsHUB/IPTV/releases/latest';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

let mainWindow = null;
let staticServer = null;
let latestRemoteInfo = null;
let updateDownloaded = false;
let nativeAutoUpdateSupported = false;

function sendUpdaterStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function handleAuthDeepLink(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ''));
    if (parsed.protocol !== 'admxtv:' || parsed.host.toLowerCase() !== 'auth' || !parsed.pathname.startsWith('/telegram')) {
      return false;
    }
    const code = parsed.searchParams.get('code') || '';
    const state = parsed.searchParams.get('state') || '';
    const err = parsed.searchParams.get('error') || '';
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const js = `window.__admxtvOnTelegramCallback && window.__admxtvOnTelegramCallback(${JSON.stringify(code)}, ${JSON.stringify(state)}, ${JSON.stringify(err)});`;
      mainWindow.webContents.executeJavaScript(js, true).catch(() => {});
    }
    return true;
  } catch (_) {
    return false;
  }
}

function canUseNativeAutoUpdater() {
  if (!autoUpdater || !app.isPackaged) return false;
  if (process.platform === 'win32') {
    return !process.env.PORTABLE_EXECUTABLE_DIR;
  }
  if (process.platform === 'linux') {
    return Boolean(process.env.APPIMAGE);
  }
  // Unsigned macOS DMGs/ZIPs cannot replace themselves via Squirrel.Mac; fall back to direct DMG download.
  return false;
}

function compareSemVer(remote, current) {
  const parse = (v) => String(v || '0').replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const r = parse(remote);
  const c = parse(current);
  const len = Math.max(r.length, c.length);
  for (let i = 0; i < len; i++) {
    const rv = r[i] || 0;
    const cv = c[i] || 0;
    if (rv > cv) return 1;
    if (rv < cv) return -1;
  }
  return 0;
}

function pickInstallerAssetUrl(assets = []) {
  const pick = (predicate) => assets.find((a) => a && a.name && a.browser_download_url && predicate(a.name.toLowerCase()));
  let match = null;
  if (process.platform === 'win32') {
    match = process.env.PORTABLE_EXECUTABLE_DIR
      ? pick((n) => n.endsWith('-portable.exe')) || pick((n) => n.endsWith('.exe'))
      : pick((n) => n.endsWith('-setup.exe')) || pick((n) => n.endsWith('.exe'));
  } else if (process.platform === 'darwin') {
    match = pick((n) => n.endsWith('.dmg')) || pick((n) => n.includes('mac') && n.endsWith('.zip'));
  } else if (process.platform === 'linux') {
    match = process.env.APPIMAGE
      ? pick((n) => n.endsWith('.appimage'))
      : pick((n) => n.endsWith('.deb')) || pick((n) => n.endsWith('.appimage'));
  }
  return (match && match.browser_download_url) || null;
}

function fetchLatestGitHubRelease() {
  return new Promise((resolve, reject) => {
    const req = https.get(GITHUB_RELEASES_API, {
      headers: {
        'User-Agent': `ADMxTV-Desktop/${app.getVersion()}`,
        Accept: 'application/vnd.github+json'
      }
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        if (res.statusCode === 404) return resolve(null);
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`GitHub HTTP ${res.statusCode}`));
        }
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.setTimeout(7000, () => {
      req.destroy(new Error('Update check timeout'));
    });
    req.on('error', reject);
  });
}

function showUpdateDesktopNotification(version) {
  try {
    if (Notification.isSupported()) {
      const n = new Notification({
        title: `ADMxTV v${version} Available`,
        body: 'Click Update Now inside ADMxTV to install the new version.'
      });
      n.on('click', () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.focus();
        }
      });
      n.show();
    }
  } catch (_) {}
}

async function checkGitHubReleaseUpdate(manual = false) {
  sendUpdaterStatus({ state: 'checking', manual });
  if (nativeAutoUpdateSupported && autoUpdater) {
    try {
      await autoUpdater.checkForUpdates();
      return;
    } catch (_) {
      // Fall through to lightweight GitHub Releases API check
    }
  }

  try {
    const release = await fetchLatestGitHubRelease();
    if (!release || release.draft || release.prerelease) {
      sendUpdaterStatus({ state: 'up-to-date', version: app.getVersion(), manual });
      return;
    }
    const tag = String(release.tag_name || '').trim();
    const remoteVer = tag.replace(/^v/i, '');
    if (remoteVer && compareSemVer(remoteVer, app.getVersion()) > 0) {
      const downloadUrl = pickInstallerAssetUrl(release.assets || []);
      if (!downloadUrl) {
        latestRemoteInfo = null;
        sendUpdaterStatus({ state: 'up-to-date', version: app.getVersion(), manual });
        return;
      }
      latestRemoteInfo = {
        version: remoteVer,
        tag,
        notes: String(release.body || '').split('\n').slice(0, 4).join(' ').trim(),
        downloadUrl,
        releasePageUrl: release.html_url || GITHUB_RELEASES_PAGE
      };
      sendUpdaterStatus({
        state: 'available',
        version: remoteVer,
        notes: latestRemoteInfo.notes,
        downloadUrl,
        nativeAutoInstall: false,
        manual
      });
      if (!manual) showUpdateDesktopNotification(remoteVer);
    } else {
      latestRemoteInfo = null;
      sendUpdaterStatus({ state: 'up-to-date', version: app.getVersion(), manual });
    }
  } catch (err) {
    sendUpdaterStatus({ state: 'error', message: err.message || 'Update check failed', manual });
  }
}

function setupAutoUpdater() {
  nativeAutoUpdateSupported = canUseNativeAutoUpdater();
  if (!nativeAutoUpdateSupported || !autoUpdater) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ state: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    const ver = info.version || '';
    latestRemoteInfo = {
      version: ver,
      tag: `v${ver}`,
      notes: typeof info.releaseNotes === 'string' ? info.releaseNotes : 'New update ready to install.',
      downloadUrl: GITHUB_RELEASES_PAGE,
      releasePageUrl: GITHUB_RELEASES_PAGE
    };
    sendUpdaterStatus({
      state: 'available',
      version: ver,
      notes: latestRemoteInfo.notes,
      nativeAutoInstall: true
    });
    showUpdateDesktopNotification(ver);
  });

  autoUpdater.on('update-not-available', () => {
    latestRemoteInfo = null;
    sendUpdaterStatus({ state: 'up-to-date', version: app.getVersion() });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
      version: latestRemoteInfo ? latestRemoteInfo.version : ''
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    updateDownloaded = true;
    sendUpdaterStatus({
      state: 'downloaded',
      version: info.version || (latestRemoteInfo ? latestRemoteInfo.version : '')
    });
    setTimeout(() => {
      autoUpdater.quitAndInstall(false, true);
    }, 900);
  });

  autoUpdater.on('error', (err) => {
    sendUpdaterStatus({ state: 'error', message: err ? err.message : 'Auto-update error' });
  });
}

function resolveWebRoot() {
  const bundledWww = path.join(__dirname, 'www');
  if (fs.existsSync(path.join(bundledWww, 'WEB', 'index.html')) || fs.existsSync(path.join(bundledWww, 'index.html'))) {
    return bundledWww;
  }
  return path.join(__dirname, '..', '..', 'public');
}

function startLocalServer(webRoot) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const cleanUrl = (req.url || '/').split('?')[0].split('#')[0];
        let relPath = decodeURIComponent(cleanUrl);
        if (relPath === '/' || relPath === '') {
          relPath = '/index.html';
        } else if (relPath === '/auth') {
          relPath = '/auth.html';
        }
        const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
        let filePath = path.join(webRoot, safePath);
        if (filePath.startsWith(webRoot) && fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          filePath = path.join(filePath, 'index.html');
        }
        if (!filePath.startsWith(webRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          const webEntry = path.join(webRoot, 'WEB', 'index.html');
          filePath = fs.existsSync(webEntry) ? webEntry : path.join(webRoot, 'index.html');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

function createMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        {
          label: 'Check for Updates...',
          click: () => checkGitHubReleaseUpdate(true)
        },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Reload Streams',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow && mainWindow.reload()
        },
        {
          label: 'Check for Updates',
          click: () => checkGitHubReleaseUpdate(true)
        },
        {
          label: 'Developer Admin Console (/AB)',
          accelerator: 'CmdOrCtrl+Shift+A',
          click: () => openAdminWindow()
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'togglefullscreen' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'ADMxTV Releases',
          click: () => shell.openExternal('https://github.com/ADMsHUB/IPTV/releases')
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const webRoot = resolveWebRoot();
  const { server, port } = await startLocalServer(webRoot);
  staticServer = server;

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 380,
    minHeight: 540,
    title: 'ADMxTV',
    backgroundColor: '#050816',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const shouldAllowAuthPopup = (rawUrl) => {
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();
      const isLocal = host === 'localhost' || host === '127.0.0.1';
      const isAuthPopup =
        host === 'accounts.google.com' ||
        host === 'livefyiptv.web.app' ||
        host.endsWith('.firebaseapp.com') ||
        host.endsWith('.web.app') ||
        host === 'apis.google.com' ||
        host === 'axtv.xup.workers.dev' ||
        host === 'axtv.pages.dev';
      return { isLocal, isAuthPopup };
    } catch (_) {
      return { isLocal: false, isAuthPopup: false };
    }
  };

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const { isLocal, isAuthPopup } = shouldAllowAuthPopup(url);
    if (isLocal) {
      return { action: 'allow' };
    }
    if (isAuthPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#050816',
          parent: mainWindow,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-create-window', (childWindow) => {
    childWindow.webContents.setWindowOpenHandler(({ url }) => {
      const { isAuthPopup } = shouldAllowAuthPopup(url);
      if (isAuthPopup) {
        return { action: 'allow' };
      }
      shell.openExternal(url);
      return { action: 'deny' };
    });
  });

  const startAdminMode = process.argv.includes('--admin');
  const startUrl = startAdminMode
    ? 'https://ipstv.xup.workers.dev/'
    : `http://localhost:${port}/WEB/index.html`;
  await mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  setTimeout(() => {
    checkGitHubReleaseUpdate(false);
  }, 4000);
}

function openAdminWindow() {
  const adminWin = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 420,
    minHeight: 560,
    title: 'ADMxTV Admin Control Center (ipstv)',
    backgroundColor: '#050816',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  adminWin.loadURL('https://ipstv.xup.workers.dev/');
}

ipcMain.handle('updater:getVersion', () => app.getVersion());
ipcMain.handle('updater:check', async (_event, manual = true) => {
  await checkGitHubReleaseUpdate(Boolean(manual));
  return latestRemoteInfo;
});
ipcMain.handle('updater:install', async () => {
  if (updateDownloaded && autoUpdater) {
    autoUpdater.quitAndInstall(false, true);
    return { mode: 'quitAndInstall' };
  }
  if (nativeAutoUpdateSupported && autoUpdater) {
    try {
      sendUpdaterStatus({
        state: 'downloading',
        percent: 0,
        version: latestRemoteInfo ? latestRemoteInfo.version : ''
      });
      await autoUpdater.downloadUpdate();
      return { mode: 'downloading' };
    } catch (err) {
      const targetUrl = (latestRemoteInfo && latestRemoteInfo.downloadUrl) || GITHUB_RELEASES_PAGE;
      await shell.openExternal(targetUrl);
      return { mode: 'external', url: targetUrl };
    }
  }
  const targetUrl = (latestRemoteInfo && latestRemoteInfo.downloadUrl) || GITHUB_RELEASES_PAGE;
  await shell.openExternal(targetUrl);
  return { mode: 'external', url: targetUrl };
});

if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient('admxtv', process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient('admxtv');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const deepUrl = (argv || []).find((a) => typeof a === 'string' && a.startsWith('admxtv://'));
    if (deepUrl) handleAuthDeepLink(deepUrl);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

app.on('open-url', (event, url) => {
  event.preventDefault();
  handleAuthDeepLink(url);
});

app.whenReady().then(() => {
  setupAutoUpdater();
  createMenu();
  createWindow();

  const initialDeepUrl = process.argv.find((a) => typeof a === 'string' && a.startsWith('admxtv://'));
  if (initialDeepUrl) {
    setTimeout(() => handleAuthDeepLink(initialDeepUrl), 1200);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
