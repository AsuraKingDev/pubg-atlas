import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { AREAS } from '../../shared/areas'
import { compareVersions } from '../../shared/updates'
import { StoreProvider, useStore } from './lib/store'
import { back, go, useRoute } from './lib/router'
import { ICONS } from './components/ui'
import { Boot } from './components/Boot'
import { Search } from './components/Search'
import { Dashboard } from './pages/Dashboard'
import { Vehicles, Weapons } from './pages/Tables'
import { Maps } from './pages/Maps'
import { EntryPage } from './pages/EntryPage'
import { Drops } from './pages/Drops'
import { Academy, isTab } from './pages/Academy'
import { UpdateBadge } from './components/AppUpdate'
import { checkApp, firstState } from './lib/update'
import { SCALES } from '../../shared/types'
import { Encyclopedia } from './pages/Lists'
import { CollectionPage, Favorites } from './pages/Favorites'
import { Updates } from './pages/Updates'
import { Assistant } from './pages/Assistant'
import { Attachments, Throwables } from './pages/Gear'
import { Basics, Combat, Strategies } from './pages/Basics'
import { Competitive } from './pages/Competitive'
import { Tools } from './pages/Tools'
import { SettingsPage } from './pages/SettingsPage'

const PAGES: Record<string, () => ReactNode> = { painel: Dashboard, enciclopedia: Encyclopedia, mapas: Maps, drops: () => <Drops />, fundamentos: Basics, estrategias: Strategies, combate: Combat, mochila: () => <EntryPage id="guia/mochila" />, armas: Weapons, acessorios: Attachments, granadas: Throwables, veiculos: Vehicles, academia: () => <Academy />, competitivo: () => <Competitive />, ferramentas: Tools, assistente: Assistant, favoritos: Favorites, atualizacoes: Updates, configuracoes: SettingsPage }

class Guard extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null }
  static getDerivedStateFromError(err: Error) { return { err } }
  render() { return this.state.err ? <div className="fatal"><h1>Esta tela falhou</h1><p>{this.state.err.message}</p><button className="btn" onClick={() => { this.setState({ err: null }); go('painel') }}>Voltar ao painel</button></div> : this.props.children }
}
function Shell() {
  const route = useRoute()
  const { info, user, pending, act, toast } = useStore()
  const [first, ...rest] = route.split('/')
  const Page = PAGES[first]
  useEffect(() => { document.documentElement.dataset.motion = user.settings.motion ? 'on' : 'off' }, [user.settings.motion])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); back() }
      if (e.ctrlKey && !e.altKey && ['+', '=', '-', '0'].includes(e.key)) {
        e.preventDefault(); const at = SCALES.indexOf(user.settings.scale), n = e.key === '0' ? 100 : SCALES[at + (e.key === '-' ? -1 : 1)]
        if (n && n !== user.settings.scale) act(window.atlas.saveSettings({ scale: n }))
      } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [user.settings.scale, act])
  useEffect(() => {
    firstState().then(() => window.atlas.updateState()).then(s => { if (s.done) { toast(s.done, s.done.includes('não terminou')); window.atlas.updateSeen() } }).catch(() => {})
    if (user.settings.autoApp) checkApp(true)
  }, [])
  // Ao trocar de página, o foco que sumiu com a tela antiga vai para o conteúdo novo: Tab continua dali.
  const opened = useRef(false)
  useEffect(() => { if (opened.current && document.activeElement === document.body) document.getElementById('conteudo')?.focus({ preventScroll: true }); opened.current = true }, [route])
  let group = ''
  return (
    <div className="casca">
      <a className="pular" href="#conteudo" onClick={e => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>Ir para o conteúdo</a>
      <nav className="lado" aria-label="Áreas do Atlas">
        <button className="marca" onClick={() => go('painel')}>PUBG Atlas</button>
        <ul>{AREAS.map(a => {
          const I = ICONS[a.id], brk = group && group !== a.group; group = a.group
          return <li key={a.id} className={brk ? 'quebra' : ''}><button title={a.name} aria-current={a.id === first ? 'page' : undefined} onClick={() => go(a.id)}><I size={18} aria-hidden /><span>{a.name}</span></button></li>
        })}</ul>
      </nav>
      <div className="topo">
        <button className="voltar" onClick={back} title="Voltar (Alt + seta esquerda)" disabled={route === 'painel'}><ArrowLeft size={18} /><span className="oculto">Voltar</span></button>
        <Search />
        <UpdateBadge /><button className="versao" onClick={() => go('atualizacoes')}>Base da atualização {info.latestUpdate}{pending.some(m => compareVersions(m.version, info.latestUpdate) > 0) && <b>Saiu a {pending[0].version}</b>}</button>
      </div>
      <main id="conteudo" tabIndex={-1}><Guard key={route}>
        {info.recovered && first === 'painel' && <p className="aviso">{info.recovered}</p>}
        {first === 'academia' && rest.length === 1 && isTab(rest[0]) ? <Academy tab={rest[0]} /> : first === 'competitivo' && rest[0] === 'diario' ? <Competitive tab="diario" id={rest[1]} /> : first === 'competitivo' && rest[0] === 'importar' ? <Competitive tab="importar" /> : first === 'drops' && rest[0] === 'rotas' ? <Drops start={rest[1]} /> : first === 'favoritos' && rest[0] === 'colecao' ? <CollectionPage id={rest[1]} /> : rest.length ? <EntryPage id={rest.join('/')} /> : Page ? <Page /> : <div className="fatal"><h1>Página não encontrada</h1><button className="btn" onClick={() => go('painel')}>Voltar ao painel</button></div>}
      </Guard></main>
    </div>
  )
}
function Root() {
  const { user } = useStore()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const [boot, setBoot] = useState(user.settings.intro !== 'desligada' && user.settings.motion && !reduce)
  return <><Shell />{boot && <Boot short={user.settings.intro === 'curta'} onDone={() => setBoot(false)} />}</>
}
export const App = () => <StoreProvider><Root /></StoreProvider>
