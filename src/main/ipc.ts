import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { ActionResult, AppInfo } from '../shared/types'
import type { ContentDb } from './db/content'
import { cleanSettings, type UserDb } from './db/user'
import { validatePack } from './db/validate'
import { log } from './log'
import { checkUpdates } from './check'
import { isOfficial } from '../shared/updates'
import { RELEASE_PAGE } from '../shared/release'
import type { Updater } from './update'
import { KEY_SITE, type Importer } from './matches'
import { SAMPLE_SIZES, toRow } from '../shared/flight'

export interface Context { content: ContentDb; user: UserDb; dataDir: string; packDir: string; updater: Updater; importer: Importer }

const str = (x: unknown, max = 200) => { if (typeof x !== 'string' || !x || x.length > max) throw new Error('Parâmetro inválido'); return x }

export function registerIpc(c: Context) {
  const on = (name: string, fn: (...a: any[]) => unknown) => ipcMain.handle(`atlas:${name}`, async (_e, ...a) => {
    try { return await fn(...a) } catch (e) { log('erro', `IPC ${name}`, e); throw e }
  })
  const action = (name: string, fn: (...a: any[]) => Promise<string | null> | string | null) => on(name, async (...a): Promise<ActionResult> => {
    try { const m = await fn(...a); return { ok: m !== null, message: m ?? '' } }
    catch (e) { log('erro', name, e); return { ok: false, message: e instanceof Error ? e.message : 'Falha inesperada' } }
  })
  const win = () => BrowserWindow.getAllWindows()[0]
  const pick = async (title: string) => {
    const r = await dialog.showOpenDialog(win(), { title, filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] })
    return r.canceled ? null : r.filePaths[0]
  }

  on('info', (): AppInfo => ({ version: app.getVersion(), dataDir: c.dataDir, contentEntries: c.content.count(),
    latestUpdate: c.content.updates()[0]?.data.version ?? '', recovered: c.user.recovered, packErrors: c.content.errors }))
  on('entries', t => c.content.entries(t))
  on('entry', id => c.content.entry(str(id)))
  on('sources', () => c.content.sources())
  on('document', k => c.content.document(str(k)))
  on('search', q => typeof q === 'string' ? c.content.search(q.slice(0, 300)) : [])

  on('user', () => c.user.state())
  on('saveSettings', p => { const s = cleanSettings(p); c.user.saveSettings(s); if (s.scale) win()?.webContents.setZoomFactor(s.scale / 100); return c.user.state() })
  on('setFavorite', (id, v) => { c.user.setFavorite(str(id), !!v); return c.user.state() })
  on('setProgress', (id, v) => { c.user.setProgress(str(id), !!v); return c.user.state() })
  on('setNote', (id, t) => { if (typeof t !== 'string' || t.length > 20000) throw new Error('Anotação longa demais'); c.user.setNote(str(id), t); return c.user.state() })
  on('visit', id => { c.user.visit(str(id)); return c.user.state() })

  on('saveMark', m => { c.user.saveMark(m); return c.user.state() })
  on('deleteMark', id => { c.user.deleteMark(str(id)); return c.user.state() })
  on('saveRoute', r => { c.user.saveRoute(r); return c.user.state() })
  on('deleteRoute', id => { c.user.deleteRoute(str(id)); return c.user.state() })

  on('saveResult', r => { c.user.saveResult(r); return c.user.state() })
  on('deleteResult', id => { c.user.deleteResult(str(id)); return c.user.state() })
  on('savePlan', p => { c.user.savePlan(p); return c.user.state() })
  on('deletePlan', id => { c.user.deletePlan(str(id)); return c.user.state() })
  on('saveMatch', m => { c.user.saveMatch(m); return c.user.state() })
  on('deleteMatch', id => { c.user.deleteMatch(str(id)); return c.user.state() })
  on('saveBuild', (kind, b) => { c.user.saveBuild(str(kind) as any, b); return c.user.state() })
  on('deleteBuild', id => { c.user.deleteBuild(str(id)); return c.user.state() })

  on('saveQuestion', q => { c.user.saveQuestion(str(q, 300)); return c.user.state() })
  on('clearQuestions', () => { c.user.clearQuestions(); return c.user.state() })
  on('checkUpdates', async () => {
    const result = await checkUpdates(c.content.updates(), () => (['weapon', 'attachment', 'throwable', 'vehicle', 'map'] as const).flatMap(t => c.content.entries(t)))
    // Sem resposta de nenhuma fonte, vale a última verificação que deu certo.
    if (Object.values(result.origins).includes('ok')) c.user.saveCheck(result)
    return { result, user: c.user.state() }
  })
  on('openNote', url => { if (isOfficial(url)) return shell.openExternal(url) })

  const up = c.updater
  on('updateState', () => up.state())
  on('updateSeen', () => up.seen())
  on('updateCheck', () => up.check())
  on('updateDownload', () => up.download())
  on('updateCancel', () => up.cancel())
  on('updateInstall', () => up.install())
  on('openRelease', () => shell.openExternal(RELEASE_PAGE))

  const im = c.importer
  const flights = () => { const size = new Map(c.content.entries('map').map(m => [m.data.slug as string, m.data.extentCm as number])); return c.user.flown().filter(f => size.has(f.map)).map(f => toRow(f, size.get(f.map)!)) }
  on('importState', () => im.state())
  on('importKey', k => im.setKey(typeof k === 'string' ? k.slice(0, 4000) : ''))
  on('importForget', () => im.clearKey())
  on('importStart', q => { const s = c.user.state().settings; return im.start({ own: q?.own === true, map: typeof q?.map === 'string' ? q.map.slice(0, 30) : '', size: SAMPLE_SIZES.includes(q?.size) ? q.size : SAMPLE_SIZES[0], player: s.player, shard: s.shard }) })
  on('importCancel', () => im.cancel())
  on('openKeySite', () => shell.openExternal(KEY_SITE))
  on('flights', flights)
  on('clearFlights', () => { c.user.clearFlown(); return flights() })

  on('backups', () => c.user.backups())
  action('backupNow', () => { c.user.backup(); return 'Backup criado.' })
  action('restore', n => { c.user.restore(str(n)); return 'Backup restaurado.' })
  action('exportData', async () => {
    const r = await dialog.showSaveDialog(win(), { title: 'Exportar dados', defaultPath: 'pubg-atlas-dados.json', filters: [{ name: 'JSON', extensions: ['json'] }] })
    if (r.canceled || !r.filePath) return null
    writeFileSync(r.filePath, JSON.stringify(c.user.export(), null, 2))
    return 'Dados exportados.'
  })
  action('importData', async () => {
    const f = await pick('Importar dados'); if (!f) return null
    c.user.import(JSON.parse(readFileSync(f, 'utf8')))
    return 'Dados importados.'
  })
  action('installPack', async () => {
    const f = await pick('Instalar pacote de conteúdo'); if (!f) return null
    let pack: any
    try { pack = JSON.parse(readFileSync(f, 'utf8')) } catch { throw new Error('O arquivo não é um JSON válido.') }
    const problems = validatePack(pack, c.content.sourceIds())
    if (problems.length) throw new Error(`Pacote recusado. ${problems.slice(0, 3).join('; ')}`)
    mkdirSync(c.packDir, { recursive: true })
    copyFileSync(f, join(c.packDir, basename(f)))
    c.content.reload()
    return `Pacote "${pack.id}" instalado.`
  })
  on('openDataDir', () => shell.openPath(c.dataDir))
  // Só abre endereços cadastrados como fonte.
  on('openSource', url => { if (c.content.sourceUrls().has(url)) return shell.openExternal(url) })
}
