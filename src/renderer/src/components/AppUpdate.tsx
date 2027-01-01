import { Download, RefreshCw } from 'lucide-react'
import { cancelApp, checkApp, updateApp, useUpdate } from '../lib/update'
import { useStore } from '../lib/store'
import { go } from '../lib/router'

const mb = (n: number) => Math.round(n / 1e6)
/** Aviso no topo, visível em qualquer tela. */
export function UpdateBadge() {
  const u = useUpdate(); if (!u.release || !['nova', 'baixando', 'pronta', 'instalando'].includes(u.phase)) return null
  return <button className="nova-versao" onClick={() => go('configuracoes')}><Download size={15} aria-hidden />{u.phase === 'nova' ? `Atualizar para ${u.release.version}` : u.phase === 'baixando' ? `Baixando ${Math.floor(u.got / u.release.size * 100)}%` : 'Instalando'}</button>
}
export function AppUpdate() {
  const u = useUpdate(), { info, user, act } = useStore(), r = u.release, work = u.phase === 'baixando' || u.phase === 'pronta' || u.phase === 'instalando'
  const TEXT: Record<string, string> = { parado: 'Procura no GitHub se saiu uma versão mais nova.', procurando: 'Procurando no GitHub…', 'em-dia': 'Você está com a versão mais nova.', erro: u.message }
  return <section className="ajustes versao-atlas"><h2>Versão do Atlas</h2>
    <div className="ajuste"><div><b>{r && u.phase !== 'em-dia' ? `Saiu a versão ${r.version}` : `Versão ${info.version}`}</b>
      <small role="status">{r && u.phase === 'nova' ? `Você está na ${info.version}. São ${mb(r.size)} MB. O Atlas fecha e abre de novo sozinho, com os seus dados no lugar.` : r && u.phase === 'baixando' ? 'Baixando. Você pode continuar usando o Atlas.' : u.phase === 'pronta' || u.phase === 'instalando' ? 'Instalando. O Atlas vai fechar e abrir de novo.' : TEXT[u.phase]}</small></div>
      <div>{u.phase === 'baixando' ? <button className="btn" onClick={cancelApp}>Cancelar</button> : r && (u.phase === 'nova' || u.phase === 'erro') ? <button className="btn forte" onClick={updateApp}><Download size={17} aria-hidden />{u.phase === 'erro' ? 'Tentar de novo' : 'Atualizar agora'}</button> : !work && <button className="btn" disabled={u.phase === 'procurando'} onClick={() => checkApp()}><RefreshCw size={16} aria-hidden />Procurar versão nova</button>}
        {u.phase === 'erro' && <button className="btn" onClick={() => window.atlas.openRelease()}>Abrir página do GitHub</button>}</div></div>
    {r && work && <div className="andamento"><progress aria-label="Andamento do download" max={r.size} value={u.phase === 'baixando' ? u.got : r.size} /><span>{mb(u.phase === 'baixando' ? u.got : r.size)} de {mb(r.size)} MB</span></div>}
    {r && r.notes.length > 0 && u.phase !== 'em-dia' && <><h3>O que muda</h3><ul className="novas">{r.notes.map(n => <li key={n}>{n}</li>)}</ul></>}
    <div className="ajuste"><div><b>Procurar versão nova ao abrir</b><small>Consulta só o GitHub, sem enviar dados seus. Nada é instalado sem você clicar.</small></div><div><label className="chave"><input type="checkbox" aria-label="Procurar versão nova ao abrir" checked={user.settings.autoApp} onChange={e => act(window.atlas.saveSettings({ autoApp: e.target.checked }))} /><span>{user.settings.autoApp ? 'Ligado' : 'Desligado'}</span></label></div></div></section>
}
