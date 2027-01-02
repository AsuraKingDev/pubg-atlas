import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Entry, EntryDetail, EntryType, Pack, SearchHit, Source, UpdateData } from '../../shared/types'
import { AREAS } from '../../shared/areas'
import { ftsGroup, normalize, queryGroups } from '../../shared/query'
import { validatePack } from './validate'

const SCHEMA_VERSION = 2
const SCHEMA = `
CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE sources(id TEXT PRIMARY KEY, json TEXT NOT NULL);
CREATE TABLE entries(id TEXT PRIMARY KEY, type TEXT NOT NULL, area TEXT NOT NULL, title TEXT NOT NULL, json TEXT NOT NULL);
CREATE INDEX entries_type ON entries(type);
CREATE TABLE documents(key TEXT PRIMARY KEY, json TEXT NOT NULL);
CREATE VIRTUAL TABLE fts USING fts5(id UNINDEXED, kind UNINDEXED, area UNINDEXED, title, subtitle, keywords, summary, body, tokenize='unicode61 remove_diacritics 2');
`
const OLD_SHEET_MONTHS = 24

const bodyText = (body: Entry['body']) => body.map(b =>
  b.t === 'p' ? b.text : b.t === 'note' ? `${b.title} ${b.text}` : b.t === 'quiz' ? b.q : b.t === 'table' ? `${b.title} ${b.rows.map(r => r.join(' ')).join(' ')}` : `${b.title} ${b.items.join(' ')}`).join(' ')

export class ContentDb {
  db!: DatabaseSync
  errors: string[] = []
  /** `dirs` em ordem de prioridade crescente: pacotes instalados substituem os originais. */
  constructor(private file: string, private dirs: string[]) { this.open() }

  private files() {
    const byName = new Map<string, string>()
    for (const d of this.dirs) if (existsSync(d)) for (const f of readdirSync(d).filter(f => f.endsWith('.json')).sort()) byName.set(f, join(d, f))
    return [...byName].sort(([a], [b]) => a.localeCompare(b)).map(([, p]) => p)
  }
  private open() {
    const files = this.files()
    const hash = createHash('sha256').update(`v${SCHEMA_VERSION}${JSON.stringify(AREAS)}`)
    const texts = files.map(f => { const t = readFileSync(f, 'utf8'); hash.update(basename(f)).update(t); return [f, t] as const })
    const digest = hash.digest('hex')
    if (existsSync(this.file)) {
      try {
        this.db = new DatabaseSync(this.file)
        const row = this.db.prepare("SELECT value FROM meta WHERE key='digest'").get() as any
        if (row?.value === digest) {
          this.errors = JSON.parse((this.db.prepare("SELECT value FROM meta WHERE key='errors'").get() as any).value)
          return
        }
        this.db.close()
      } catch { try { this.db?.close() } catch { /* já fechado */ } }
    }
    this.build(texts, digest)
  }
  private build(texts: (readonly [string, string])[], digest: string) {
    mkdirSync(dirname(this.file), { recursive: true })
    const tmp = this.file + '.tmp'
    rmSync(tmp, { force: true })
    const db = new DatabaseSync(tmp)
    this.errors = []
    db.exec(SCHEMA)
    db.exec('BEGIN')
    const known = new Set<string>()
    const src = db.prepare('INSERT OR REPLACE INTO sources VALUES(?,?)')
    const ent = db.prepare('INSERT OR REPLACE INTO entries VALUES(?,?,?,?,?)')
    const doc = db.prepare('INSERT OR REPLACE INTO documents VALUES(?,?)')
    const fts = db.prepare('INSERT INTO fts VALUES(?,?,?,?,?,?,?,?)')
    for (const [path, text] of texts) {
      let pack: Pack
      try { pack = JSON.parse(text) } catch { this.errors.push(`${basename(path)}: JSON inválido`); continue }
      const problems = validatePack(pack, known)
      if (problems.length) { this.errors.push(...problems.map(p => `${basename(path)}: ${p}`)); continue }
      for (const s of pack.sources ?? []) { known.add(s.id); src.run(s.id, JSON.stringify(s)) }
      for (const e of pack.entries ?? []) ent.run(e.id, e.type, e.area, e.title, JSON.stringify(e))
      for (const [k, v] of Object.entries(pack.documents ?? {})) doc.run(k, JSON.stringify(v))
    }
    for (const r of db.prepare('SELECT json FROM entries').all() as any[]) {
      const e: Entry = JSON.parse(r.json)
      fts.run(e.id, e.type, e.area, e.title, e.subtitle ?? '', e.keywords.join(' '), e.summary ?? '', bodyText(e.body))
    }
    for (const a of AREAS) a.pending.forEach((t, i) =>
      fts.run(`${a.id}#${i}`, 'topic', a.id, t.title, a.name, t.keywords ?? '', t.needs ? `Aguardando fonte: ${t.needs}.` : 'Em desenvolvimento.', ''))
    const meta = db.prepare('INSERT INTO meta VALUES(?,?)')
    meta.run('digest', digest)
    meta.run('errors', JSON.stringify(this.errors))
    db.exec('COMMIT')
    db.close()
    rmSync(this.file, { force: true })
    renameSync(tmp, this.file)
    this.db = new DatabaseSync(this.file)
  }
  reload() { this.db.close(); this.open() }
  close() { this.db.close() }

  updates(): Entry<UpdateData>[] {
    return (this.db.prepare("SELECT json FROM entries WHERE type='update'").all() as any[]).map(r => ({ ...JSON.parse(r.json), review: [] }))
      .sort((a, b) => b.data.releasedAt.localeCompare(a.data.releasedAt))
  }
  private withReview(rows: any[]): Entry[] {
    const updates = this.updates()
    const latest = updates[0]?.data.releasedAt
    return rows.map(r => {
      const e: Entry = { ...JSON.parse(r.json), review: [] }
      const own = e.evidence.sourceUpdatedAt, done = e.evidence.reviewed?.at
      if (!own || e.type === 'update') return e
      // Uma conferência registrada vale como data da ficha, até a próxima atualização que a afete.
      const sheet = done && done > own ? done : own
      for (const u of updates) if (u.data.affects.includes(e.id) && u.data.releasedAt > sheet)
        e.review.push(`A atualização ${u.data.version} é posterior à ficha. ${u.data.affectsWhy[e.id] ?? ''}`.trim())
      if (latest) {
        const limit = new Date(latest); limit.setUTCMonth(limit.getUTCMonth() - OLD_SHEET_MONTHS)
        if (new Date(sheet) < limit) e.review.push(`A ficha na fonte tem mais de ${OLD_SHEET_MONTHS} meses e pode não refletir o jogo atual.`)
      }
      return e
    })
  }
  entries(type: EntryType) { return this.withReview(this.db.prepare('SELECT json FROM entries WHERE type=? ORDER BY rowid').all(type)) }
  entry(id: string): EntryDetail | null {
    const [e] = this.withReview(this.db.prepare('SELECT json FROM entries WHERE id=?').all(id))
    if (!e) return null
    const get = this.db.prepare('SELECT json FROM sources WHERE id=?')
    return { ...e, sources: e.evidence.sources.map(s => JSON.parse((get.get(s.id) as any).json) as Source) }
  }
  document(key: string) {
    const r = this.db.prepare('SELECT json FROM documents WHERE key=?').get(key) as any
    return r ? JSON.parse(r.json) : null
  }
  sources(): Source[] { return (this.db.prepare('SELECT json FROM sources').all() as any[]).map(r => JSON.parse(r.json)) }
  sourceUrls() { return new Set(this.sources().map(s => s.url)) }
  sourceIds() { return new Set((this.db.prepare('SELECT id FROM sources').all() as any[]).map(r => r.id as string)) }
  count() { return (this.db.prepare('SELECT count(*) n FROM entries').get() as any).n as number }

  /** Quem atende a mais partes da pergunta aparece primeiro; bm25 desempata. */
  search(q: string, limit = 40): SearchHit[] {
    const groups = queryGroups(q)
    if (!groups.length) return []
    const st = this.db.prepare('SELECT id, kind, area, title, subtitle, summary, bm25(fts,0,0,0,10,3,4,2,1) AS s FROM fts WHERE fts MATCH ? ORDER BY s LIMIT 200')
    const hits = new Map<string, SearchHit & { score: number; n: number; named: boolean }>()
    const asked = new Set(normalize(q).split(/[^a-z0-9]+/))
    const exact = normalize(q.trim())
    for (const g of groups) for (const r of st.all(ftsGroup(g)) as any[]) {
      const h = hits.get(r.id) ?? { id: r.id, kind: r.kind, area: r.area, title: r.title, subtitle: r.subtitle, summary: r.summary, score: 0, n: 0, named: false }
      const title = normalize(r.title).split(/[^a-z0-9]+/)
      // Citado pelo nome completo na pergunta: nunca é descartado.
      if (!h.named && title.every(w => asked.has(w))) { h.named = true; h.score += normalize(r.title) === exact ? 45 : 15 }
      h.n++
      h.score += 10 - r.s + (title.includes(g[0]) ? 6 : 0)
      hits.set(r.id, h)
    }
    const best = Math.max(0, ...[...hits.values()].map(h => h.n))
    return [...hits.values()].filter(h => best < 3 || h.named || h.n >= best - 1).sort((a, b) => b.score - a.score).slice(0, limit)
      .map(({ score: _s, n: _n, named: _m, ...h }) => h)
  }
}
