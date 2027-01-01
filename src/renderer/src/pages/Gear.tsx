import { useMemo, useState } from 'react'
import type { AttachmentData, Entry, Slot, ThrowableData, WeaponData } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { damageAt } from '../../../shared/blast'
import { FavButton, PageHead, Pending } from '../components/ui'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { plural } from '../lib/format'
import { Filter } from './Tables'

export const SLOTS: Record<Slot, string> = { muzzle: 'Boca do cano', grip: 'Empunhadura', sight: 'Mira', magazine: 'Carregador', stock: 'Coronha' }
type Att = Entry<AttachmentData>; type Thr = Entry<ThrowableData>
const pct = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n) + '%'
const fits = (a: Att, w: string) => a.data.variants.some(v => v.weapons.includes(w))
const guns = (a: Att) => new Set(a.data.variants.flatMap(v => v.weapons)).size
const last = { slot: 'grip', gun: '' }

export function Attachments() {
  const { list, byId } = useStore()
  const all = list('attachment') as Att[]
  const [slot, setSlot] = useState(last.slot), [gun, setGun] = useState(last.gun)
  const armed = useMemo(() => (list('weapon') as Entry<WeaponData>[]).filter(w => all.some(a => fits(a, w.id))).sort((a, b) => a.title.localeCompare(b.title)), [list, all])
  const rows = all.filter(a => a.data.slot === slot && (!gun || fits(a, gun)))
  const eff = (a: Att, k: string) => a.data.effects.find(e => e.k === k)
  const cols = (['v', 'h', 'ads'] as const).filter(k => rows.some(a => eff(a, k)))
  const NAMES = { v: 'Recuo vertical', h: 'Recuo horizontal', ads: 'Velocidade para mirar' }
  return <><PageHead title="Acessórios">{areaById('acessorios')!.purpose}</PageHead>
    <div className="barra-pecas"><Filter value={slot} set={v => { last.slot = v; setSlot(v) }} options={Object.entries(SLOTS)} />
      <label>Só o que entra em <select value={gun} onChange={e => { last.gun = e.target.value; setGun(e.target.value) }}><option value="">qualquer arma</option>{armed.map(w => <option key={w.id} value={w.id}>{w.title}</option>)}</select></label></div>
    {rows.length ? <div className="tabela pecas"><table><thead><tr><th scope="col">Acessório</th>{cols.map(k => <th key={k} scope="col" className="num">{NAMES[k]}</th>)}<th scope="col">Combina com</th><th scope="col">Entra em</th><th><span className="oculto">Favorito</span></th></tr></thead>
      <tbody>{rows.map(a => <tr key={a.id} onClick={() => go(entryPath(a))}><td><button className="nome" onClick={x => { x.stopPropagation(); go(entryPath(a)) }}>{a.title}</button><small>{a.summary}</small>{a.data.effects.some(x => x.k === 'x') && <small className="extras">{a.data.effects.filter(x => x.k === 'x').map(x => <span key={x.name}><b className={x.pct < 0 ? 'pior' : 'melhor'}>{pct(x.pct)}</b> {x.name.toLowerCase()}</span>)}</small>}</td>
        {cols.map(k => { const e = eff(a, k); return <td key={k} className="num">{e ? <span className={e.pct < 0 ? 'pior' : 'melhor'} title={`Publicado na ${e.update}`}>{pct(e.pct)}</span> : <span className="sem" title="A KRAFTON não publicou porcentagem para este efeito">sem número</span>}</td> })}
        <td>{a.data.best}</td><td className="conta">{plural(guns(a), 'arma', 'armas')}</td><td><FavButton id={a.id} /></td></tr>)}</tbody></table></div>
      : <p className="vazio">{byId.get(gun)?.title} não tem encaixe de {SLOTS[slot as Slot].toLowerCase()}.</p>}
    <p className="legenda">{cols.length > 0 ? 'Porcentagens das notas oficiais: quanto maior, mais controle. "Sem número" quer dizer que a KRAFTON não publicou o valor, não que o efeito é zero.' : 'A KRAFTON descreve o efeito destes acessórios sem publicar porcentagens.'}</p>
    <Pending area={areaById('acessorios')!} title="Falta uma fonte confiável" /></>
}
export function AttachmentView({ e }: { e: Att }) {
  const { byId, sources } = useStore(), d = e.data
  return <>{d.effects.length > 0 && <section className="efeitos"><h2>Quanto muda</h2><ul>{d.effects.map(x => <li key={x.name}><b className={x.pct < 0 ? 'pior' : 'melhor'}>{pct(x.pct)}</b><span>{x.name}</span><button className="link" onClick={() => { const s = sources.get(x.source); if (s) window.atlas.openSource(s.url) }}>Nota da {x.update}</button></li>)}</ul></section>}
    <section className="entra"><h2>Entra em {plural(guns(e), 'arma', 'armas')}</h2>{d.variants.map(v => <div key={v.name}>{d.variants.length > 1 && <h3>Versão {v.name}</h3>}<p className="onde">{v.weapons.map(w => byId.get(w)).map(w => w && <button key={w.id} className="chip" onClick={() => go(entryPath(w))}>{w.title}</button>)}</p></div>)}
      {d.variants.length > 1 && <p className="legenda">São peças diferentes no chão: a versão de sniper não entra em fuzil.</p>}</section></>
}

/* Régua de explosão: todas na mesma escala, com a sua distância marcada */
const SPAN = 26
const at = (m: number) => m / SPAN * 100 + '%'
function read(e: Thr, m: number): [string, string] {
  const { curve, radius } = e.data
  if (radius === null) return ['sem', 'alcance não confirmado']
  if (m > radius) return ['fora', 'fora do alcance']
  if (!curve) return ['efeito', e.id === 'arma/bz-grenade' ? 'dentro da zona' : 'pode cegar']
  const d = Math.round(damageAt(curve, m))
  return [d >= 100 ? 'letal' : 'fere', `${d} de dano`]
}
function Ruler({ items, name }: { items: Thr[]; name: boolean }) {
  const [m, setM] = useState(4)
  return <div className={'explosao' + (name ? '' : ' uma')}>
    <div className="explosao-linhas"><div className="explosao-linha">{name && <span />}<input type="range" min={0} max={SPAN} step={0.5} value={m} aria-label="Sua distância até a explosão, em metros" onChange={e => setM(+e.target.value)} /><p className="explosao-dist">Você está a <b>{m.toLocaleString('pt-BR')} m</b></p></div>
      {items.map(e => { const [cls, txt] = read(e, m), { radius, kill, curve } = e.data; return <div key={e.id} className="explosao-linha">
      {name && <button className="nome" onClick={() => go(entryPath(e))}>{e.title}</button>}
      <div className="explosao-regua" aria-hidden>{radius && <i className={curve ? 'fere' : 'efeito'} style={{ width: at(radius) }} />}{kill && <i className="letal" style={{ width: at(kill) }} />}<u style={{ left: at(m) }} /></div>
      <output className={'r-' + cls}>{txt}</output></div> })}
      <div className="explosao-linha escala-m" aria-hidden>{name && <span />}<div className="explosao-regua">{[0, 5, 10, 15, 20, 25].map(x => <small key={x} style={{ left: at(x) }}>{x} m</small>)}</div><span /></div></div>
    <p className="legenda">{items.some(e => e.data.curve) && <><i className="amostra letal" /> mata um alvo com 100 de vida <i className="amostra fere" /> fere</>}{items.some(e => e.data.radius && !e.data.curve) && <><i className="amostra efeito" /> alcance do efeito</>}</p>{items.some(e => e.data.curve) && <p className="legenda">Dano máximo, contra alvo em pé, sem colete e sem cobertura.</p>}</div>
}
export function Throwables() {
  const all = useStore().list('throwable') as Thr[]
  return <><PageHead title="Granadas">{areaById('granadas')!.purpose}</PageHead>
    <section><h2 className="sub">Até onde pega</h2><Ruler name items={all.filter(e => e.data.radius)} /></section>
    <h2 className="sub">Todas elas</h2>
    <div className="tabela pecas"><table><thead><tr>{['Granada', 'Efeito', 'Quando estoura', 'Mata até', 'Alcance'].map(c => <th key={c} scope="col">{c}</th>)}<th><span className="oculto">Favorito</span></th></tr></thead>
      <tbody>{all.map(e => { const d = e.data, m = (n: number | null) => n === null ? <span className="sem">não se aplica</span> : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`; return <tr key={e.id} onClick={() => go(entryPath(e))}><td><button className="nome" onClick={x => { x.stopPropagation(); go(entryPath(e)) }}>{e.title}</button><small>{e.summary}</small></td><td>{d.effect}</td><td>{d.fuse}</td><td>{m(d.kill)}</td><td>{d.radius ? m(d.radius) : <span className="sem">não confirmado</span>}</td><td><FavButton id={e.id} /></td></tr> })}</tbody></table></div>
    <p className="legenda">Dano e alcance foram medidos pela comunidade na 44.2. A KRAFTON só publicou os números da frag e da stun, em uma nota de console de 2018, e eles batem com estes.</p>
    <Pending area={areaById('granadas')!} title="Falta uma fonte confiável" /></>
}
export function ThrowableView({ e }: { e: Thr }) {
  const d = e.data
  return <>{d.radius !== null && <section><h2>Até onde pega</h2><Ruler name={false} items={[e]} /></section>}
    <section><h2>Em resumo</h2><dl className="dados"><dt>Efeito</dt><dd>{d.effect}</dd><dt>Quando estoura</dt><dd>{d.fuse}</dd>{d.weight !== null && <><dt>Peso</dt><dd>{d.weight} <small>({e.id === 'arma/frag-grenade' ? 'notas da 6.2' : 'nota oficial de 2018'})</small></dd></>}</dl></section></>
}
