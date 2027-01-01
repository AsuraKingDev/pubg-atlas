/** Regras puras da atualização do próprio Atlas pelo GitHub. */
export const REPO = 'AsuraKingDev/pubg-atlas'
export const RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`
export const RELEASE_PAGE = `https://github.com/${REPO}/releases/latest`
export const FILES = `https://github.com/${REPO}/releases/download/`

export interface Release { version: string; at: string; notes: string[]; url: string; size: number; sha256: string }
export interface UpdateState {
  phase: 'parado' | 'procurando' | 'em-dia' | 'nova' | 'baixando' | 'pronta' | 'instalando' | 'erro'
  release: Release | null; got: number; message: string
  /** Resultado da última instalação, mostrado uma vez ao abrir. */
  done: string
}
const SEMVER = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})(-[\w.]+)?$/
/** Positivo quando `a` é mais nova. Uma beta vem antes da versão final de mesmo número. */
export function compareApp(a: string, b: string): number {
  const x = SEMVER.exec(a), y = SEMVER.exec(b); if (!x || !y) return 0
  for (const i of [1, 2, 3]) if (+x[i] !== +y[i]) return +x[i] - +y[i]
  return x[4] === y[4] ? 0 : !x[4] ? 1 : !y[4] ? -1 : x[4].localeCompare(y[4], 'en', { numeric: true })
}
const MAX_SIZE = 1_000_000_000
/** Lê a resposta do GitHub. Recusa arquivo de outro endereço ou sem a soma que permite conferir o download. */
export function readRelease(j: any, files = FILES): Release {
  const version = SEMVER.exec(String(j?.tag_name ?? '')) && String(j.tag_name).replace(/^v/, '')
  if (!version || j.draft || j.prerelease) throw new Error('A resposta do GitHub mudou de formato')
  const a = Array.isArray(j.assets) ? j.assets.find((x: any) => x?.name === `PUBG-Atlas-Setup-${version}.exe`) : null
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(String(a?.digest ?? ''))?.[1]
  if (!a || !sha256 || !Number.isInteger(a.size) || a.size <= 0 || a.size > MAX_SIZE || !String(a.browser_download_url).startsWith(files)) throw new Error(`A versão ${version} está sem um instalador que dê para conferir`)
  const notes = String(j.body ?? '').split(/\n#+ *Limites/)[0].split('\n').flatMap(l => { const m = /^[-*] (.+)/.exec(l.trim()); return m ? [m[1].replace(/[`*]/g, '').slice(0, 400)] : [] }).slice(0, 12)
  return { version, at: String(j.published_at ?? ''), notes, url: a.browser_download_url, size: a.size, sha256 }
}
