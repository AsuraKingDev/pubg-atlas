import { app, net } from 'electron'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { compareApp, FILES, readRelease, RELEASE_API, type UpdateState } from '../shared/release'
import { log } from './log'

/** Endereço trocado só nos testes, e só para este computador. */
const local = /^http:\/\/127\.0\.0\.1:\d+\//.exec(process.env.ATLAS_UPDATE_API ?? '')?.[0]
const API = local ? process.env.ATLAS_UPDATE_API! : RELEASE_API, STALL = 30_000
const HEAD = { 'User-Agent': 'PUBG-Atlas', Accept: 'application/vnd.github+json' }

/** Procura, baixa, confere e instala a versão nova do Atlas. Os dados do jogador ficam em outra pasta e não são tocados. */
export class Updater {
  private s: UpdateState = { phase: 'parado', release: null, got: 0, message: '', done: '' }
  private stop: AbortController | null = null
  private target: string
  constructor(private dir: string, private beforeInstall: () => void) {
    this.target = join(dir, 'instalando.txt')
    try {
      if (existsSync(this.target)) {
        const v = readFileSync(this.target, 'utf8').trim(), ok = compareApp(app.getVersion(), v) >= 0
        this.s.done = ok ? `Atlas atualizado para a versão ${app.getVersion()}.` : `A instalação da versão ${v} não terminou. Seus dados estão no lugar.`
        log(ok ? 'info' : 'erro', this.s.done)
        rmSync(this.target, { force: true })
      }
    } catch (e) { log('erro', 'Resultado da última instalação', e) }
    // O instalador que abriu esta versão ainda está fechando: a limpeza espera um pouco.
    setTimeout(() => { if (!this.stop && !['pronta', 'instalando'].includes(this.s.phase)) try { rmSync(dir, { recursive: true, force: true }) } catch (e) { log('erro', 'Limpeza do download antigo', e) } }, 15_000)
  }
  state = (): UpdateState => this.s
  seen() { this.s = { ...this.s, done: '' } }
  private set(p: Partial<UpdateState>) { this.s = { ...this.s, ...p } }
  private fail(e: unknown, message: string) { log('erro', message, e); this.set({ phase: 'erro', got: 0, message }) }
  private busy = () => ['procurando', 'baixando', 'instalando'].includes(this.s.phase)

  async check(): Promise<UpdateState> {
    if (this.busy() || this.s.phase === 'pronta') return this.s
    if (!app.isPackaged && !local) { this.set({ phase: 'erro', message: 'Só o aplicativo instalado se atualiza.' }); return this.s }
    this.set({ phase: 'procurando', message: '' })
    try {
      const r = await net.fetch(API, { signal: AbortSignal.timeout(20_000), credentials: 'omit', cache: 'no-store', headers: HEAD })
      if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'O GitHub pediu para esperar. Tente de novo em uma hora.' : `O GitHub respondeu com erro ${r.status}.`)
      const release = readRelease(await r.json(), local ?? FILES)
      this.set(compareApp(release.version, app.getVersion()) > 0 ? { phase: 'nova', release } : { phase: 'em-dia', release: null })
    } catch (e) { const m = (e as Error).message; this.fail(e, /^(O GitHub|A versão|A resposta)/.test(m) ? m : 'Não consegui falar com o GitHub. Confira a internet e tente de novo.') }
    return this.s
  }
  private file = () => join(this.dir, `PUBG-Atlas-Setup-${this.s.release!.version}.exe`)
  async download(): Promise<UpdateState> {
    const rel = this.s.release; if (!rel || this.busy() || this.s.phase === 'pronta') return this.s
    const stop = this.stop = new AbortController(), part = this.file() + '.part'
    this.set({ phase: 'baixando', got: 0, message: '' })
    let timer: ReturnType<typeof setTimeout> | undefined, stalled = false
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; stop.abort() }, STALL) }
    try {
      mkdirSync(this.dir, { recursive: true }); alive()
      const r = await net.fetch(rel.url, { signal: stop.signal, credentials: 'omit', cache: 'no-store', headers: { 'User-Agent': HEAD['User-Agent'] } })
      if (!r.ok || !r.body) throw new Error(`Download respondeu ${r.status}`)
      const hash = createHash('sha256'), out = await open(part, 'w'); let got = 0
      try {
        for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
          alive(); got += chunk.length
          if (got > rel.size) throw new Error('Veio mais do que o anunciado')
          hash.update(chunk); await out.writeFile(chunk); this.set({ got })
        }
      } finally { await out.close() }
      if (got !== rel.size || hash.digest('hex') !== rel.sha256) { this.fail(new Error(`${got} de ${rel.size} bytes`), 'O arquivo chegou diferente do publicado e foi descartado. Tente de novo.'); rmSync(part, { force: true }); return this.s }
      renameSync(part, this.file())
      this.set({ phase: 'pronta' })
    } catch (e) {
      try { rmSync(part, { force: true }) } catch { /* fica para a próxima abertura */ }
      if (stop.signal.aborted && !stalled) this.set({ phase: 'nova', got: 0 })
      else this.fail(e, (e as NodeJS.ErrnoException).code === 'ENOSPC' ? 'Falta espaço no disco para baixar.' : 'O download parou no meio. Confira a internet e tente de novo.')
    } finally { clearTimeout(timer); this.stop = null }
    return this.s
  }
  cancel(): UpdateState { this.stop?.abort(); return this.s }
  /** Abre o instalador em modo silencioso e fecha o Atlas. O instalador usa a mesma pasta e abre a versão nova. */
  async install(): Promise<UpdateState> {
    if (this.s.phase !== 'pronta') return this.s
    const file = this.file(), rel = this.s.release!
    this.set({ phase: 'instalando' })
    try {
      // Confere de novo: o arquivo ficou no disco entre o download e agora.
      if (createHash('sha256').update(readFileSync(file)).digest('hex') !== rel.sha256) throw new Error('Arquivo mudou no disco')
      this.beforeInstall()
      writeFileSync(this.target, rel.version)
      await new Promise<void>((ok, no) => { const p = spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }); p.once('error', no); p.once('spawn', () => { p.unref(); ok() }) })
      log('info', `Instalando a versão ${rel.version}`)
      setTimeout(() => app.quit(), 300)
    } catch (e) { rmSync(this.target, { force: true }); this.fail(e, 'O Windows não deixou abrir o instalador. Baixe pela página do GitHub.') }
    return this.s
  }
}
