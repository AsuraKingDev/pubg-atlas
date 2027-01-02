import { app, BrowserWindow, dialog, screen, session, type Rectangle } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ContentDb } from './db/content'
import { UserDb } from './db/user'
import { registerIpc } from './ipc'
import { initLog, log } from './log'
import { Updater } from './update'
import { Importer } from './matches'
import type { Entry, MapData } from '../shared/types'
import { registerScheme, serveTiles } from './tiles'

registerScheme()

if (process.env.ATLAS_USER_DATA) app.setPath('userData', process.env.ATLAS_USER_DATA)

process.on('uncaughtException', e => log('erro', 'Exceção não tratada', e))
process.on('unhandledRejection', e => log('erro', 'Promessa rejeitada', e))

/** Posição da janela na última vez, se ainda couber em algum monitor ligado. */
function lastPlace(file: string): { bounds?: Rectangle; max: boolean } {
  try {
    const { bounds: b, max } = JSON.parse(readFileSync(file, 'utf8'))
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite)) return { max: false }
    const seen = screen.getAllDisplays().some(({ workArea: a }) => Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x) > 200 && b.y >= a.y - 20 && b.y < a.y + a.height - 100)
    return { bounds: seen ? b : undefined, max: max === true }
  } catch { return { max: false } }
}
function createWindow(dataDir: string, scale: number) {
  const file = join(dataDir, 'janela.json'), last = lastPlace(file)
  const win = new BrowserWindow({
    width: 1360, height: 860, ...last.bounds, minWidth: 960, minHeight: 640, show: false,
    backgroundColor: '#0f222c', title: 'PUBG Atlas', autoHideMenuBar: true,
    webPreferences: { preload: join(import.meta.dirname, '../preload/index.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  win.removeMenu()
  win.once('ready-to-show', () => { if (last.max) win.maximize(); win.show() })
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(scale / 100))
  win.on('close', () => { try { writeFileSync(file, JSON.stringify({ bounds: win.getNormalBounds(), max: win.isMaximized() })) } catch (e) { log('erro', 'Posição da janela não foi guardada', e) } })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.webContents.on('render-process-gone', (_e, d) => log('erro', `Interface encerrada: ${d.reason}`))
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus() } })
  app.whenReady().then(() => {
    const dataDir = app.getPath('userData')
    initLog(join(dataDir, 'logs'))
    try {
      const packDir = join(dataDir, 'pacotes')
      const bundled = app.isPackaged ? join(process.resourcesPath, 'content') : join(app.getAppPath(), 'content')
      serveTiles(app.isPackaged ? join(process.resourcesPath, 'maps') : join(app.getAppPath(), 'maps'))
      const t = performance.now()
      const content = new ContentDb(join(dataDir, 'content.db'), [bundled, packDir])
      const user = new UserDb(join(dataDir, 'user.db'), join(dataDir, 'backups'))
      try { user.dailyBackup() } catch (e) { log('erro', 'Backup diário falhou', e) }
      log('info', `Bancos prontos em ${Math.round(performance.now() - t)} ms, ${content.count()} entradas`)
      content.errors.forEach(e => log('erro', `Pacote: ${e}`))
      const updater = new Updater(join(dataDir, 'atualizacao'), () => user.backup('antes-de-instalar'))
      const importer = new Importer(dataDir, user, () => content.entries('map') as Entry<MapData>[])
      registerIpc({ content, user, dataDir, packDir, updater, importer })
      session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(p === 'fullscreen'))
      app.on('will-quit', () => { importer.cancel(); user.close(); content.close() })
      createWindow(dataDir, user.state().settings.scale)
    } catch (e) {
      log('erro', 'Falha ao iniciar', e)
      dialog.showErrorBox('O PUBG Atlas não abriu', `${e instanceof Error ? e.message : e}\n\nDetalhes em ${join(dataDir, 'logs', 'atlas.log')}`)
      app.quit()
    }
  })
  app.on('window-all-closed', () => app.quit())
}
