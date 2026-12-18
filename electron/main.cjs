const { app, BrowserWindow, dialog, Menu, powerSaveBlocker, session } = require('electron')
const path = require('node:path')
const { startLocalServer } = require('./local-server.cjs')

const preview = process.argv.includes('--preview')
let kioskWindow
let localSite
let displayBlocker

app.setName('Alchemy Kiosk')
app.setAppUserModelId('local.alchemy.kiosk')

async function launch() {
  localSite = await startLocalServer(path.join(app.getAppPath(), 'dist'))
  const { origin } = localSite
  Menu.setApplicationMenu(null)

  const kioskSession = session.defaultSession
  kioskSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  kioskSession.setPermissionCheckHandler(() => false)
  kioskSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    ({ url }, callback) => callback({ cancel: new URL(url).origin !== origin }),
  )

  kioskWindow = new BrowserWindow({
    title: 'Alchemy Kiosk',
    width: 1440,
    height: 900,
    kiosk: !preview,
    show: false,
    backgroundColor: '#f6f5f0',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: preview },
  })
  const contents = kioskWindow.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => {
    if (new URL(event.url).origin !== origin) event.preventDefault()
  })
  contents.on('before-input-event', (event, input) => {
    const modifier = process.platform === 'darwin' ? input.meta : input.control
    if (!modifier || !input.alt || input.type !== 'keyDown') return

    if (input.code === 'KeyQ') {
      event.preventDefault()
      app.quit()
    } else if (input.code === 'KeyR') {
      event.preventDefault()
      kioskWindow.loadURL(origin)
    }
  })
  kioskWindow.once('ready-to-show', () => kioskWindow.show())
  if (!preview) displayBlocker = powerSaveBlocker.start('prevent-display-sleep')
  await kioskWindow.loadURL(origin)
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!kioskWindow || kioskWindow.isDestroyed()) return
    if (kioskWindow.isMinimized()) kioskWindow.restore()
    kioskWindow.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    if (displayBlocker !== undefined) powerSaveBlocker.stop(displayBlocker)
    localSite?.server.close()
  })
  app.whenReady().then(launch).catch((error) => {
    dialog.showErrorBox('Alchemy Kiosk could not start', error.message)
    app.exit(1)
  })
} else {
  app.quit()
}
