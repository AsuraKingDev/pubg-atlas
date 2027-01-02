import { useState } from 'react'
import { Download, ExternalLink } from 'lucide-react'
import type { Entry, MapData } from '../../../shared/types'
import { NEAR_M, PLAYER, SAMPLE_SIZES, TYPES, type FlownRow } from '../../../shared/flight'
import { useStore } from '../lib/store'
import { clearFlights, forgetKey, loadFlights, setKey, startImport, useFlights } from '../lib/flights'
import { go } from '../lib/router'
import { fmtMoment, plural } from '../lib/format'

const mb = (n: number) => n < 1e7 ? (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : Math.round(n / 1e6)
export function ImportTab() {
  const { user, act, list, toast } = useStore(), { rows, im, failed } = useFlights(), s = user.settings
  const [key, type] = useState(''), [name, setName] = useState(s.player), [map, setMap] = useState(''), [size, setSize] = useState(SAMPLE_SIZES[0]), [sure, setSure] = useState(false)
  const maps = (list('map') as Entry<MapData>[]).filter(m => m.data.group === 'rotacao'), busy = im.phase === 'importando', good = PLAYER.test(name.trim())
  const own = async () => { if (name.trim() !== s.player) await act(window.atlas.saveSettings({ player: name.trim() })); startImport({ own: true, map: '', size }) }
  const mine = (rows ?? []).filter(r => r.me), title = (slug: string) => maps.find(m => m.data.slug === slug)?.title ?? slug
  const per = maps.map(m => { const all = (rows ?? []).filter(r => r.map === m.data.slug); return { m, all: all.length, mine: all.filter(r => r.me).length, routes: all.filter(r => r.a).length } }).filter(x => x.all)
  return <div className="importar">
    <p>O Atlas busca partidas já terminadas na API oficial da KRAFTON e desenha em Drops as rotas de avião que se repetem. Ele não lê o jogo.</p>
    <section className="ajustes"><h2>Chave da API</h2>
      {im.key ? <div className="ajuste"><div><b>Chave guardada</b><small>Fica só neste computador e não entra na exportação nem nos backups.</small></div><div><button className="btn" disabled={busy} onClick={() => forgetKey().then(() => toast('Chave apagada.'))}>Apagar chave</button></div></div>
        : <><ol className="passos"><li>Entre no site da KRAFTON, que é grátis e pede 18 anos ou mais, e crie uma chave.</li><li>Copie a chave, cole aqui e guarde.</li></ol>
          <form className="chave-api" onSubmit={e => { e.preventDefault(); if (key.trim()) setKey(key).then(() => type('')) }}><label className="campo"><span>Sua chave</span><input type="password" autoComplete="off" spellCheck={false} value={key} onChange={e => type(e.target.value)} /></label><button className="btn forte" disabled={!key.trim()}>Guardar chave</button><button type="button" className="btn" onClick={() => window.atlas.openKeySite()}><ExternalLink size={16} aria-hidden />Abrir o site</button></form></>}</section>
    {im.key && <section className="ajustes"><h2>Importar</h2>
      <div className="ajuste linha-importar"><div><b>Suas partidas</b><small>Dos últimos 14 dias, que é o que a API guarda. Importe toda semana para não perder nenhuma.</small>
        <div className="dois"><label className="campo"><span>Seu nome no jogo</span><input type="text" autoComplete="off" spellCheck={false} value={name} maxLength={24} onChange={e => setName(e.target.value)} /></label>
          <label className="campo"><span>Plataforma</span><select value={s.shard} onChange={e => act(window.atlas.saveSettings({ shard: e.target.value as 'steam' | 'kakao' }))}><option value="steam">Steam</option><option value="kakao">Kakao</option></select></label></div></div>
        <div><button className="btn forte" disabled={busy || !good} onClick={own}><Download size={17} aria-hidden />Importar as minhas</button></div></div>
      <div className="ajuste linha-importar"><div><b>Partidas de amostra</b><small>De outros jogadores, sorteadas pela KRAFTON. Servem para juntar rotas mais depressa. Nenhum nome é guardado.</small>
        <div className="dois"><label className="campo"><span>Mapa</span><select value={map} onChange={e => setMap(e.target.value)}><option value="">Todos</option>{maps.map(m => <option key={m.id} value={m.data.slug}>{m.title}</option>)}</select></label>
          <label className="campo"><span>Quantas</span><select value={size} onChange={e => setSize(+e.target.value)}>{SAMPLE_SIZES.map(n => <option key={n} value={n}>{n} partidas</option>)}</select></label></div></div>
        <div><button className="btn" disabled={busy} onClick={() => startImport({ own: false, map, size })}><Download size={17} aria-hidden />Importar amostra</button></div></div></section>}
    {busy && <div className="andamento"><progress aria-label="Andamento da importação" max={im.total || 1} value={im.total ? im.done : undefined} /><span>{im.total ? `${im.done} de ${im.total}, ${mb(im.bytes)} MB` : 'Procurando partidas…'}</span><button className="btn" onClick={() => window.atlas.importCancel()}>Parar</button></div>}
    <div role="status">{im.message && !busy && <p className={'aviso' + (im.phase === 'erro' ? '' : ' neutro')}>{im.message}</p>}</div>
    {failed && <p className="aviso">Não consegui ler as partidas guardadas. <button className="link" onClick={loadFlights}>Tentar de novo</button></p>}
    {per.length > 0 && <section><h2>O que você já tem</h2><div className="tabela"><table><thead><tr><th scope="col">Mapa</th><th scope="col">Partidas</th><th scope="col">Suas</th><th scope="col">Com rota do avião</th></tr></thead><tbody>{per.map(x => <tr key={x.m.id}><th scope="row"><button className="link" onClick={() => go('drops/rotas/' + x.m.data.slug)}>{x.m.title}</button></th><td className="num">{x.all}</td><td className="num">{x.mine}</td><td className="num">{x.routes}</td></tr>)}</tbody></table></div>
      <p className="legenda">Clique no mapa para ver as rotas em Drops.</p></section>}
    {mine.length > 0 && <Mine rows={mine} title={title} />}
    {(rows?.length ?? 0) > 0 && <p className="acoes">{sure ? <><button className="btn forte" onClick={() => { setSure(false); clearFlights().then(() => toast('Partidas importadas apagadas.')) }}>Apagar {plural(rows!.length, 'partida', 'partidas')}</button><button className="btn" onClick={() => setSure(false)}>Cancelar</button></> : <button className="btn" disabled={busy} onClick={() => setSure(true)}>Apagar partidas importadas</button>}</p>}
  </div>
}
function Mine({ rows, title }: { rows: FlownRow[]; title: (s: string) => string }) {
  const [all, setAll] = useState(false), show = all ? rows : rows.slice(0, 10)
  return <section><h2>Suas partidas</h2><div className="tabela"><table><thead><tr><th scope="col">Quando</th><th scope="col">Mapa</th><th scope="col">Tipo</th><th scope="col">Lugar</th><th scope="col">Abates</th><th scope="col">Caíram perto</th></tr></thead>
    <tbody>{show.map(r => <tr key={r.id}><th scope="row">{fmtMoment(r.at)}</th><td>{title(r.map)}</td><td>{TYPES[r.type]}</td><td className="num">{r.me!.place ? `${r.me!.place}º` : 'sem dado'}</td><td className="num">{r.me!.kills}</td><td className="num">{r.me!.land ? r.me!.near : 'sem dado'}</td></tr>)}</tbody></table></div>
    {rows.length > 10 && <button className="btn" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Ver as ${rows.length}`}</button>}
    <p className="legenda">“Caíram perto” conta quem pousou a até {NEAR_M} m de você, sem contar o seu time nem os bots.</p></section>
}
