import { useMemo, useState } from 'react'
import type { Entry, MapData, SpotsData } from '../../../shared/types'
import { areaById } from '../../../shared/areas'
import { bestFlights, FLIGHTS, planJump, reachable, routeEnds, EXIT_MAX, EXIT_MIN, type Flight, type Pt, type Side } from '../../../shared/drop'
import { EntryRows, PageHead, Pending, Related, Status } from '../components/ui'
import { MapViewer, type Mark, type Track } from '../components/MapViewer'
import { repeated, type FlightGroup } from '../../../shared/flight'
import { useFlights } from '../lib/flights'
import { plural } from '../lib/format'
import { MineChip, useMine } from '../components/MapPlan'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'

export const LAYERS: Record<SpotsData['kind'], string> = { salas: 'Salas secretas', construcoes: 'Mais construções', fama: 'Fama de loot', carros: 'Carros', planadores: 'Planadores', postos: 'Postos', barcos: 'Barcos', tuneis: 'Bunkers' }
export const spotMarks = (s: Entry<SpotsData>): Mark[] => s.data.points.map((p, i) => ({ id: `${s.id}#${i}`, x: p.x, y: p.y, kind: s.data.kind, label: String(i + 1), title: p.tag ? `${p.name} (${p.tag})` : p.name, sideM: s.data.areaM, level: p.level }))
/** Camadas disponíveis para um mapa e quais estão ligadas. */
export function useLayers(slug: string, initial: SpotsData['kind'][] = []) {
  const { list } = useStore(), [on, setOn] = useState<string[]>(initial)
  const all = (list('spots') as Entry<SpotsData>[]).filter(s => s.data.map === slug)
  const active = all.filter(s => on.includes(s.data.kind))
  return { all, active, marks: active.flatMap(spotMarks), toggle: (k: string) => setOn(o => o.includes(k) ? o.filter(x => x !== k) : [...o, k]), on }
}
export function LayerChips({ layers }: { layers: ReturnType<typeof useLayers> }) {
  return <>{layers.all.map(s => <button key={s.id} className={'chip camada k-' + s.data.kind} aria-pressed={layers.on.includes(s.data.kind)} onClick={() => layers.toggle(s.data.kind)}><i aria-hidden />{LAYERS[s.data.kind]}</button>)}</>
}
const m = (n: number) => n >= 995 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km` : `${Math.round(n / 5) * 5} m`
type Step = 'destino' | 'entrada' | 'saida' | null

const SHOWN = 8
export function Drops({ start }: { start?: string }) {
  const { list, byId, rotation, act, toast } = useStore()
  const maps = (list('map') as Entry<MapData>[]).filter(x => x.data.group === 'rotacao')
  const [slug, setSlug] = useState(maps.find(x => x.data.slug === start)?.data.slug ?? maps.find(x => rotation?.ranked.includes(x.data.slug))?.data.slug ?? maps[0].data.slug)
  const map = maps.find(x => x.data.slug === slug)!
  const layers = useLayers(slug, ['construcoes']), mine = useMine(slug)
  const [target, setTarget] = useState<(Pt & { name?: string }) | null>(null), [a, setA] = useState<Pt | null>(null), [b, setB] = useState<Pt | null>(null), [step, setStep] = useState<Step>('destino'), [flight, setFlight] = useState<Flight | null>(null)
  const { rows } = useFlights(), [saved, setSaved] = useState(true), [who, setWho] = useState<'todas' | 'minha'>('todas'), [real, setReal] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null)
  const here = useMemo(() => (rows ?? []).filter(r => r.map === slug), [rows, slug]), pool = useMemo(() => here.filter(r => who === 'todas' || r.me), [here, who])
  const known = useMemo(() => repeated(pool), [pool]), top8 = useMemo(() => known.groups.slice(0, SHOWN), [known])
  const jump = target && a && b ? planJump(target, a, b, map.data.extentCm) : null
  const near = (p: Pt) => map.data.pins.map(n => ({ n, d: Math.hypot(n.x - p.x, n.y - p.y) * map.data.extentCm / 100 })).sort((x, y) => x.d - y.d)[0]
  const pick = (p: Pt, name?: string) => {
    if (step === 'destino' || !step) { setTarget({ ...p, name }); setStep(a && b ? null : 'entrada') }
    else if (step === 'entrada') { setFlight(null); setReal(null); setA(p); setB(null); setStep('saida') }
    else if (!a || Math.hypot(p.x - a.x, p.y - a.y) > .02) { setB(p); setStep(null) }
  }
  const change = (s: string) => { setSlug(s); setTarget(null); setA(null); setB(null); setFlight(null); setReal(null); setStep('destino') }
  const goTo = (p: Pt & { name?: string }) => { setTarget({ x: p.x, y: p.y, name: p.name }); setStep(null) }
  const fly = (f: Flight | null) => { setReal(null); setFlight(f); setA(f?.a ?? null); setB(f?.b ?? null); setStep(target ? null : 'destino') }
  const side = (dir: number, s: Side) => fly(FLIGHTS.find(f => f.dir === dir && f.side === s) ?? null)
  const use = (g: FlightGroup, back: boolean) => { setFlight(null); setReal(`${g.id}${back ? '<' : '>'}`); setA(back ? g.b : g.a); setB(back ? g.a : g.b); setStep(target ? null : 'destino'); setHover(null) }
  const leave = () => { setReal(null); setFlight(null); setA(null); setB(null); setStep(target ? null : 'destino') }
  // Com uma rota escolhida, as outras saem do mapa para não atrapalhar o salto.
  const tracks = useMemo<Track[]>(() => !saved || a || step === 'entrada' ? [] : top8.map(g => ({ id: g.id, a: g.a, b: g.b, w: 1.5 + 2 * (g.n + g.back) / (top8[0].n + top8[0].back), both: g.back > 0, dim: hover !== null && hover !== g.id, title: `Do ${g.from} para o ${g.to}: ${g.n + g.back} de ${known.total} partidas` })), [saved, a, step, top8, hover, known])
  const top = () => document.getElementById('conteudo')?.scrollTo({ top: 0, behavior: 'smooth' })
  const best = target ? bestFlights(target, map.data.extentCm) : [], fast = best.filter(x => x.jump.kind !== 'longe'), reach = a && b ? reachable(map.data.pins, a, b, map.data.extentCm) : []
  const cities = [...map.data.pins].sort((x, y) => x.name.localeCompare(y.name))
  const ends = a && b ? routeEnds(a, b) : null
  const marks = useMemo<Mark[]>(() => [...layers.marks,
    ...(a && !b ? [{ id: 'a', ...a, kind: 'aviao', label: '', title: 'Rota do avião' } as Mark] : []),
    ...(target ? [{ id: 'alvo', ...target, kind: 'alvo', label: '', title: target.name ?? 'Destino' } as Mark] : []),
    ...(jump ? [{ id: 'sair', ...jump.exit, kind: 'sair', label: 'Saia aqui', title: 'Ponto de saída' } as Mark] : [])], [layers.marks, a, b, target, jump])
  const where = target && (target.name ?? (() => { const n = near(target); return n && n.d < 1500 ? `seu ponto, perto de ${n.n.name}` : 'seu ponto' })())
  const mark = jump && jump.kind !== 'borda' ? near(jump.exit) : null, passing = mark && mark.n.name !== target?.name && mark.d < 900 ? mark.n.name : null
  const ask = step === 'destino' ? tracks.length && !target ? 'Clique em uma rota ou no lugar onde quer pousar.' : 'Clique no mapa onde você quer pousar.' : step === 'entrada' ? 'Clique em um ponto por onde o avião passa primeiro.' : step === 'saida' ? 'Agora clique em outro ponto, na direção em que ele voa.' : null
  const small = map.data.extentCm < 400000
  return <><PageHead title="Drops">{areaById('drops')!.purpose}</PageHead>
    <div className="barra-mapa"><select aria-label="Mapa" value={slug} onChange={e => change(e.target.value)}>{maps.map(x => <option key={x.id} value={x.data.slug}>{x.title}</option>)}</select><LayerChips layers={layers} /><MineChip mine={mine} />{known.groups.length > 0 && <label className="chave"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /><span>Mostrar rotas salvas</span></label>}</div>
    <div className="voo"><label>Quero cair em<select value={target?.name && cities.some(c => c.name === target.name) ? target.name : ''} onChange={e => { const c = cities.find(x => x.name === e.target.value); if (c) goTo(c); else { setTarget(null); setStep('destino') } }}><option value="">{target && !cities.some(c => c.name === target.name) ? 'Ponto marcado no mapa' : 'Escolha a cidade'}</option>{cities.map(c => <option key={c.name}>{c.name}</option>)}</select></label>
      <label>O avião vai<select value={flight?.dir ?? ''} onChange={e => e.target.value === '' ? fly(null) : side(+e.target.value, flight?.side ?? 'centro')}><option value="">{real ? 'Rota de partidas reais' : a && b && !flight ? 'Rota desenhada por você' : 'Escolha a direção'}</option>{FLIGHTS.filter(f => f.side === 'centro').map(f => <option key={f.dir} value={f.dir}>{f.arrow} {f.way}</option>)}</select></label>
      <label>Passando<select disabled={!flight} value={flight?.side ?? 'centro'} onChange={e => side(flight!.dir, e.target.value as Side)}>{(flight ? FLIGHTS.filter(f => f.dir === flight.dir) : FLIGHTS.slice(0, 1)).map(f => <option key={f.side} value={f.side}>{f.by}</option>)}</select></label></div>
    <MapViewer map={map} own={{ marks: mine.show ? mine.marks : [], routes: mine.show ? mine.routes : [], sel: null, busy: true }} onOwnMark={id => { const k = mine.marks.find(x => x.id === id); if (k) pick(k, k.name || undefined) }} focus={null} marks={marks} tracks={tracks} onTrack={id => { const g = top8.find(x => x.id === id); if (g) use(g, false) }} line={ends} ring={target ? { ...target, radiusM: [EXIT_MIN, EXIT_MAX] } : null} link={jump && target ? [jump.exit, target] : null}
      onPick={p => pick(p)} onMark={k => { if (step === 'destino' || !step) pick(k, k.title); else pick(k) }}>
      {ask && <p className="pedido">{ask}</p>}
      {jump && <p className={'veredito ' + jump.kind}>{jump.kind === 'ideal' ? <>Saia do avião a <b>{m(jump.distance)}</b> {target!.name ? 'de' : 'do'} {where}{passing && <>, ao passar por {passing}</>}. Aponte direto para lá e segure Shift nos últimos 100 a 150 m.</>
        : jump.kind === 'borda' ? <>O destino fica logo na entrada do mapa. Saia assim que puder: serão <b>{m(jump.distance)}</b> até {target!.name ? '' : 'o '}{where}.</>
        : <>A rota passa, no mínimo, a <b>{m(jump.closest)}</b> {target!.name ? 'de' : 'do'} {where}. O salto rápido não serve aqui. Saia no ponto marcado e plane, ou caia perto de uma estrada e siga de carro.</>}</p>}
    </MapViewer>
    <section className="plano"><div>
      <h2>Planeje o salto</h2>
      <p className="acoes"><button className="btn" aria-pressed={step === 'destino'} onClick={() => setStep('destino')}>{target ? 'Mudar destino' : 'Marcar destino'}</button>
        <button className="btn" aria-pressed={step === 'entrada' || step === 'saida'} onClick={() => { setFlight(null); setReal(null); setA(null); setB(null); setStep('entrada') }}>{a && b ? 'Desenhar outra rota' : 'Desenhar a rota do avião'}</button>
        {target && <button className="btn" onClick={() => { act(window.atlas.saveMark({ id: `${Date.now().toString(36)}-salto`, map: slug, kind: 'pouso', x: target.x, y: target.y, name: target.name ?? 'Pouso', note: '', at: new Date().toISOString() })); toast('Pouso guardado nas suas marcas.') }}>Guardar destino no mapa</button>}
        {(target || a) && <button className="btn" onClick={() => change(slug)}>Limpar</button>}</p>
      <p className="legenda">O anel marca 700 a 750 m, a faixa que um jogador achou mais rápida em mais de 30 saltos.{small && ' Ele mediu em mapas grandes; neste, pode mudar.'} <button className="link" onClick={() => go('academia/aula/cair-mais-rapido')}>Ver a técnica completa</button></p>
      <section className="rotas-boas salvas"><h3>Rotas que se repetiram em {map.title}</h3>
        {here.some(r => r.me) && here.some(r => !r.me) && <p className="onde">{([['todas', 'Todas as partidas'], ['minha', 'Só as minhas']] as const).map(([k, n]) => <button key={k} className="chip" aria-pressed={who === k} onClick={() => { setWho(k); if (real) leave() }}>{n}</button>)}</p>}
        {known.groups.length ? <><p className="legenda">De {plural(known.total, 'partida', 'partidas')} com rota. {known.single > 0 && `${known.single === 1 ? 'Uma rota apareceu' : `${known.single} rotas apareceram`} uma vez só e não ${known.single === 1 ? 'entra' : 'entram'} no desenho.`} Mostra o que já aconteceu, não qual será a próxima.</p>
          <ol onMouseLeave={() => setHover(null)}>{top8.flatMap(g => [false, true].filter(back => !back || g.back).map(back => { const p = back ? { a: g.b, b: g.a } : g, j = target && planJump(target, p.a, p.b, map.data.extentCm), id = `${g.id}${back ? '<' : '>'}`, [from, to] = back ? [g.to, g.from] : [g.from, g.to]
            return <li key={id}><button aria-pressed={real === id} onMouseEnter={() => setHover(g.id)} onFocus={() => setHover(g.id)} onBlur={() => setHover(null)} onClick={() => { use(g, back); top() }}><b>{back ? g.back : g.n}</b><span>Do {from} para o {to}{back && ', no sentido contrário'}<small>{j ? j.kind === 'longe' ? `Passa a ${m(j.closest)} do destino` : 'Serve para o salto rápido' : `${back ? g.back : g.n} de ${known.total} partidas`}</small></span></button></li> }))}</ol>
          {real && <p className="acoes"><button className="btn" onClick={leave}>Ver todas no mapa</button></p>}</>
          : <p className="vazio">{known.total ? `Ainda não há rota repetida em ${plural(known.total, 'partida', 'partidas')}. Importe mais para o padrão aparecer, se ele existir.` : 'Importe partidas terminadas para ver por onde o avião já passou neste mapa.'}</p>}
        <button className="link" onClick={() => go('competitivo/importar')}>Importar partidas</button></section>
      {target && <section className="rotas-boas"><h3>Rotas prontas para {where}</h3><p className="legenda">{fast.length ? `${fast.length} de ${best.length} permitem o salto rápido. A primeira da lista é a que solta você mais cedo.` : 'Nenhuma rota pronta passa perto o bastante para o salto rápido. Estas são as mais próximas.'}</p>
        <ol>{(fast.length ? fast : best).slice(0, 6).map(({ f, jump: j, flown }) => <li key={f.id}><button aria-pressed={flight?.id === f.id} onClick={() => { fly(f); top() }}><b aria-hidden>{f.arrow}</b><span>Vai {f.way}, {f.by}<small>{j.kind === 'longe' ? `Passa a ${m(j.closest)}` : flown < 50 ? 'Saia assim que entrar no mapa' : `Saia depois de ${m(flown)} de voo sobre o mapa`}</small></span></button></li>)}</ol></section>}
      {a && b && <section className="rotas-boas"><h3>Onde esta rota deixa você rápido</h3>{reach.length ? <><p className="legenda">Na ordem em que o avião passa. Os primeiros são os que você alcança mais cedo.</p><p className="onde">{reach.map(({ place }) => <button key={place.name} className="chip" aria-pressed={target?.name === place.name} onClick={() => { goTo(place); top() }}>{place.name}</button>)}</p></> : <p className="vazio">Nenhum lugar com nome fica a até 725 m desta linha.</p>}</section>}
      <p className="legenda">As rotas prontas são exemplos do Atlas, não rotas publicadas pela KRAFTON. Só as que se repetiram vêm de partidas reais. No jogo a linha muda a cada partida: escolha a mais parecida com a que aparece no seu mapa, ou desenhe a sua.</p></div>
      <div>{layers.active.length === 0 && <p className="vazio">Ligue uma camada acima do mapa para ver os locais.</p>}{layers.active.map(s => <SpotList key={s.id} s={s} onPick={p => { setTarget(p); setStep(a && b ? null : 'entrada') }} />)}
        {!layers.all.length && <p className="vazio">Ainda não há camadas com fonte para {map.title}.</p>}</div></section>
    <h2 className="sub">Aprenda a cair</h2><EntryRows items={['aula/cair-mais-rapido', 'aula/pulos-estrategicos'].map(i => byId.get(i)).filter((e): e is Entry => !!e)} meta={e => e.summary} />
    <Related title="Depois do pouso" ids={['guia/pouso-e-loot', 'guia/mochila']} /><Pending area={areaById('drops')!} /></>
}
export function SpotList({ s, onPick, link = true }: { s: Entry<SpotsData>; onPick: (p: Pt & { name: string }) => void; link?: boolean }) {
  const dots = s.data.points.filter(p => p.level === 3).length
  return <section className={'locais k-' + s.data.kind}><h3>{LAYERS[s.data.kind]} <Status e={s} /></h3>
    <ol>{s.data.points.map((p, i) => p.level !== 3 && <li key={i} className={p.level === 2 ? 'possivel' : ''}><button onClick={() => onPick(p)}><b>{i + 1}</b><span>{p.name}{p.note && <small>{p.note}</small>}</span>{p.score !== undefined && <em title="Área construída, comparada com a maior do mapa">{p.score}</em>}{p.tag && <em>{p.tag}</em>}</button></li>)}</ol>
    {dots > 0 && <p className="legenda">Mais {dots} lugares possíveis aparecem só no mapa, como pontos menores.</p>}
    {link && <button className="link" onClick={() => go(entryPath(s))}>Fonte e limites destes dados</button>}</section>
}
