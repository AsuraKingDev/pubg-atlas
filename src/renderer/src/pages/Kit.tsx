import { useMemo, useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import type { Entry, WeaponData } from '../../../shared/types'
import { DEFAULT_CHOICE, kitGuns, kitWeight, recommendKit, STYLES, type KitCat, type KitChoice, type KitData, type KitRow, type KitStyle } from '../../../shared/kit'
import { useStore } from '../lib/store'

const CATS: [KitCat, string][] = [['municao', 'Munição'], ['cura', 'Cura'], ['energia', 'Energia'], ['granada', 'Granadas'], ['extra', 'Extras']]
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export function Pick<T extends string | number>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (v: T) => void }) {
  return <div className="opcao" role="group" aria-label={label}><span>{label}</span><div>{options.map(([v, n]) => <button key={v} className="chip" aria-pressed={v === value} onClick={() => set(v)}>{n}</button>)}</div></div>
}
function Row({ r, onStep }: { r: KitRow; onStep: (n: number) => void }) {
  return <li className={r.qty ? '' : 'zero'}><div><b>{r.cat === 'municao' ? `${r.pt[0].toUpperCase() + r.pt.slice(1)} ${r.name}` : r.name}</b>{r.cat !== 'municao' && <small>{r.pt}</small>}<p>{r.why}{r.cat === 'municao' && !r.guide && ' Quantidade estimada pelo Atlas.'}</p></div>
    <span className="conta"><button aria-label={`Menos ${r.name}`} disabled={!r.qty} onClick={() => onStep(-r.step)}><Minus size={15} aria-hidden /></button><output aria-label={`Quantidade de ${r.name}`}>{r.qty}</output><button aria-label={`Mais ${r.name}`} onClick={() => onStep(r.step)}><Plus size={15} aria-hidden /></button></span>
    <span className="peso">{num(r.qty * r.w)}</span></li>
}
export function KitView({ d }: { d: KitData }) {
  const { user, act, list } = useStore()
  const [c, setC] = useState<KitChoice>(user.settings.kit ?? DEFAULT_CHOICE), [mine, setMine] = useState<Record<string, number>>({})
  const guns = useMemo(() => kitGuns(list('weapon') as Entry<WeaponData>[], Object.keys(d.ammo)), [d, list])
  const groups = useMemo(() => [...new Set(guns.map(g => g.clsName))].map(n => [n, guns.filter(g => g.clsName === n)] as const), [guns])
  const plan = useMemo(() => recommendKit(d, [c.w1, c.w2].map(id => guns.find(g => g.id === id)).filter(g => !!g), c), [d, guns, c])
  const change = (p: Partial<KitChoice>) => { const n = { ...c, ...p }; setC(n); setMine({}); act(window.atlas.saveSettings({ kit: n })) }
  const rows = plan.rows.map(r => ({ ...r, qty: mine[r.id] ?? r.qty })), used = kitWeight(rows), free = Math.round((plan.capacity - used) * 10) / 10, touched = Object.keys(mine).length > 0
  const step = (r: KitRow, n: number) => r.cat === 'extra' ? extra(r.id, n) : setMine(m => ({ ...m, [r.id]: Math.max(0, Math.min(999, r.qty + n)) }))
  const extra = (id: string, n: number) => change({ extras: { ...c.extras, [id]: Math.max(0, Math.min(9, (c.extras[id] ?? 0) + n)) } })
  const gun = (label: string, key: 'w1' | 'w2') => <label className="campo"><span>{label}</span><select value={c[key]} onChange={e => change({ [key]: e.target.value })}>{key === 'w2' && <option value="">Nenhuma</option>}
    {groups.map(([n, gs]) => <optgroup key={n} label={n}>{gs.map(g => <option key={g.id} value={g.id}>{g.id.startsWith('cal/') ? g.name : `${g.name} (${g.ammo})`}</option>)}</optgroup>)}</select></label>
  const bands = CATS.map(([k, n]) => ({ k, n, w: kitWeight(rows.filter(r => r.cat === k)) })).filter(b => b.w > 0)
  return <section className="kit" aria-label="Montar a mochila">
    <div className="kit-escolhas">{gun('Arma principal', 'w1')}{gun('Segunda arma', 'w2')}
      <Pick label="Mochila" value={c.pack} options={[[0, 'Sem'], [1, 'Nível 1'], [2, 'Nível 2'], [3, 'Nível 3']]} set={pack => change({ pack })} />
      <Pick label="Colete" value={c.vest ? 1 : 0} options={[[1, 'Com'], [0, 'Sem']]} set={v => change({ vest: !!v })} />
      <Pick label="Jogando" value={c.team ? 1 : 0} options={[[0, 'Sozinho'], [1, 'Em equipe']]} set={v => change({ team: !!v })} />
      <Pick label="Estilo" value={c.style} options={Object.entries(STYLES) as [KitStyle, string][]} set={style => change({ style })} />
      <label className="campo"><span>Espaço livre para miras e peças: {c.reserve}</span><input type="range" aria-label="Espaço livre para miras e peças" min={0} max={100} step={5} value={c.reserve} onChange={e => change({ reserve: +e.target.value })} /></label></div>
    <div className="kit-bolsa"><div className={'bolsa' + (free < 0 ? ' cheia' : '')} role="img" aria-label={`Mochila: ${num(used)} de ${plan.capacity}. ${bands.map(b => `${b.n} ${num(b.w)}`).join(', ')}`}>
        <i className="alca" /><div className="miolo">{free > 0 && <div className="vazio" style={{ flexGrow: free }}>{free / plan.capacity > .07 && <><span>Livre</span><b>{num(free)}</b></>}</div>}{[...bands].reverse().map(b => <div key={b.k} className={'c-' + b.k} style={{ flexGrow: b.w }}>{b.w / Math.max(used, plan.capacity) > .055 && <><span>{b.n}</span><b>{num(b.w)}</b></>}</div>)}</div></div>
      <p className="kit-total"><b>{num(used)}</b> de {plan.capacity}</p>{free < 0 && <p className="veredito longe" role="status">Passou {num(-free)} do espaço. Tire alguma coisa.</p>}
      {touched && <button className="btn" onClick={() => setMine({})}><RotateCcw size={16} aria-hidden />Voltar à sugestão</button>}</div>
    <div className="kit-lista">{plan.notes.map(n => <p key={n} className="veredito longe">{n}</p>)}
      {CATS.map(([k, n]) => { const rs = rows.filter(r => r.cat === k); return rs.length > 0 && <section key={k} className={'c-' + k}><h2>{n}{(k === 'cura' || k === 'energia') && <small>quantidade estimada pelo Atlas</small>}</h2><ul>{rs.map(r => <Row key={r.id} r={r} onStep={x => step(r, x)} />)}</ul></section> })}
      {plan.drop.length > 0 && !touched && <p className="legenda">Precisou de espaço? Largue nesta ordem: {plan.drop.map(x => `${x.qty} ${x.name}`).join(', ')}.</p>}
      <div className="kit-extras"><h3>Vai levar mais alguma coisa?</h3><p className="onde">{d.extras.filter(x => !c.extras[x.id]).map(x => <button key={x.id} className="chip" onClick={() => extra(x.id, 1)}><Plus size={14} aria-hidden /> {x.name} <small>{x.pt}, peso {x.w}</small></button>)}</p></div></div>
  </section>
}
