import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DEFAULT_SETTINGS, SCALES, type BackupInfo, type MapMark, type MapRoute, type Settings, type UserState } from '../../shared/types'
import { cleanChoice } from '../../shared/kit'
import { cleanMark, cleanRoute } from '../../shared/plan'
import { cleanPlan, cleanResult, type TrainPlan, type TrainResult } from '../../shared/training'
import { cleanMatch, type MatchLog } from '../../shared/diary'
import { CLEAN, type Build, type BuildKind } from '../../shared/builds'
import type { CheckResult } from '../../shared/updates'
import { cleanFlown, PLAYER, type Flown } from '../../shared/flight'
import { log } from '../log'

/** Nunca edite uma migração publicada: acrescente outra no fim. */
export const MIGRATIONS = [
  `CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
   CREATE TABLE favorites(entry_id TEXT PRIMARY KEY, at TEXT NOT NULL);
   CREATE TABLE notes(entry_id TEXT PRIMARY KEY, text TEXT NOT NULL, at TEXT NOT NULL);
   CREATE TABLE progress(entry_id TEXT PRIMARY KEY, at TEXT NOT NULL);
   CREATE TABLE history(entry_id TEXT PRIMARY KEY, at TEXT NOT NULL);
   CREATE INDEX history_at ON history(at);`,
  `CREATE TABLE marks(id TEXT PRIMARY KEY, map TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL);
   CREATE TABLE routes(id TEXT PRIMARY KEY, map TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL);`,
  `CREATE TABLE results(id TEXT PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL);
   CREATE TABLE plans(id TEXT PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL);`,
  `CREATE TABLE matches(id TEXT PRIMARY KEY, json TEXT NOT NULL, at TEXT NOT NULL);`,
  `CREATE TABLE builds(id TEXT PRIMARY KEY, kind TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL);`,
  `CREATE TABLE questions(q TEXT PRIMARY KEY, at TEXT NOT NULL);
   CREATE TABLE checks(at TEXT PRIMARY KEY, json TEXT NOT NULL);`,
  `CREATE TABLE flown(id TEXT PRIMARY KEY, map TEXT NOT NULL, origin TEXT NOT NULL, json TEXT NOT NULL, at TEXT NOT NULL);`,
]
const KEEP = 10, KEEP_QUESTIONS = 20
const NAME = /^user-[\w-]+\.db$/

export function checkFile(file: string) {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    if ((db.prepare('PRAGMA quick_check').get() as any).quick_check !== 'ok') throw new Error('Banco danificado')
    db.prepare('SELECT count(*) FROM favorites').get()
    if ((db.prepare('PRAGMA user_version').get() as any).user_version > MIGRATIONS.length) throw new Error('Criado por uma versão mais nova do Atlas')
  } finally { db.close() }
}

export class UserDb {
  db!: DatabaseSync
  /** Preenchido quando o banco estava danificado e foi recuperado na abertura. */
  recovered: string | null = null
  constructor(private file: string, private backupDir: string) {
    mkdirSync(dirname(file), { recursive: true }); mkdirSync(backupDir, { recursive: true })
    try { this.open() } catch (e) { log('erro', 'Banco do usuário não abriu; tentando recuperar', e); this.recover() }
  }
  private open() {
    this.db = new DatabaseSync(this.file)
    try {
      if ((this.db.prepare('PRAGMA quick_check').get() as any).quick_check !== 'ok') throw new Error('quick_check falhou')
      this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;')
      this.migrate()
    } catch (e) { this.db.close(); throw e }
  }
  private migrate() {
    const from = (this.db.prepare('PRAGMA user_version').get() as any).user_version as number
    if (from > MIGRATIONS.length) throw new Error('Banco criado por uma versão mais nova do Atlas')
    if (from > 0 && from < MIGRATIONS.length) this.backup('antes-da-migracao')
    for (let v = from; v < MIGRATIONS.length; v++) {
      this.db.exec('BEGIN')
      try { this.db.exec(MIGRATIONS[v]); this.db.exec(`PRAGMA user_version=${v + 1}`); this.db.exec('COMMIT') }
      catch (e) { this.db.exec('ROLLBACK'); throw e }
    }
  }
  private dropSidecars() { for (const s of ['-wal', '-shm']) rmSync(this.file + s, { force: true }) }
  private recover() {
    const aside = `${this.file}.danificado-${Date.now()}`
    if (existsSync(this.file)) renameSync(this.file, aside)
    this.dropSidecars()
    for (const b of this.backups()) {
      try {
        const p = join(this.backupDir, b.name)
        checkFile(p); copyFileSync(p, this.file); this.open()
        this.recovered = `Seus dados estavam danificados e foram recuperados do backup ${b.name}.`
        return
      } catch (e) { log('erro', `Backup ${b.name} não serviu`, e); rmSync(this.file, { force: true }); this.dropSidecars() }
    }
    this.open()
    this.recovered = `Seus dados estavam danificados e não havia backup. O arquivo antigo foi guardado como ${basename(aside)}.`
  }

  state(): UserState {
    const all = (sql: string) => this.db.prepare(sql).all() as any[]
    const saved = Object.fromEntries(all('SELECT key, value FROM settings').map(r => [r.key, JSON.parse(r.value)]))
    const builds = <T>(kind: BuildKind) => (this.db.prepare('SELECT json FROM builds WHERE kind=? ORDER BY at, id').all(kind) as any[]).map(r => JSON.parse(r.json) as T)
    return {
      settings: { ...DEFAULT_SETTINGS, ...saved },
      favorites: all('SELECT entry_id entryId, at FROM favorites ORDER BY at DESC'),
      notes: all('SELECT entry_id entryId, text, at FROM notes ORDER BY at DESC'),
      progress: all('SELECT entry_id entryId, at FROM progress ORDER BY at DESC'),
      history: all('SELECT entry_id entryId, at FROM history ORDER BY at DESC LIMIT 30'),
      marks: all('SELECT json FROM marks ORDER BY at, id').map(r => JSON.parse(r.json)),
      routes: all('SELECT json FROM routes ORDER BY at, id').map(r => JSON.parse(r.json)),
      results: all('SELECT json FROM results ORDER BY at, id').map(r => JSON.parse(r.json)),
      plans: all('SELECT json FROM plans ORDER BY at, id').map(r => JSON.parse(r.json)),
      matches: all('SELECT json FROM matches ORDER BY at, id').map(r => JSON.parse(r.json)),
      loadouts: builds('loadout'), squads: builds('squad'), samples: builds('sample'), collections: builds('collection'),
      check: all('SELECT json FROM checks ORDER BY at DESC LIMIT 1').map(r => JSON.parse(r.json))[0] ?? null,
      questions: all('SELECT q, at FROM questions ORDER BY at DESC, rowid DESC'),
    }
  }
  private now = () => new Date().toISOString()
  saveSettings(p: Partial<Settings>) {
    const st = this.db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)')
    for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) if (p[k] !== undefined) st.run(k, JSON.stringify(p[k]))
  }
  private toggle(table: 'favorites' | 'progress', id: string, on: boolean) {
    if (on) this.db.prepare(`INSERT OR IGNORE INTO ${table} VALUES(?,?)`).run(id, this.now())
    else this.db.prepare(`DELETE FROM ${table} WHERE entry_id=?`).run(id)
  }
  setFavorite(id: string, on: boolean) { this.toggle('favorites', id, on) }
  setProgress(id: string, on: boolean) { this.toggle('progress', id, on) }
  setNote(id: string, text: string) {
    if (text.trim()) this.db.prepare('INSERT OR REPLACE INTO notes VALUES(?,?,?)').run(id, text, this.now())
    else this.db.prepare('DELETE FROM notes WHERE entry_id=?').run(id)
  }
  private put(table: 'marks' | 'routes', v: MapMark | MapRoute | null) {
    if (!v) throw new Error('Marcação inválida')
    this.db.prepare(`INSERT OR REPLACE INTO ${table} VALUES(?,?,?,?)`).run(v.id, v.map, JSON.stringify(v), v.at)
  }
  saveMark(m: unknown) { this.put('marks', cleanMark(m)) }
  saveRoute(r: unknown) { this.put('routes', cleanRoute(r)) }
  deleteMark(id: string) { this.db.prepare('DELETE FROM marks WHERE id=?').run(id) }
  deleteRoute(id: string) { this.db.prepare('DELETE FROM routes WHERE id=?').run(id) }
  private keep(table: 'results' | 'plans' | 'matches', v: TrainResult | TrainPlan | MatchLog | null) {
    if (!v) throw new Error('Registro inválido')
    this.db.prepare(`INSERT OR REPLACE INTO ${table} VALUES(?,?,?)`).run(v.id, JSON.stringify(v), v.at)
  }
  saveResult(r: unknown) { this.keep('results', cleanResult(r)) }
  savePlan(p: unknown) { this.keep('plans', cleanPlan(p)) }
  deleteResult(id: string) { this.db.prepare('DELETE FROM results WHERE id=?').run(id) }
  deletePlan(id: string) { this.db.prepare('DELETE FROM plans WHERE id=?').run(id) }
  saveMatch(m: unknown) { this.keep('matches', cleanMatch(m)) }
  deleteMatch(id: string) { this.db.prepare('DELETE FROM matches WHERE id=?').run(id) }
  saveBuild(kind: BuildKind, x: unknown) {
    const v: Build | null = Object.hasOwn(CLEAN, kind) ? CLEAN[kind](x) : null
    if (!v) throw new Error('Registro inválido')
    this.db.prepare('INSERT OR REPLACE INTO builds VALUES(?,?,?,?)').run(v.id, kind, JSON.stringify(v), v.at)
  }
  deleteBuild(id: string) { this.db.prepare('DELETE FROM builds WHERE id=?').run(id) }
  saveQuestion(q: string) {
    this.db.prepare('INSERT OR REPLACE INTO questions VALUES(?,?)').run(q, this.now())
    this.db.prepare(`DELETE FROM questions WHERE q NOT IN (SELECT q FROM questions ORDER BY at DESC, rowid DESC LIMIT ${KEEP_QUESTIONS})`).run()
  }
  clearQuestions() { this.db.exec('DELETE FROM questions') }
  /** Partidas importadas ficam fora de `state`: são muitas e a tela as pede quando precisa. */
  flown(): Flown[] { return (this.db.prepare('SELECT json FROM flown ORDER BY at DESC, id').all() as any[]).map(r => JSON.parse(r.json)) }
  flownIds() { return new Map((this.db.prepare('SELECT id, origin FROM flown').all() as any[]).map(r => [r.id as string, r.origin as Flown['origin']])) }
  saveFlown(x: unknown) {
    const f = cleanFlown(x); if (!f) throw new Error('Partida inválida')
    this.db.prepare('INSERT OR REPLACE INTO flown VALUES(?,?,?,?,?)').run(f.id, f.map, f.origin, JSON.stringify(f), f.at)
  }
  clearFlown() { this.backup('antes-de-apagar-partidas'); this.db.exec('DELETE FROM flown') }
  saveCheck(c: CheckResult) { this.db.exec('DELETE FROM checks'); this.db.prepare('INSERT INTO checks VALUES(?,?)').run(c.at, JSON.stringify(c)) }
  visit(id: string) { this.db.prepare('INSERT OR REPLACE INTO history VALUES(?,?)').run(id, this.now()) }

  backups(): BackupInfo[] {
    return readdirSync(this.backupDir).filter(f => NAME.test(f)).map(name => {
      const s = statSync(join(this.backupDir, name))
      return { name, size: s.size, at: s.mtime.toISOString() }
    }).sort((a, b) => b.at.localeCompare(a.at) || b.name.localeCompare(a.name))
  }
  backup(reason = 'manual') {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const name = `user-${stamp}-${reason}.db`
    this.db.prepare('VACUUM INTO ?').run(join(this.backupDir, name))
    for (const old of this.backups().slice(KEEP)) rmSync(join(this.backupDir, old.name))
    return name
  }
  dailyBackup() {
    const last = this.backups()[0]
    if (!last || Date.now() - Date.parse(last.at) > 864e5) this.backup('diario')
  }
  restore(name: string) {
    if (!NAME.test(name)) throw new Error('Nome de backup inválido')
    const p = join(this.backupDir, name)
    checkFile(p)
    // Copia antes: o backup de segurança abaixo pode acionar a limpeza dos mais antigos.
    const staged = this.file + '.restaurar'
    copyFileSync(p, staged)
    this.backup('antes-de-restaurar')
    this.db.close(); this.dropSidecars()
    rmSync(this.file, { force: true }); renameSync(staged, this.file)
    this.open()
  }
  /** Importação soma aos dados atuais; em conflito, vale o arquivo importado. */
  import(data: any) {
    const u = data?.user
    if (data?.format !== 'pubg-atlas' || !u) throw new Error('Este arquivo não é uma exportação do PUBG Atlas.')
    const rows = (x: any) => Array.isArray(x) ? x.filter(r => typeof r?.entryId === 'string' && typeof r.at === 'string') : []
    this.backup('antes-de-importar')
    this.db.exec('BEGIN')
    try {
      for (const t of ['favorites', 'progress', 'history'] as const) {
        const st = this.db.prepare(`INSERT OR REPLACE INTO ${t} VALUES(?,?)`)
        for (const r of rows(u[t])) st.run(r.entryId, r.at)
      }
      const nt = this.db.prepare('INSERT OR REPLACE INTO notes VALUES(?,?,?)')
      for (const r of rows(u.notes)) if (typeof r.text === 'string') nt.run(r.entryId, r.text, r.at)
      // Uma marca estragada no arquivo é ignorada, sem perder o resto.
      for (const m of Array.isArray(u.marks) ? u.marks : []) { const v = cleanMark(m); if (v) this.put('marks', v) }
      for (const r of Array.isArray(u.routes) ? u.routes : []) { const v = cleanRoute(r); if (v) this.put('routes', v) }
      for (const r of Array.isArray(u.results) ? u.results : []) { const v = cleanResult(r); if (v) this.keep('results', v) }
      for (const p of Array.isArray(u.plans) ? u.plans : []) { const v = cleanPlan(p); if (v) this.keep('plans', v) }
      for (const m of Array.isArray(u.matches) ? u.matches : []) { const v = cleanMatch(m); if (v) this.keep('matches', v) }
      for (const [kind, rows] of [['loadout', u.loadouts], ['squad', u.squads], ['sample', u.samples], ['collection', u.collections]] as const) for (const x of Array.isArray(rows) ? rows : []) if (CLEAN[kind](x)) this.saveBuild(kind, x)
      for (const r of Array.isArray(u.questions) ? u.questions : []) if (typeof r?.q === 'string' && r.q.length <= 300 && typeof r.at === 'string') this.db.prepare('INSERT OR REPLACE INTO questions VALUES(?,?)').run(r.q, r.at)
      const mine = this.flownIds()
      for (const x of Array.isArray(data.flown) ? data.flown : []) { const f = cleanFlown(x); if (f && !(f.origin === 'amostra' && mine.get(f.id) === 'minha')) this.saveFlown(f) }
      this.saveSettings(cleanSettings(u.settings))
      this.db.exec('COMMIT')
    } catch (e) { this.db.exec('ROLLBACK'); throw e }
  }
  export() { return { format: 'pubg-atlas', version: 1, exportedAt: this.now(), user: this.state(), flown: this.flown() } }
  close() { this.db.close() }
}

export function cleanSettings(s: any): Partial<Settings> {
  const o: Partial<Settings> = {}
  if (['SA', 'NA', 'EU', 'RU', 'AS', 'SEA', 'KAKAO'].includes(s?.region)) o.region = s.region
  if (['completa', 'curta', 'desligada'].includes(s?.intro)) o.intro = s.intro
  if (['iniciante', 'intermediario', 'avancado', 'competitivo'].includes(s?.level)) o.level = s.level
  const kit = cleanChoice(s?.kit)
  if (kit) o.kit = kit
  if (typeof s?.autoCheck === 'boolean') o.autoCheck = s.autoCheck
  if (SCALES.includes(s?.scale)) o.scale = s.scale
  if (typeof s?.autoApp === 'boolean') o.autoApp = s.autoApp
  if (typeof s?.player === 'string' && (s.player === '' || PLAYER.test(s.player))) o.player = s.player
  if (['steam', 'kakao'].includes(s?.shard)) o.shard = s.shard
  if (typeof s?.motion === 'boolean') o.motion = s.motion
  return o
}
