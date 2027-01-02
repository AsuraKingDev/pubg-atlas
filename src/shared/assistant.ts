import { vehicleStat } from './vehicle'
import type { AttachmentData, Block, Entry, EvidenceStatus, GuideData, MapData, Rotation, SpotsData, ThrowableData, UpdateData, VehicleData, WeaponData } from './types'
import { AREAS } from './areas'
import { flight, shoot, type Aim, type Ballistics, type HitZone } from './ballistics'
import { DEFAULT_CHOICE, kitGuns, recommendKit } from './kit'
import { PLACE_POINTS, placePoints } from './points'
import { normalize, queryGroups } from './query'
import { currentRotation } from './rotation'

/** O que cada trecho da resposta é: fato publicado, dado da comunidade, recomendação, conta do Atlas ou informação antiga. */
export type Nature = 'fato' | 'dado' | 'recomendacao' | 'conta' | 'historico'
export type Detail = 'simples' | 'tecnica'
export interface Piece { nature: Nature; title: string; text?: string; items?: string[]; ordered?: boolean; table?: { cols: string[]; rows: string[][] }; note?: string; why?: string; example?: string; from: string }
export interface Shortcut { label: string; path: string }
export type Intent = 'ajuda' | 'loot' | 'mudancas' | 'pontos' | 'zona' | 'comparar' | 'tiros' | 'encaixes' | 'recuo' | 'arma' | 'peca' | 'melhor-arma' | 'mochila' | 'veiculo' | 'melhor-veiculo' | 'granada' | 'local' | 'pontos-mapa' | 'rotacao' | 'mapa' | 'calendario' | 'busca'
export interface Context { intent: Intent; text: string; weapons: string[]; parts: string[]; throwables: string[]; vehicles: string[]; map: string | null; place: string | null; m: number | null; range: Range | null; cls: string | null }
export interface Answer {
  found: boolean; topic: string; lead: string; pieces: Piece[]
  /** O que a base não sabe responder sobre a pergunta. */
  missing: string[]
  warnings: string[]
  /** Fichas usadas, na ordem em que aparecem. */
  used: string[]
  open: Shortcut[]; follow: string[]; ctx: Context
}
export interface Knowledge {
  entries: Entry[]; ballistics: Ballistics | null; rotation: Rotation | null; region: string; now: Date
  /** Notas oficiais que a verificação achou e a base ainda não tem: ficha -> versões. */
  unread?: Map<string, string[]>
}
type Range = 'perto' | 'media' | 'longa'
const RANGE: Record<Range, { m: number; name: string; cls: string[] }> = {
  perto: { m: 15, name: 'curta distância', cls: ['smg', 'ar', 'sg'] }, media: { m: 100, name: 'média distância', cls: ['ar', 'dmr'] }, longa: { m: 300, name: 'longa distância', cls: ['dmr', 'sr'] },
}
const ALIAS: Record<string, string[]> = {
  'arma/m416': ['m4', 'm4a1'], 'arma/beryl-m762': ['beryl', 'm762'], 'arma/scar-l': ['scar'], 'arma/aug-a3': ['aug'], 'arma/g36c': ['g36'], 'arma/qbz95': ['qbz'], 'arma/famas-g2': ['famas'], 'arma/mk47-mutant': ['mk47', 'mutant'], 'arma/ace32': ['ace', 'ace 32'], 'arma/akm': ['ak', 'ak47', 'ak 47'], 'arma/m16a4': ['m16'],
  'arma/mini14': ['mini', 'mini 14'], 'arma/mk12': ['mk 12'], 'arma/mk14': ['mk 14'], 'arma/dragunov': ['svd'], 'arma/tommy-gun': ['tommy', 'thompson'], 'arma/ump45': ['ump'], 'arma/micro-uzi': ['uzi'], 'arma/mp5k': ['mp5'], 'arma/kar98k': ['kar98', 'kar', 'kar 98'], 'arma/win94': ['winchester', 'win'], 'arma/lynx-amr': ['lynx', 'amr'],
  'arma/s12k': ['s12'], 'arma/s1897': ['s18', '1897'], 'arma/s686': ['686'], 'arma/sawed-off': ['cano serrado'], 'arma/deagle': ['desert eagle'], 'arma/crossbow': ['besta', 'balestra'], 'arma/pan': ['frigideira', 'panela'], 'arma/crowbar': ['pe de cabra'], 'arma/machete': ['facao'], 'arma/sickle': ['foice'], 'arma/pickaxe': ['picareta'],
  'arma/frag-grenade': ['frag', 'granada de fragmentacao'], 'arma/smoke-grenade': ['smoke', 'fumaca', 'granada de fumaca'], 'arma/stun-grenade': ['stun', 'flash', 'atordoante', 'flashbang'], 'arma/molotov-cocktail': ['molotov', 'coquetel molotov'], 'arma/sticky-bomb': ['sticky', 'bomba adesiva'], 'arma/bz-grenade': ['bz', 'granada de zona azul'],
  'acessorio/compensator': ['compensador', 'comp'], 'acessorio/flash-hider': ['quebra chamas', 'quebra chama'], 'acessorio/suppressor': ['supressor', 'silenciador'], 'acessorio/muzzle-brake': ['freio de boca'], 'acessorio/choke': ['estrangulador'], 'acessorio/duckbill': ['bico de pato'], 'acessorio/vertical-foregrip': ['punho vertical', 'empunhadura vertical', 'vertical grip', 'grip vertical'],
  'acessorio/half-grip': ['meia empunhadura', 'half'], 'acessorio/tilted-grip': ['empunhadura inclinada', 'punho inclinado', 'tilted'], 'acessorio/thumb-grip': ['empunhadura de polegar', 'thumb'], 'acessorio/lightweight-grip': ['empunhadura leve', 'light grip', 'punho leve'], 'acessorio/laser-sight': ['laser'], 'acessorio/red-dot-sight': ['red dot', 'ponto vermelho'], 'acessorio/holographic-sight': ['holografica', 'holo'], 'acessorio/hybrid-scope': ['mira hibrida', 'hybrid'],
  'acessorio/2x-scope': ['2x'], 'acessorio/3x-scope': ['3x'], 'acessorio/4x-scope': ['4x'], 'acessorio/6x-scope': ['6x'], 'acessorio/8x-scope': ['8x'], 'acessorio/15x-scope': ['15x'], 'acessorio/extended-mag': ['carregador estendido', 'pente estendido'], 'acessorio/quickdraw-mag': ['carregador rapido', 'pente rapido'], 'acessorio/tactical-stock': ['coronha tatica'], 'acessorio/heavy-stock': ['coronha pesada'], 'acessorio/cheek-pad': ['cheek pad', 'apoio de bochecha'], 'acessorio/bullet-loops': ['porta municao', 'cartucheira'], 'acessorio/folding-stock': ['coronha dobravel'],
  'veiculo/pillar': ['pillar'], 'veiculo/brdm-2': ['brdm'], 'veiculo/coupe-rb': ['coupe'], 'veiculo/motor-glider': ['planador'], 'veiculo/pony-coupe': ['pony'], 'veiculo/motorbike': ['moto'], 'veiculo/mountain-bike': ['bicicleta'],
}
const PLACES: Record<string, string> = { 'base militar': 'Sosnovka Military Base', 'military base': 'Sosnovka Military Base', 'military': 'Sosnovka Military Base', 'escola': 'School', 'prisao': 'Prison', 'yasnaya': 'Yasnaya Polyana', 'georgo': 'Georgopol', 'abrigo': 'Shelter', 'ruinas': 'Ruins', 'pedreira': 'Quarry', 'fazenda': 'Farm', 'campo militar': 'Campo Militar', 'boot camp': 'Bootcamp', 'castelo': 'Castle', 'jadena': 'Jadena City', 'hacienda': 'Hacienda del Patrón', 'leones': 'Los Leones', 'paradise': 'Paradise Resort', 'cosmodromo': 'Cosmodrome', 'aeroporto': 'Airport' }
const CLS: [RegExp, string, string][] = [[/\b(submetralhadoras?|smgs?)\b/, 'smg', 'submetralhadora'], [/\b(fuzil|fuzis|rifles? de assalto|ars?)\b/, 'ar', 'fuzil de assalto'], [/\bdmrs?\b/, 'dmr', 'DMR'], [/\b(snipers?|ferrolho|srs?)\b/, 'sr', 'sniper'], [/\b(escopetas?|shotguns?|doze)\b/, 'sg', 'escopeta'], [/\b(lmgs?|metralhadoras?)\b/, 'lmg', 'metralhadora leve'], [/\bpistolas?\b/, 'pistol', 'pistola']]
const LAYERS: [RegExp, string[], string][] = [[/\b(carros?|veiculos?|motos?|garagens?|garagem)\b/, ['carros', 'planadores'], 'veículos'], [/\b(postos?|gasolina|combustivel|abastecer)\b/, ['postos'], 'postos'], [/\b(salas?|secret[ao]s?|chaves?|esconderijos?|bunkers?|tunel|tuneis)\b/, ['salas', 'tuneis'], 'locais secretos'], [/\b(barcos?|lanchas?)\b/, ['barcos'], 'barcos'], [/\b(planador(es)?|glider)\b/, ['planadores'], 'planadores']]
/** Palavras de pergunta que não dizem o assunto. */
const FILLER = new Set('quero preciso gostaria saber explica explique funciona funcionam diga serve servem significa vale pena quanto quantos quantas quanta poderia pode melhore melhorar ajuda favor dica dicas entao assim tipo coisa jeito forma maneira isso esse essa este esta dele dela agora hoje sempre nunca muito muita pouco mesmo durante enquanto antes depois ainda tambem porque deveria consigo conseguir faco bem ate entre cada todo toda todos todas estou estava vou ir vai sei sabe falar fala fale atlas dois duas tres quatro cinco tre seja sendo consegue preciso precisa necessario algum alguma alguns algumas outro outra outros outras ele ela eles elas nos voces seu sua seus suas quer'.split(' '))
const HELP = ['Qual é a melhor estratégia para pousar em Pochinki?', 'Como sair de uma região cercada por três squads?', 'Qual arma devo utilizar para médio alcance?', 'Como fazer uma rotação segura em Miramar?', 'Qual é a melhor posição para jogar o último círculo?', 'Como estruturar uma equipe competitiva?']
export const EXAMPLES: { name: string; items: string[] }[] = [
  { name: 'Partida', items: HELP.slice(0, 5) },
  { name: 'Armas', items: ['Quantos tiros de AKM para derrubar com colete 2 a 100 m?', 'M416 ou Beryl?', 'Quais acessórios colocar na SLR?', 'Como controlar o recuo da Beryl?'] },
  { name: 'Mapas e veículos', items: ['Quais mapas estão disponíveis esta semana?', 'Onde achar carro em Rondo?', 'Qual o veículo mais rápido de Erangel?', 'Quanto dura a fase 3 da ranqueada?'] },
  { name: 'Equipe e jogo', items: [HELP[5], 'Quantos pontos valem o 3º lugar e 4 abates?', 'O que mudou na atualização 44.1?', 'Qual a chance de achar uma AWM?'] },
]

const pt = (n: number, d = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 })
const far = (m: number) => m < 950 ? `${Math.round(m / 50) * 50 || 50} m` : `${pt(m / 1000, 1)} km`
const join = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
const shots = (n: number) => `${n} ${n === 1 ? 'tiro' : 'tiros'}`
const secs = (s: number | null) => s === null ? 'sem cadência publicada' : s === 0 ? 'um tiro' : `${pt(s, 2)} s`
const flat = (s: string) => ` ${normalize(s).replace(/[^a-z0-9]+/g, ' ').trim()} `

// ---------- Busca nos textos ----------
interface Doc { e: Entry; title: Set<string>; keys: Set<string>; intro: Set<string>; body: Set<string>; blocks: Set<string>[] }
interface Index { docs: Doc[]; vocab: string[]; df: Map<string, number>; names: [string, string][]; places: { flat: string; name: string; map: string }[] }
const cache = new WeakMap<Entry[], Index>()
const words = (s: string) => new Set(normalize(s).split(/[^a-z0-9]+/).filter(Boolean))
const blockText = (b: Block) => b.t === 'p' ? b.text : b.t === 'note' ? `${b.title} ${b.text}` : b.t === 'quiz' ? b.q : b.t === 'table' ? `${b.title} ${b.cols.join(' ')} ${b.rows.flat().join(' ')}` : `${b.title} ${b.items.join(' ')}`
function indexOf(entries: Entry[]): Index {
  const old = cache.get(entries); if (old) return old
  const df = new Map<string, number>()
  const docs = entries.map(e => {
    const blocks = e.body.map(b => words(blockText(b))), roles = (e.data as GuideData).roles
    const d: Doc = { e, title: words(e.title), keys: words(e.keywords.join(' ')), intro: words(`${e.subtitle} ${e.summary}`), blocks, body: new Set([...blocks.flatMap(b => [...b]), ...(roles ? words(JSON.stringify(roles)) : [])]) }
    for (const w of new Set([...d.title, ...d.keys, ...d.intro, ...d.body])) df.set(w, (df.get(w) ?? 0) + 1)
    return d
  })
  const names: [string, string][] = []
  for (const e of entries) if (['weapon', 'throwable', 'attachment', 'vehicle', 'map'].includes(e.type) && e.id !== 'arma/mortar') for (const n of [e.title, ...(ALIAS[e.id] ?? [])]) names.push([flat(n), e.id])
  names.sort((a, b) => b[0].length - a[0].length)
  const places = (entries.filter(e => e.type === 'map') as Entry<MapData>[]).flatMap(e => e.data.pins.map(p => ({ flat: flat(p.name), name: p.name, map: e.data.slug })))
  const ix = { docs, vocab: [...df.keys()], df, names, places }
  cache.set(entries, ix); return ix
}
interface Term { ask: string; match: Set<string>; idf: number }
function terms(ix: Index, q: string): Term[] {
  const raw = normalize(q).split(/[^a-z0-9]+/)
  return queryGroups(q).filter(g => !FILLER.has(g[0]) && !/^\d$/.test(g[0])).map(g => {
    const match = new Set(ix.vocab.filter(v => g.some(w => { const n = normalize(w); return v === n || (n.length >= 4 && v.startsWith(n)) })))
    const n = Math.max(0, ...[...match].map(w => ix.df.get(w)!))
    return { ask: raw.find(w => w.startsWith(g[0].slice(0, Math.max(3, g[0].length - 1)))) ?? g[0], match, idf: Math.log(1 + ix.docs.length / (1 + n)) }
  }).filter(t => !FILLER.has(t.ask))
}
const hit = (t: Term, s: Set<string>) => { for (const w of t.match) if (s.has(w)) return true; return false }
const KIND: Partial<Record<Entry['type'], number>> = { guide: 1.25, lesson: 1, update: .75, drill: .6, spots: .8, weapon: .8, attachment: .9 }
function rank(ix: Index, ts: Term[]) {
  const all = ts.reduce((s, t) => s + t.idf, 0) || 1
  return ix.docs.map(d => {
    let score = 0, cover = 0, strong = 0
    for (const t of ts) {
      const w = hit(t, d.title) ? 4 : hit(t, d.keys) ? 3 : hit(t, d.intro) ? 2 : hit(t, d.body) ? 1 : 0
      score += w * t.idf; if (w) cover += t.idf; if (w >= 2) strong += t.idf
    }
    return { d, score: score * (KIND[d.e.type] ?? 1) * (1 + .2 / d.title.size), cover: cover / all, strong: strong / all }
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score)
}

// ---------- Entender a pergunta ----------
function understand(ix: Index, q: string) {
  let t = flat(q)
  const ids: string[] = []
  let text = t
  for (const [name, id] of ix.names) if (text.includes(name)) { ids.push(id); text = text.replaceAll(name, '  ') }
  const at = (id: string) => Math.min(...ix.names.filter(n => n[1] === id && t.includes(n[0])).map(n => t.indexOf(n[0])))
  const of = (p: string, type?: string) => [...new Set(ids)].filter(i => i.startsWith(p) && (!type || ix.docs.find(d => d.e.id === i)!.e.type === type)).sort((a, b) => at(a) - at(b))
  let map: string | null = of('mapa/')[0]?.slice(5) ?? null, place: string | null = null
  const alias = Object.keys(PLACES).sort((a, b) => b.length - a.length).find(a => text.includes(` ${a} `))
  const spots = ix.places.filter(p => text.includes(p.flat) || (alias && p.name === PLACES[alias])).sort((a, b) => b.flat.length - a.flat.length)
  const spot = spots.find(p => p.map === map) ?? (map ? undefined : spots[0])
  if (spot) { place = spot.name; map = spot.map }
  const dist = /\b(\d{1,4}) ?(m|metros?)\b/.exec(t), range: Range | null = /\b(perto|curt[ao]|proxim[ao]|cqb|dentro de casa)\b/.test(t) ? 'perto' : /\b(medi[ao]s?)\b/.test(t) ? 'media' : /\b(long[ao]s?|longe|distante)\b/.test(t) ? 'longa' : null
  const num = (r: RegExp) => { const m = r.exec(t); return m ? Number(m[1]) : null }
  return { t, weapons: of('arma/', 'weapon'), throwables: of('arma/', 'throwable'), parts: of('acessorio/'), vehicles: of('veiculo/'), map: map as string | null, place: place as string | null, elsewhere: place ? [...new Set(spots.filter(p => p.name === place && p.map !== map).map(p => p.map))] : [],
    m: dist ? Math.min(1000, Number(dist[1])) : null, range, cls: CLS.find(c => c[0].test(t))?.[1] ?? null, vest: num(/\bcolete (?:nivel |n |de nivel )?(\d)\b/), helmet: num(/\bcapacete (?:nivel |n |de nivel )?(\d)\b/), phase: num(/\bfase (\d)\b/), bare: /\bsem colete\b/.test(t) }
}
type Read = ReturnType<typeof understand>
function intentOf(r: Read): Intent | null {
  const t = r.t, has = (x: RegExp) => x.test(t), guns = r.weapons.length
  if (has(/^ (oi|ola|ajuda|help|bom dia|boa tarde|boa noite) $/) || has(/\b(o que voce (faz|sabe)|como (te )?uso (voce|o assistente)|posso (te )?perguntar)\b/)) return 'ajuda'
  if (has(/\b(chances?|probabilidades?|porcentage(m|ns)|taxas?|drop rate)\b/) && !r.parts.length && has(/\b(loot|achar|encontrar|cair|vir|spawn|itens?|armas?|nascer|aparecer|caixa|airdrop|drop)\b/) || guns && has(/\b(chances?|probabilidades?|taxa)\b/)) return 'loot'
  if (has(/\b(mudou|mudaram|mudancas?|novidades?|patch|notas? da|nerf\w*|buff\w*)\b/) || has(/\b(atualizacao|update) (\d\d) \d\b/) || has(/\bultima atualizacao\b/)) return 'mudancas'
  if (has(/\bpontos?\b/) && has(/\b(lugar|abates?|kills?|colocacao|vitoria|top)\b/) && !r.map) return 'pontos'
  if (r.phase || has(/\b(zona|circulo|gas)\b/) && has(/\b(quanto tempo|tempos?|dura(cao)?|demora|segundos|minutos|dano)\b/)) return 'zona'
  if (has(/\b(mapas?)\b/) && has(/\b(semana|ranqueada|rotacao de mapas|disponiveis|calendario|hoje|jogar agora)\b/) && !r.map) return 'calendario'
  const pack = has(/\b(mochila|quant[ao]s (balas|granadas|bandagens|municoes|kits|energeticos|analgesicos)|quanta municao|o que levar)\b/) && !has(/\b(nivel|derrubar|matar)\b/)
  if (pack) return 'mochila'
  if (guns && has(/\bcomo (mirar|acertar)\b/)) return 'busca'
  if (guns >= 2) return 'comparar'
  if (guns && has(/\b(acessorios?|pecas?|attachments?|encaix\w*|equipar|montar|colocar|punho|empunhadura|mira|coronha|carregador)\b/)) return 'encaixes'
  if (guns && has(/\b(recuo|recoil|controlar|spray|segurar)\b/)) return 'recuo'
  if (guns && (r.m || r.vest || r.range && !has(/\b(como|mirar|acertar|treinar)\b/) || has(/\b(tiros?|balas? para|derrubar|matar|dano|ttk|stk|hits?)\b/))) return 'tiros'
  if (!r.parts.length && has(/\bmiras?\b/) && has(/\b(qual|quais|melhor(es)?|que)\b/) && !has(/\b(treinar|treino|sensibilidade)\b/)) return 'peca'
  if (guns) return 'arma'
  if (r.parts.length) return 'peca'
  if (has(/\b(armas?|fuzil|fuzis|snipers?|smgs?|dmrs?|escopetas?|submetralhadoras?|lmgs?|metralhadoras?|pistolas?)\b/) && (has(/\b(qual|quais|melhor(es)?|usar|utilizar|escolher|forte)\b/)) && (r.range || r.m || r.cls || has(/\bmelhor(es)?\b/))) return 'melhor-arma'
  const layer = LAYERS.find(l => l[0].test(t))
  if (r.vehicles.length && !(r.map && layer && has(/\b(onde|achar|encontrar)\b/))) return 'veiculo'
  if (has(/\b(carros?|veiculos?|motos?|barcos?)\b/) && has(/\b(rapid[oa]s?|velo(z|zes|cidade)|resistentes?|vida|lugares|aguenta|melhor(es)?|cabe|squad)\b/)) return 'melhor-veiculo'
  if (r.throwables.length) return 'granada'
  if (r.place && !layer) return 'local'
  if (r.map) return layer ? 'pontos-mapa' : has(/\b(rota(cao|coes|cionar|s)?|atravessar|chegar|andar|movimentar)\b/) ? 'rotacao' : has(/\b(pousar|pouso|cair|drop|loot\w*|lote\w*|saltar|pular|rico|melhor lugar)\b/) ? 'local' : 'mapa'
  return null
}

// ---------- Montar a resposta ----------
const ADVICE = /^(recomenda|como (reagir|entrar|usar|decidir)|antes|quando (usar|pensar|não ir|pegar)|para |o que fazer|regras que|regras simples|se |escolh|corrigir|em squad|onde ele|ao )/i
export function natureOf(e: Entry, b?: Block): Nature {
  const own = b && 'status' in b ? b.status : undefined, st: EvidenceStatus = own ?? e.evidence.status
  const advice = !!b && ((e.type === 'lesson' && st !== 'oficial') || e.type === 'drill' || ['estrategias', 'combate'].includes(e.area) || (e.data as GuideData).group === 'equipe' || b.t === 'exercise' || (b.t === 'steps' && st !== 'oficial' && (e.data as GuideData).group !== 'campeonatos') || ('title' in b && ADVICE.test(b.title)))
  if (advice && own !== 'oficial') return 'recomendacao'
  return st === 'oficial' || st === 'testado' ? 'fato' : st === 'estimativa' ? 'conta' : st === 'historico' ? 'historico' : 'dado'
}
function pieceOf(e: Entry, b: Block): Piece | null {
  const nature = natureOf(e, b), from = e.id
  if (b.t === 'quiz') return null
  if (b.t === 'p') return { nature, title: '', text: b.text, from }
  if (b.t === 'note') return { nature, title: b.title, text: b.text, from }
  if (b.t === 'table') return { nature, title: b.title, table: { cols: b.cols, rows: b.rows }, note: b.note, why: b.why, from }
  return { nature, title: b.title, items: b.items, ordered: b.t !== 'list', why: b.why, from }
}
/** Pergunta de treino da própria ficha, já respondida. */
const caseOf = (e: Entry) => { const q = e.body.find(b => b.t === 'quiz') as Extract<Block, { t: 'quiz' }> | undefined; return q && `${q.q} ${q.options[q.answer]}. ${q.why}` }

export function answer(k: Knowledge, question: string, detail: Detail, prev?: Context | null): Answer {
  const ix = indexOf(k.entries), byId = new Map(k.entries.map(e => [e.id, e])), tech = detail === 'tecnica'
  const get = <D = any>(id: string) => byId.get(id) as Entry<D> | undefined
  const now = understand(ix, question)
  // "E em Miramar?", "e a 200 m?": completa com o que foi perguntado antes.
  const own = intentOf(now), short = now.t.trim().split(' ').length <= 6
  const follow = !!prev && short && /^ (e|mas e|e se|mas) /.test(now.t)
  const r: Read = { ...now }
  if (follow) {
    if (!r.weapons.length && !r.parts.length && !r.throwables.length && !r.vehicles.length) { r.weapons = prev.weapons; r.parts = prev.parts; r.throwables = prev.throwables; r.vehicles = prev.vehicles }
    if (!r.map) { r.map = prev.map; r.place = prev.place }
    if (r.m === null && !r.range) { r.m = prev.m; r.range = prev.range }
    r.cls ??= prev.cls
  }
  const generic: Intent[] = ['arma', 'mapa', 'peca', 'veiculo', 'granada']
  let intent: Intent = follow && (!own || generic.includes(own)) ? prev.intent : own ?? 'busca'
  if (follow && prev.intent === 'busca' && own) intent = own
  if (intent === 'local' && follow && r.map !== prev.map && !now.place) r.place = null
  const text = follow && intent === 'busca' ? `${prev.text} ${question}` : question
  const ctx: Context = { intent, text, weapons: r.weapons, parts: r.parts, throwables: r.throwables, vehicles: r.vehicles, map: r.map, place: r.place, m: r.m, range: r.range, cls: r.cls }

  const a: Answer = { found: true, topic: '', lead: '', pieces: [], missing: [], warnings: [], used: [], open: [], follow: [], ctx }
  const use = (...ids: string[]) => ids.forEach(i => { if (byId.has(i) && !a.used.includes(i)) a.used.push(i) })
  const add = (p: Piece | null | undefined) => { if (p) { a.pieces.push(p); use(p.from) } }
  const link = (label: string, path: string) => { if (!a.open.some(o => o.path === path)) a.open.push({ label, path }) }
  const page = (e: Entry | undefined, label = e?.title ?? '') => { if (e) link(label, `${e.area}/${e.id}`) }
  /** Copia um bloco da base pelo título, com o motivo gravado nele e, se pedido, o caso prático da mesma ficha. */
  const quote = (id: string, title: string, example = false) => { const e = get(id), b = e?.body.find(x => 'title' in x && x.title === title); if (e && b) add({ ...pieceOf(e, b)!, example: example ? caseOf(e) : undefined }) }
  const mapOf = (slug: string | null) => slug ? get<MapData>('mapa/' + slug) : undefined
  const guns = k.ballistics?.guns ?? {}
  const aim = (zone: HitZone, m: number): Aim => ({ zone, m, vest: r.bare ? 0 : Math.min(3, r.vest ?? 2), helmet: Math.min(3, r.helmet ?? 2) })
  const SIM = 'guia/comparador'
  const armor = () => r.bare ? 'sem colete' : `colete ${aim('tronco', 0).vest}`
  const assume = (m: number) => { const l: string[] = []; if (!r.m && !r.range) l.push(`${m} m`); if (!r.vest && !r.bare) l.push('colete 2'); if (!r.helmet) l.push('capacete 2'); return l.length ? ` Você não disse tudo, então usei ${join(l)}.` : '' }

  const HANDLERS: Partial<Record<Intent, () => void>> = {
    ajuda() {
      a.topic = 'O que dá para perguntar'
      a.lead = `Respondo com o que está gravado no Atlas: ${k.entries.length} fichas, todas com fonte e data. Funciona sem internet. Quando a base não tem a resposta, eu digo.`
      a.follow = HELP
    },
    loot() {
      a.topic = 'Chance de loot'; const w = get<WeaponData>(r.weapons[0])
      a.lead = `Não dá para dizer${w ? ` a chance de achar ${w.title}` : ''}. A KRAFTON não publica essas taxas, e o Atlas não inventa número.`
      const g = get('guia/amostra-de-loot'); if (g) add({ nature: 'recomendacao', title: 'O que dá para fazer', text: 'Conte onde você achou o item em várias partidas. A Calculadora de loot transforma a contagem em chance, com margem de erro.', why: g.body.map(b => b.t === 'note' ? b.text : '').find(Boolean), from: g.id })
      if (tech) quote('guia/amostra-de-loot', 'Como contar direito')
      const fama = get<SpotsData>(`fama/${r.map ?? 'erangel'}`); if (fama) add({ nature: 'dado', title: `Lugares com fama de loot em ${mapOf(fama.data.map)!.title}`, items: fama.data.points.slice(0, tech ? 9 : 4).map(p => `${p.name}: ${p.note}`), note: 'Opinião de guias, não medição.', from: fama.id })
      a.missing.push('Taxas oficiais de loot, por item e por lugar.'); page(g, 'Abrir a Calculadora de loot')
    },
    mudancas() {
      const ups = k.entries.filter(e => e.type === 'update') as Entry<UpdateData>[], v = /\b(\d\d) (\d)\b/.exec(r.t), ids = [...r.weapons, ...r.vehicles, ...r.throwables, ...r.parts, ...(r.map ? ['mapa/' + r.map] : [])]
      if (v) {
        const u = ups.find(x => x.data.version === `${v[1]}.${v[2]}`)
        if (!u) { a.found = false; a.topic = `Atualização ${v[1]}.${v[2]}`; a.lead = `A base não tem as notas da ${v[1]}.${v[2]}. Ela cobre: ${join(ups.map(x => x.data.version))}.`; link('Verificar atualizações', 'atualizacoes'); return }
        a.topic = u.title; a.lead = `${u.summary} Chegou ao PC em ${date(u.data.releasedAt)}.`; u.body.slice(0, tech ? 9 : 3).forEach(b => add(pieceOf(u, b))); page(u); return
      }
      if (ids.length) {
        const e = get(ids[0])!, l = ups.filter(u => u.data.affects.includes(e.id))
        a.topic = `O que mudou: ${e.title}`
        a.lead = l.length ? `${e.title} aparece em ${l.length === 1 ? 'uma atualização' : `${l.length} atualizações`} de 2026 cadastradas aqui.` : `Nenhuma das atualizações cadastradas (${join(ups.map(u => u.data.version))}) registra mudança em ${e.title}.`
        l.forEach(u => add({ nature: 'fato', title: `${u.title}, ${date(u.data.releasedAt)}`, text: u.data.affectsWhy[e.id], from: u.id })); use(e.id); page(e)
        if (!l.length) { ups.slice(0, 1).forEach(u => use(u.id)); a.missing.push('Mudanças anteriores à 42.1 não estão resumidas aqui.') }
        return
      }
      const last = [...ups].sort((x, y) => y.data.releasedAt.localeCompare(x.data.releasedAt))
      a.topic = 'O que mudou no jogo'; a.lead = `A última atualização cadastrada é a ${last[0].data.version}, de ${date(last[0].data.releasedAt)}. ${last[0].summary}`
      last[0].body.slice(0, tech ? 9 : 2).forEach(b => add(pieceOf(last[0], b)))
      add({ nature: 'fato', title: 'Antes dela', items: last.slice(1, tech ? 6 : 4).map(u => `${u.data.version}: ${u.summary}`), from: last[1].id })
      link('Ver todas e verificar se há outra', 'atualizacoes'); a.follow = last.slice(1, 3).map(u => `O que mudou na atualização ${u.data.version}?`)
    },
    pontos() {
      const p = /\b(\d{1,2}) ?(o|º)? (lugar|colocad\w*)/.exec(r.t), top = /\b(vitoria|primeiro|venc\w+)\b/.test(r.t) ? 1 : p ? Number(p[1]) : null, kl = /\b(\d{1,2}) (abates?|kills?)\b/.exec(r.t), n = kl ? Number(kl[1]) : 0
      a.topic = 'Pontuação do competitivo'
      a.lead = top ? `O ${top}º lugar vale ${placePoints(top)} ${placePoints(top) === 1 ? 'ponto' : 'pontos'}${n ? `. Com ${n} ${n === 1 ? 'abate' : 'abates'}, a partida soma ${placePoints(top) + n}` : ', mais 1 por abate'}.` : 'Cada abate vale 1 ponto, e do 1º ao 8º lugar há pontos de colocação.'
      add({ nature: 'fato', title: 'Pontos por lugar', table: { cols: ['Lugar', 'Pontos'], rows: PLACE_POINTS.map((x, i) => [`${i + 1}º`, String(x)]) }, note: 'Do 9º lugar em diante, só os abates contam.', from: 'guia/pontuacao' })
      if (tech) quote('guia/pontuacao', 'Empatou? A ordem oficial'); page(get('guia/pontuacao'), 'Abrir a calculadora de pontos')
      a.lead += ' Torneios de comunidade podem usar outra tabela.'
    },
    zona() {
      const g = get<GuideData>('guia/zona-azul'), z = g?.data.zones; if (!g || !z) return search()
      const both = Object.entries(z), rk = /\b(ranqueada|ranked|rank|esports|competitiv\w+|campeonato)\b/.test(r.t), nm = /\bnormal\b/.test(r.t), modes = both.filter(([id]) => rk ? id !== 'normal' : nm ? id === 'normal' : true)
      a.topic = 'Tempos da zona azul'
      const say = (m: typeof both[0][1], p: number) => { const x = m.phases[p - 1]; return x ? `${m.name}: espera de ${x[0]} s e ${x[1]} s fechando` : '' }
      const p = r.phase && r.phase >= 1 && r.phase <= 9 ? r.phase : null
      a.lead = p ? `Fase ${p}. ${modes.map(([, m]) => say(m, p)).join('. ')}.` : `A primeira espera começa depois de ${modes[0][1].delay} segundos de partida. ${modes.map(([, m]) => `${m.name}: a fase 1 espera ${m.phases[0][0]} s e fecha em ${m.phases[0][1]} s`).join('. ')}.`
      const hurt = /\bdano\b/.test(r.t), dps = get('guia/dano-e-previsao')?.body.find(b => b.t === 'table') as Extract<Block, { t: 'table' }> | undefined
      if (hurt && dps && !nm) a.lead = p ? `Fase ${p}, na ranqueada e nos campeonatos: ${dps.rows[p - 1][1]} de dano por segundo, segundo o regulamento.` : 'O dano salta da fase 3 para a 4: de 1 para 3 por segundo, no regulamento da ranqueada e dos campeonatos.'
      if (tech || !p && !hurt) for (const [, m] of modes) add({ nature: 'fato', title: m.name, table: { cols: ['Fase', 'Espera', 'Fecha em'], rows: m.phases.map(([w, s], i) => [String(i + 1), `${w} s`, `${s} s`]) }, from: g.id })
      else use(g.id)
      quote(g.id, 'Como o dano funciona desde a 42.1')
      if (hurt || tech) quote('guia/dano-e-previsao', 'Dano da zona por fase')
      a.lead += ' Vale para mapas de 8 × 8 km.'; a.missing.push('Dano por fase na partida normal: a KRAFTON não publicou depois da 42.1.'); page(g); link('Simular a zona no mapa', 'ferramentas/guia/simulador-de-zona')
    },
    comparar() {
      const l = r.weapons.map(i => get<WeaponData>(i)!).slice(0, 4), m = r.m ?? (r.range ? RANGE[r.range].m : 50), b = k.ballistics
      a.topic = l.map(w => w.title).join(' ou ')
      const ok = l.filter(w => b && guns[w.id])
      if (!b || ok.length < 2) { a.lead = 'Só dá para comparar pelos índices do site oficial, porque a base não tem o dano por distância de todas elas.'; l.filter(w => w.data.stats).forEach(w => add({ nature: 'fato', title: w.title, text: `Dano ${w.data.stats!.damage}, cadência ${w.data.stats!.rateOfFire}, estabilidade ${w.data.stats!.stability} e alcance ${w.data.stats!.range}, em índices de 0 a 100.`, from: w.id })); a.missing.push(`Dano por distância de ${join(l.filter(w => !guns[w.id]).map(w => w.title))}.`); return }
      const s = ok.map(w => ({ w, g: guns[w.id], body: shoot(b, guns[w.id], aim('tronco', m)), head: shoot(b, guns[w.id], aim('cabeca', m)) }))
      const quick = [...s].filter(x => x.body.ttk !== null).sort((x, y) => x.body.ttk! - y.body.ttk!), calm = [...s].filter(x => x.g.recoil).sort((x, y) => x.g.recoil!.v + x.g.recoil!.h - y.g.recoil!.v - y.g.recoil!.h)
      const same = quick.length > 1 && quick[0].body.ttk === quick[1].body.ttk
      a.lead = `A ${m} m, ${same ? `${join(quick.filter(x => x.body.ttk === quick[0].body.ttk).map(x => x.w.title))} empatam no tempo para derrubar (${secs(quick[0].body.ttk)})` : quick.length ? `${quick[0].w.title} derruba antes: ${secs(quick[0].body.ttk)} no tronco com ${armor()}` : 'a base não tem a cadência delas'}. ${calm.length > 1 ? (sum(calm[0].g) === sum(calm[1].g) ? 'O recuo delas é parecido.' : `${calm[0].w.title} tem o menor recuo.`) : ''}${assume(m)}`
      add({ nature: 'conta', title: `Lado a lado a ${m} m`, table: { cols: ['', ...s.map(x => x.w.title)], rows: [
        ['Tiros no tronco', ...s.map(x => String(x.body.hits))], ['Tempo no tronco', ...s.map(x => secs(x.body.ttk))], ['Tiros na cabeça', ...s.map(x => String(x.head.hits))],
        ['Recuo vertical e horizontal', ...s.map(x => x.g.recoil ? `${pt(x.g.recoil.v, 1)} e ${pt(x.g.recoil.h, 1)}` : 'sem dado')],
        ...(tech ? [['Dano por tiro no tronco', ...s.map(x => pt(x.body.damage, 1))], ['Tempo da bala até o alvo', ...s.map(x => { const f = flight(x.g, m); return f === null ? 'sem dado' : `${pt(f, 2)} s` })], ['Carregador', ...s.map(x => String(x.g.mag ?? '?'))], ['Recarga', ...s.map(x => `${pt(x.g.reload, 1)} s`)], ['Munição', ...s.map(x => x.w.data.ammo ?? '?')]] : []) ] }, note: 'Todos os tiros acertando, sem contar recuo nem desgaste do colete.', from: SIM })
      if (quick.length && calm.length > 1 && !same && ok.every(w => (guns[w.id].mag ?? 0) >= 20) && quick[0] !== calm[0]) add({ nature: 'recomendacao', title: 'Como escolher', text: `Fique com ${calm[0].w.title} se a sua rajada ainda espalha. Vá de ${quick[0].w.title} quando os tiros já ficam no peito.`, why: `A diferença no tempo é de ${pt((calm[0].body.ttk ?? 0) - quick[0].body.ttk!, 2)} s se nada errar. Um tiro perdido custa ${secs(quick[0].g.rpm ? 60 / quick[0].g.rpm : null)}.`, from: SIM })
      l.forEach(w => use(w.id)); if (ok.length < l.length) a.missing.push(`Dano por distância de ${join(l.filter(w => !guns[w.id]).map(w => w.title))}.`)
      page(get(SIM), 'Abrir o Comparador'); a.follow = [`E a ${m >= 200 ? 30 : 200} m?`]
    },
    tiros() {
      const w = get<WeaponData>(r.weapons[0])!, b = k.ballistics, g = guns[w.id], m = r.m ?? (r.range ? RANGE[r.range].m : 50)
      a.topic = `Dano: ${w.title}`; use(w.id); page(w)
      if (!b || !g) { a.found = !!w.data.stats; a.lead = `A base não tem o dano de ${w.title} por distância.${w.data.stats ? ` O índice oficial de dano é ${w.data.stats.damage}, em uma escala de 0 a 100 que só serve para comparar armas.` : ''}`; a.missing.push(`Dano de ${w.title} por distância.`); return }
      const t = shoot(b, g, aim('tronco', m)), hd = shoot(b, g, aim('cabeca', m))
      if (!isFinite(t.hits)) { a.lead = `${w.title} não causa dano a ${m} m, pelos dados que a base tem.`; use(SIM); return }
      a.lead = `${w.title} a ${m} m: ${t.hits} ${t.hits === 1 ? 'tiro' : 'tiros'} no tronco com ${armor()}${t.ttk ? `, em ${secs(t.ttk)}` : ''}. Na cabeça, ${hd.hits}.${assume(m)}`
      const zones: [HitZone, string][] = [['cabeca', 'Cabeça'], ['peito', 'Peito alto'], ['tronco', 'Tronco'], ['membro', 'Braço ou coxa']]
      add({ nature: 'conta', title: `Por parte do corpo, a ${m} m`, table: { cols: ['Onde', 'Dano por tiro', 'Tiros', 'Tempo'], rows: zones.map(([z, n]) => { const x = shoot(b, g, aim(z, m)); return [n, pt(x.damage, 1), String(x.hits), secs(x.ttk)] }) }, note: 'Vida cheia, todos os tiros acertando, sem desgaste do colete.', from: SIM })
      if (tech) add({ nature: 'conta', title: 'No tronco, por distância', table: { cols: ['Distância', 'Dano por tiro', 'Tiros', 'Tempo'], rows: [10, 50, 100, 200, 300].map(d => { const x = shoot(b, g, aim('tronco', d)); return [`${d} m`, pt(x.damage, 1), isFinite(x.hits) ? String(x.hits) : '0', secs(x.ttk)] }) }, from: SIM })
      page(get(SIM), 'Abrir o Comparador'); a.follow = [`E a ${m >= 200 ? 30 : 200} m?`, `Como controlar o recuo da ${w.title}?`]
    },
    encaixes() {
      const w = get<WeaponData>(r.weapons[0])!, parts = (k.entries.filter(e => e.type === 'attachment') as Entry<AttachmentData>[]).filter(p => p.data.variants.some(v => v.weapons.includes(w.id)))
      a.topic = `Acessórios: ${w.title}`; use(w.id); page(w); link('Montar no Montador de loadout', 'ferramentas/guia/loadout')
      if (!parts.length) { a.lead = `O site oficial não lista acessórios para ${w.title}.`; a.missing.push(`Acessórios de ${w.title}.`); return }
      const slots: [string, string][] = [['muzzle', 'Boca do cano'], ['grip', 'Empunhadura'], ['sight', 'Mira'], ['magazine', 'Carregador'], ['stock', 'Coronha']], open = slots.filter(([s]) => parts.some(p => p.data.slot === s)), shut = slots.filter(([s]) => !parts.some(p => p.data.slot === s))
      a.lead = `${w.title} aceita ${join(open.map(s => s[1].toLowerCase()))}.${shut.length ? ` Não tem encaixe de ${join(shut.map(s => s[1].toLowerCase()))}.` : ''}`
      const asked = /\b(punho|empunhadura|grip)\b/.test(r.t) ? 'grip' : /\bmira\b/.test(r.t) ? 'sight' : /\bcoronha\b/.test(r.t) ? 'stock' : /\bcarregador\b/.test(r.t) ? 'magazine' : null
      const show = asked && open.some(o => o[0] === asked) ? open.filter(o => o[0] === asked) : open
      add({ nature: 'fato', title: 'O que entra nela', table: { cols: ['Encaixe', 'Peças'], rows: show.map(([s, n]) => [n, parts.filter(p => p.data.slot === s).map(p => p.title).join(', ')]) }, from: w.id })
      const g = guns[w.id]?.recoil, side = g && g.h > g.v * .9, best = (s: string, f: (p: Entry<AttachmentData>) => number) => parts.filter(p => p.data.slot === s).map(p => ({ p, n: f(p) })).filter(x => x.n > 0).sort((x, y) => y.n - x.n)[0]?.p
      const pct = (p: Entry<AttachmentData>, x: string) => p.data.effects.filter(e => e.k === x).reduce((n, e) => n + e.pct, 0)
      const grip = best('grip', p => side ? pct(p, 'h') * 2 + pct(p, 'v') : pct(p, 'v') + pct(p, 'h') * .5)
      if (grip && (!asked || asked === 'grip')) add({ nature: 'recomendacao', title: `Empunhadura para começar: ${grip.title}`, text: `Indicada para: ${grip.data.best}.`, why: `${grip.data.effects.filter(e => 'vh'.includes(e.k)).map(e => `${e.name.toLowerCase()} ${e.pct}% melhor`).join(' e ')}${g ? `, e ${w.title} tem recuo vertical ${pt(g.v, 1)} e horizontal ${pt(g.h, 1)}` : ''}.`.replace(/^./, c => c.toUpperCase()), from: grip.id })
      const roles = parts.filter(p => (p.data.slot !== 'sight' || asked === 'sight') && p !== grip && (!asked || p.data.slot === asked)); if (roles.length) add({ nature: 'recomendacao', title: 'Para que escolher cada uma', items: roles.map(p => `${p.title}: ${p.data.best}`), from: roles[0].id })
      if (tech) for (const p of parts.filter(p => p.data.effects.length && (!asked || p.data.slot === asked))) add({ nature: 'fato', title: p.title, items: p.data.effects.map(e => `${e.name}: ${e.pct > 0 ? '+' : ''}${e.pct}%`), from: p.id })
      const blank = parts.filter(p => !p.data.effects.length && ['muzzle', 'stock'].includes(p.data.slot)); if (blank.length && (!asked || asked === 'stock')) a.missing.push(`Porcentagens de ${join(blank.map(p => p.title))}: a KRAFTON não publica.`)
      a.follow = [`Como controlar o recuo da ${w.title}?`]
    },
    recuo() {
      const w = get<WeaponData>(r.weapons[0])!, g = guns[w.id]?.recoil
      a.topic = `Recuo: ${w.title}`; page(get('guia/recuo-por-arma'), 'Abrir a Central de recuo')
      if (g) {
        const mates = (k.entries.filter(e => e.type === 'weapon' && e.data.cls === w.data.cls) as Entry<WeaponData>[]).filter(e => guns[e.id]?.recoil).sort((x, y) => sum(guns[y.id]) - sum(guns[x.id])), n = mates.findIndex(e => e.id === w.id) + 1, side = g.h >= g.v
        a.lead = `${w.title} tem recuo vertical ${pt(g.v, 1)} e horizontal ${pt(g.h, 1)}. ${n === 1 ? 'É a que mais puxa' : n === mates.length ? 'É a que menos puxa' : `É a ${n}ª que mais puxa`} entre ${mates.length} da categoria ${w.data.clsShort}. ${side ? 'Ela puxa para os lados tanto quanto sobe, ou mais.' : 'Ela sobe mais do que puxa para os lados.'}`
        add({ nature: 'dado', title: 'Força do recuo na categoria', table: { cols: ['Arma', 'Vertical', 'Horizontal'], rows: (tech ? mates : mates.slice(Math.max(0, n - 2), n + 2)).map(e => [e.title, pt(guns[e.id].recoil!.v, 1), pt(guns[e.id].recoil!.h, 1)]) }, note: 'Números internos do jogo lidos por um site da comunidade. Servem para comparar.', from: 'guia/recuo-por-arma' })
      } else { a.lead = `A base não tem a força do recuo de ${w.title}. Estas são as formas de treinar que valem para qualquer arma.`; a.missing.push(`Recuo de ${w.title}.`) }
      quote('guia/recoil', 'O que ajuda de verdade'); quote('aula/controle-de-recoil', 'Escada de treino', true); if (tech) quote('guia/recoil', 'Como atirar em cada distância')
      a.missing.push('O desenho do recuo tiro a tiro: não há fonte atual que dê para conferir.'); use(w.id); a.follow = [`Quais acessórios colocar na ${w.title}?`]
    },
    arma() {
      const w = get<WeaponData>(r.weapons[0])!, g = guns[w.id], b = k.ballistics
      a.topic = w.title; a.lead = `${w.data.clsName}. ${w.summary}`; page(w)
      if (g && b) { const x = shoot(b, g, aim('tronco', 50)); add({ nature: 'dado', title: 'Em números', items: [`Dano base ${g.damage}${g.pellets > 1 ? `, com ${g.pellets} chumbos` : ''}`, ...(g.rpm ? [`${g.rpm} disparos por minuto`] : []), ...(g.mag ? [`Carregador de ${g.mag}, recarga em ${pt(g.reload, 1)} s`] : []), `${x.hits} tiros no tronco com colete 2 a 50 m${x.ttk ? `, em ${secs(x.ttk)}` : ''}`], note: 'Lidos por um site da comunidade na versão ' + b.version + '.', from: SIM }) }
      const s = w.data.stats; if (s) (tech || !g) ? add({ nature: 'fato', title: 'Índices do site oficial', items: [`Dano ${s.damage}`, `Cadência ${s.rateOfFire}`, `Velocidade da bala ${s.velocity}`, `Estabilidade ${s.stability}`, `Alcance ${s.range}`], note: 'De 0 a 100. Só servem para comparar armas.', from: w.id }) : use(w.id)
      w.body.map(x => pieceOf(w, x)).forEach(add); use(w.id); if (!g) a.missing.push(`Dano de ${w.title} por distância.`)
      a.missing.push('Onde ela nasce e com que chance: a KRAFTON não publica.'); a.follow = [`Quais acessórios colocar na ${w.title}?`, `Quantos tiros de ${w.title} a 100 m?`, `O que mudou na ${w.title}?`]
    },
    peca() {
      if (!r.parts.length) {
        const sights = (k.entries.filter(e => e.type === 'attachment' && e.data.slot === 'sight') as Entry<AttachmentData>[]), far = ['dmr', 'sr'].includes(r.cls ?? ''), near = ['smg', 'sg', 'pistol'].includes(r.cls ?? '')
        a.topic = 'Que mira usar'; a.lead = `Escolha pela distância em que você briga, não pela arma.${far ? ' DMR e sniper brigam longe, então uma mira de aumento médio ou alto costuma render mais.' : near ? ' Arma de perto pede mira sem aproximação.' : ''}`
        add({ nature: 'recomendacao', title: 'Para que serve cada mira', table: { cols: ['Mira', 'Aproximação', 'Indicada para'], rows: sights.map(e => [e.title, e.summary.replace(/\.$/, ''), e.data.best]) }, why: 'Aumento maior mostra melhor quem está longe, mas estreita a visão e demora mais para mirar.', from: sights[0].id }); link('Abrir Acessórios', 'acessorios'); return
      }
      const l = r.parts.map(i => get<AttachmentData>(i)!); a.topic = l.map(p => p.title).join(' ou ')
      a.lead = l.length === 1 ? `${l[0].summary} Indicada para: ${l[0].data.best}.` : `${l.map(p => `${p.title}: para ${p.data.best}`).join('. ')}.`
      for (const p of l) {
        if (p.data.effects.length) add({ nature: 'fato', title: l.length > 1 ? p.title : 'Quanto muda', items: p.data.effects.map(e => `${e.name}: ${e.pct > 0 ? '+' : ''}${e.pct}% (nota ${e.update})`), from: p.id })
        else { use(p.id); if (p.data.slot !== 'sight') a.missing.push(`Quanto ${p.title} muda em porcentagem: a KRAFTON não publica.`) }
        if (l.length === 1) add({ nature: 'fato', title: 'Em que armas entra', items: p.data.variants.map(v => `${v.name}: ${tech || v.weapons.length <= 8 ? v.weapons.map(i => get(i)?.title ?? i).join(', ') : `${v.weapons.length} armas`}`), from: p.id })
        page(p)
      }
    },
    'melhor-arma'() {
      const b = k.ballistics, usual: Range = r.cls === 'sr' || r.cls === 'dmr' ? 'longa' : r.cls === 'sg' || r.cls === 'smg' || r.cls === 'pistol' ? 'perto' : 'media', m = r.m ?? RANGE[r.range ?? usual].m, range: Range = r.range ?? (m <= 40 ? 'perto' : m <= 180 ? 'media' : 'longa'), bolt = r.cls === 'sr', cls = r.cls ? [r.cls] : RANGE[range].cls
      if (!b) return search()
      const l = (k.entries.filter(e => e.type === 'weapon' && cls.includes(e.data.cls) && guns[e.id]) as Entry<WeaponData>[]).map(w => ({ w, g: guns[w.id], s: shoot(b, guns[w.id], aim('tronco', m)), h: shoot(b, guns[w.id], aim('cabeca', m)) })).filter(x => isFinite(x.s.hits) && x.s.ttk !== null).sort((x, y) => (bolt ? x.h.hits - y.h.hits || x.s.hits - y.s.hits : 0) || x.s.ttk! - y.s.ttk! || x.s.hits - y.s.hits)
      if (!l.length) return search()
      const calm = l.filter(x => x.g.recoil && (x.g.mag ?? 0) >= (range === 'longa' ? 5 : 20) && x.s.ttk! <= l[0].s.ttk! * 1.5 + .001).sort((x, y) => sum(x.g) - sum(y.g))[0], top = l.slice(0, tech ? 10 : 5); if (calm && !top.includes(calm)) top.push(calm)
      const cn = CLS.find(c => c[1] === r.cls)?.[2]
      a.topic = `${cn ? cn.replace(/^./, c => c.toUpperCase()) : 'Arma'} para ${RANGE[range].name}`
      a.lead = `Não existe uma melhor para todo mundo. Pela conta a ${m} m com ${armor()}, ${top[0].w.title} ${bolt ? `sai na frente: ${top[0].h.hits === 1 ? 'um tiro' : shots(top[0].h.hits)} na cabeça ou ${top[0].s.hits} no tronco` : 'derruba mais rápido'}${calm && calm !== top[0] ? `, e ${calm.w.title} é a que menos puxa entre as que chegam perto disso` : ''}.`
      add({ nature: 'conta', title: bolt ? `Menos tiros a ${m} m` : `Quem derruba mais rápido a ${m} m`, table: { cols: ['Arma', 'Tronco', 'Tempo', 'Cabeça', 'Recuo V e H'], rows: top.map(x => [x.w.title, shots(x.s.hits), secs(x.s.ttk), `${x.h.hits}`, x.g.recoil ? `${pt(x.g.recoil.v, 1)} e ${pt(x.g.recoil.h, 1)}` : 'sem dado']) }, note: `Todos os tiros acertando.${cls.includes('sg') ? ' Para escopetas, com todos os chumbos no alvo, o que raramente acontece.' : ''} Arma de rajada ou tiro a tiro depende também do seu dedo. A base não diz quais só vêm em caixa de suprimentos.`, from: SIM })
      add({ nature: 'recomendacao', title: 'Como decidir', text: calm && calm !== top[0] ? `Comece por ${calm.w.title} e treine ${top[0].w.title} no Camp Jackal até a rajada ficar no peito.` : `Teste ${top[0].w.title} no Camp Jackal na distância em que você mais briga.`, why: 'A conta supõe que nada erra. No jogo, a arma que você controla acerta mais e costuma ganhar.', from: SIM })
      quote('guia/distancias', 'Escolher a dupla de armas'); if (tech) quote('guia/distancias', 'O que fazer em cada distância')
      page(get(SIM), 'Abrir o Comparador'); a.follow = [`${top[0].w.title} ou ${(calm && calm !== top[0] ? calm : top[1] ?? top[0]).w.title}?`, `Como controlar o recuo da ${top[0].w.title}?`]
    },
    mochila() {
      const g = get<GuideData>('guia/mochila'), d = g?.data.kit; if (!g || !d) return search()
      const all = kitGuns(k.entries.filter(e => e.type === 'weapon') as Entry<WeaponData>[], Object.keys(d.ammo)), cal = / 7 62 | 762 /.test(r.t) ? 'cal/7.62mm' : 'cal/5.56mm', want = r.weapons.map(i => all.find(x => x.id === i)).filter(x => !!x).slice(0, 2), pick = want.length ? want : [all.find(x => x.id === cal)!]
      const pk = /\bmochila (?:nivel |de nivel |n )?(\d)\b/.exec(r.t), pack = pk ? Math.min(3, Number(pk[1])) : 2, plan = recommendKit(d, pick, { ...DEFAULT_CHOICE, w1: pick[0].id, w2: pick[1]?.id ?? '', pack })
      a.topic = 'O que levar na mochila'; const ammo = plan.rows.filter(x => x.cat === 'municao')
      a.lead = `Com ${join(pick.map(x => x.name.replace(/^Q/, 'q')))} e mochila ${pack}: ${ammo.map(x => `${x.qty} ${x.pt} de ${x.name}`).join(' e ')}, e o resto dividido entre cura, energia e granadas.`
      add({ nature: 'conta', title: 'Sugestão do Atlas', table: { cols: ['Item', 'Quantidade'], rows: plan.rows.filter(x => x.qty > 0).map(x => [x.pt === x.name ? x.name : `${x.name} (${x.pt})`, String(x.qty)]) }, note: `Ocupa ${pt(plan.used, 1)} de ${plan.capacity}, com ${plan.reserve} livres. ${plan.notes.join(' ')}`.trim(), from: g.id })
      if (tech) quote(g.id, 'Como a sugestão é feita'); page(g, 'Ajustar na Mochila')
    },
    veiculo() {
      const l = r.vehicles.map(i => get<VehicleData>(i)!); a.topic = l.map(v => v.title).join(' ou ')
      const speed = (v: Entry<VehicleData>) => vehicleStat(v.data, 'speedLand') ?? vehicleStat(v.data, 'speedWater') ?? vehicleStat(v.data, 'speedAir')
      a.lead = l.length === 1 ? l[0].summary : `${l.map(v => `${v.title}: ${speed(v) ?? 'velocidade não informada'} e ${v.data.seats} lugares`).join('. ')}.`
      add({ nature: 'fato', title: 'Números de hoje', table: { cols: ['', ...l.map(v => v.title)], rows: [['Velocidade', ...l.map(v => speed(v) ?? 'não informada')], ['Vida', ...l.map(v => vehicleStat(v.data, 'health') ?? 'não informada')], ['Lugares', ...l.map(v => String(v.data.seats))], ['Mapas', ...l.map(v => v.data.allMaps ? 'Todos' : v.data.maps.map(m => mapOf(m)?.title ?? m).join(', '))]] }, from: l[0].id })
      changes(l.map(v => v.id)); l.forEach(v => { use(v.id); page(v) }); a.missing.push('Consumo de combustível: não há fonte que dê para conferir.')
    },
    'melhor-veiculo'() {
      const map = mapOf(r.map), by = /\b(resistentes?|vida|aguenta)\b/.test(r.t) ? 'health' : /\b(lugares|cabe|squad)\b/.test(r.t) ? 'seats' : 'speed', water = /\bbarcos?\b/.test(r.t)
      const l = (k.entries.filter(e => e.type === 'vehicle') as Entry<VehicleData>[]).filter(v => (!map || v.data.allMaps || v.data.maps.includes(map.data.slug)) && (water ? v.data.speedWater : v.data.speedLand)), sp = (v: Entry<VehicleData>) => (water ? v.data.speedWater : v.data.speedLand) ?? 0
      if (!l.length) return search()
      l.sort((x, y) => by === 'health' ? (y.data.health ?? 0) - (x.data.health ?? 0) : by === 'seats' ? y.data.seats - x.data.seats || sp(y) - sp(x) : sp(y) - sp(x))
      const w = l[0]; a.topic = `Veículos ${by === 'health' ? 'mais resistentes' : by === 'seats' ? 'com mais lugares' : 'mais rápidos'}${map ? ` em ${map.title}` : ''}`
      const sk = water ? 'speedWater' : 'speedLand'
      a.lead = `Pelos números oficiais, ${w.title}: ${by === 'health' ? `${vehicleStat(w.data, 'health')} de vida` : by === 'seats' ? `${w.data.seats} lugares` : vehicleStat(w.data, sk)}.`
      add({ nature: 'fato', title: 'Fichas e notas oficiais', table: { cols: ['Veículo', 'Velocidade', 'Vida', 'Lugares'], rows: l.slice(0, tech ? 12 : 5).map(v => [v.title, vehicleStat(v.data, sk)!, vehicleStat(v.data, 'health') ?? 'não informada', String(v.data.seats)]) }, from: w.id })
      if (by === 'health') changes(l.slice(0, 3).map(v => v.id))
      quote('guia/combate-veiculos', 'Sob tiro'); link('Abrir Veículos', 'veiculos'); if (map) a.follow = [`Onde achar carro em ${map.title}?`]
    },
    granada() {
      const e = get<ThrowableData>(r.throwables[0])!, d = e.data; a.topic = e.title; a.lead = `${e.id === 'arma/smoke-grenade' && / (dura|duracao|tempo|segundos) /.test(r.t) ? 'A base não tem a duração da nuvem confirmada. ' : ''}${e.summary}${/confirmado/.test(d.fuse) ? '' : ` Pavio: ${d.fuse}.`}`
      if (d.radius || d.kill) add({ nature: 'dado', title: 'Em números', items: [...(d.kill ? [`Mata até ${pt(d.kill, 1)} m`] : []), ...(d.radius ? [`Efeito até ${d.radius} m`] : []), ...(d.weight ? [`Ocupa ${d.weight} na mochila`] : [])], from: e.id })
      e.body.slice(0, tech ? 9 : 2).map(b => pieceOf(e, b)).forEach(add); use(e.id); page(e); const p = AREAS.find(x => x.id === 'granadas')?.pending[0]; if (p && e.id === 'arma/smoke-grenade') a.missing.push(`${p.title}: aguardando ${p.needs}.`)
      a.follow = ['Qual granada usar dentro de casa?']
    },
    local() {
      const map = mapOf(r.map)!, pin = r.place ? map.data.pins.find(p => p.name === r.place) : undefined, M = map.data.extentCm / 100, d = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y) * M
      const layer = (kind: string) => get<SpotsData>(`${kind}/${map.data.slug}`), built = layer('construcoes'), fama = layer('fama')
      const ask = /\b(pousar|pouso|cair|drop|saltar|pular|estrategia)\b/.test(r.t)
      if (!pin) {
        a.topic = `Pouso em ${map.title}`; a.lead = `A base compara lugares de ${map.title} por quantidade de construção${fama ? ' e pela fama entre jogadores' : ''}. Loot e disputa de verdade a KRAFTON não publica.`
        if (built) add({ nature: 'conta', title: 'Onde há mais construção', items: built.data.points.slice(0, tech ? 10 : 5).map(p => `${p.name}: índice ${p.score}`), note: 'Área de telhado na imagem oficial. O maior do mapa vale 100. Não mede itens.', from: built.id })
        if (fama) add({ nature: 'dado', title: 'Fama de loot', items: fama.data.points.slice(0, tech ? 9 : 4).map(p => `${p.name}: ${p.note}`), from: fama.id })
        if (!built && !fama) add({ nature: 'fato', title: 'Lugares do mapa', text: join(map.data.pins.map(p => p.name)) + '.', from: map.id })
      } else {
        const near = map.data.pins.filter(p => p !== pin).map(p => ({ p, m: d(p, pin) })).sort((x, y) => x.m - y.m).slice(0, 3), dx = pin.x - .5, dy = pin.y - .5
        const side = Math.hypot(dx, dy) < .13 ? 'perto do centro' : `a ${[Math.abs(dy) > .1 ? dy < 0 ? 'norte' : 'sul' : '', Math.abs(dx) > .1 ? dx < 0 ? 'oeste' : 'leste' : ''].filter(Boolean).join(' e ')} do centro`
        const area = built?.data.points.map((p, i) => ({ p, i, m: d(p, pin) })).filter(x => x.p.name.includes(pin.name) || x.m < 500).sort((x, y) => x.m - y.m)[0], known = fama?.data.points.find(p => p.name === pin.name)
        a.topic = `${pin.name}, ${map.title}`
        a.lead = `${ask ? `Não há um plano pronto só para ${pin.name}. Junto o que a base mede do lugar com o roteiro de pouso que serve para qualquer cidade. ` : ''}${pin.name} fica ${side} de ${map.title}${area ? ` e tem a ${area.i + 1}ª maior área construída que medimos no mapa` : ''}.`
        add({ nature: 'conta', title: 'O lugar', items: [`Vizinhos: ${near.map(n => `${n.p.name} a ${far(n.m)}`).join(', ')}`, ...(area ? [`Índice de construção ${area.p.score}, em que o lugar mais construído do mapa vale 100`] : [])], note: 'Distâncias em linha reta, medidas nas coordenadas oficiais.', from: area ? built!.id : map.id }); use(map.id)
        if (known) add({ nature: 'dado', title: 'Fama entre jogadores', text: known.note, from: fama!.id })
        const cars = layer('carros'), out: string[] = [], c = cars?.data.points.map(p => d(p, pin)).filter(m => m < 1200) ?? []
        if (cars) out.push(c.length ? `${c.length === 1 ? 'Um ponto' : `${c.length} pontos`} para procurar carro até 1,2 km; o mais perto a ${far(Math.min(...c))}` : 'Nenhum ponto de carro marcado até 1,2 km')
        for (const [kind, name] of [['salas', 'Sala secreta'], ['postos', 'Posto']] as const) { const s = layer(kind), n = s?.data.points.map(p => ({ p, m: d(p, pin) })).sort((x, y) => x.m - y.m)[0]; if (s && n && n.m < 2500) { out.push(`${name} mais perto a ${far(n.m)}${kind === 'salas' ? ': ' + n.p.name : ''}`); use(s.id) } }
        if (out.length && cars) add({ nature: 'dado', title: 'Saída e arredores', items: out, note: 'Pontos marcados por guias da comunidade, sem garantia.', from: cars.id })
        if (r.elsewhere.length) a.missing.push(`Também existe ${pin.name} em ${join(r.elsewhere.map(x => mapOf(x)!.title))}. Se era lá, diga o mapa.`)
      }
      if (ask || tech || !pin) { quote('guia/pouso-e-loot', 'No ar', true); quote('guia/pouso-e-loot', 'No chão'); if (tech) { quote('guia/pouso-e-loot', 'Desenhar a rota'); quote('aula/cair-mais-rapido', 'O salto, passo a passo', true) } }
      a.missing.push('Quantos jogadores pousam ali e a chance de cada item: a KRAFTON não publica.')
      page(map, `Abrir ${map.title}`); link('Planejar o salto em Drops', 'drops'); a.follow = [`Como fazer uma rotação segura em ${map.title}?`, `Onde achar carro em ${map.title}?`]
    },
    'pontos-mapa'() {
      const map = mapOf(r.map)!, [, kinds, name] = LAYERS.find(l => l[0].test(follow && !LAYERS.some(x => x[0].test(r.t)) ? flat(prev.text) : r.t)) ?? LAYERS[0], l = kinds.map(x => get<SpotsData>(`${x}/${map.data.slug}`)).filter(x => !!x)
      const pin = r.place ? map.data.pins.find(p => p.name === r.place) : undefined, M = map.data.extentCm / 100
      a.topic = `${name.replace(/^./, c => c.toUpperCase())} em ${pin ? `${pin.name}, ` : ''}${map.title}`; page(map, `Ver no mapa de ${map.title}`)
      ctx.text = text
      if (!l.length) { a.found = false; a.lead = `A base não tem ${name} marcados em ${map.title}. Falta uma fonte atual com as posições.`; use(map.id); a.missing.push(`Posições de ${name} em ${map.title}.`); return }
      a.lead = `${join(l.map(s => `${s.title}: ${s.subtitle}`))}. ${l[0].summary}`
      for (const s of l) { const pts = pin ? s.data.points.map(p => ({ p, m: Math.hypot(p.x - pin.x, p.y - pin.y) * M })).sort((x, y) => x.m - y.m).slice(0, 5).map(x => `${x.p.name}, a ${far(x.m)}`) : [...s.data.points].filter(p => p.level !== 3).sort((x, y) => (x.level ?? 0) - (y.level ?? 0)).slice(0, tech ? 20 : 8).map(p => p.name + (p.note ? `: ${p.note}` : '')); add({ nature: natureOf(s), title: s.title, items: pts, note: !pin && s.data.points.length > pts.length ? `Mostrando ${pts.length} de ${s.data.points.length}. O mapa tem todos.` : undefined, from: s.id }) }
      l.slice(0, 1).forEach(s => s.body.slice(0, tech ? 9 : 1).forEach(b => add(pieceOf(s, b))))
      if (kinds[0] === 'carros') a.missing.push('A chance de ter carro em cada ponto.')
    },
    rotacao() {
      const map = mapOf(r.map)!, open = /desert|abert|longa/.test(normalize(map.summary))
      a.topic = `Rotação em ${map.title}`; a.lead = `Não há rota pronta, porque ela depende de onde o círculo fecha. Em ${map.title}, ${open ? 'o terreno aberto pesa: escolha o caminho pela cobertura, mesmo que seja mais longo' : 'vale a ordem de sempre: destino com cobertura, caminho escondido e saída cedo'}.`
      add({ nature: 'fato', title: 'O mapa', text: `${map.summary} São ${map.subtitle}.`, from: map.id })
      quote('guia/rotacoes', 'Antes de sair', true); if (open) quote('guia/campo-e-montanha', 'Pego em campo aberto', true)
      if (map.data.slug === 'erangel') quote('guia/pontes-e-gargalos', 'Em Erangel')
      const c = get<SpotsData>('carros/' + map.data.slug), p = get<SpotsData>('postos/' + map.data.slug); if (c) add({ nature: 'dado', title: 'Para ir de carro', text: `A base marca ${c.subtitle} para procurar carro${p ? ` e ${p.data.points.length} postos` : ''} em ${map.title}.`, from: c.id })
      if (tech) { quote('guia/rotacoes', 'Que caminho pegar'); quote('guia/leitura-de-zona', 'Centro ou borda') }
      page(map, `Traçar a rota em ${map.title}`); link('Calcular o tempo em Rotas e distâncias', 'ferramentas/guia/mapa-de-trabalho'); a.follow = [`Onde achar carro em ${map.title}?`, 'Quanto dura a fase 2 da ranqueada?']
    },
    mapa() {
      const map = mapOf(r.map)!, s = map.data.slug, layers = (k.entries.filter(e => e.type === 'spots' && e.data.map === s)) as Entry<SpotsData>[], rot = k.rotation && currentRotation(k.rotation, k.region, k.now)
      a.topic = map.title; a.lead = `${map.summary} São ${map.subtitle}.`
      add({ nature: 'fato', title: 'Na partida', items: [k.rotation?.ranked.includes(s) ? `Está na ranqueada, com ${k.rotation.rankedShare}% de chance` : 'Não está na ranqueada', rot?.status === 'atual' ? rot.maps.includes(s) ? 'Está nos mapas da semana da sua região' : 'Fora dos mapas da semana da sua região' : 'Sem calendário vigente na base', `${map.data.pins.length} lugares com nome no mapa`], from: map.id })
      if (layers.length) add({ nature: 'dado', title: 'O que a base marca nele', items: layers.map(l => `${l.title}: ${l.subtitle}`), from: layers[0].id })
      const u = k.entries.filter(e => e.type === 'update' && e.data.affects.includes(map.id)); u.forEach(x => add({ nature: 'fato', title: x.title, text: x.data.affectsWhy[map.id], from: x.id }))
      page(map); a.follow = [`Onde pousar em ${map.title}?`, `Como fazer uma rotação segura em ${map.title}?`, `Onde achar carro em ${map.title}?`]
    },
    calendario() {
      const R = k.rotation, rot = R && currentRotation(R, k.region, k.now); if (!R || !rot) return search()
      const names = (l: string[]) => join(l.map(m => mapOf(m)?.title ?? m)), src = 'aula/rotacao-de-mapas'
      a.topic = 'Mapas em jogo'
      a.lead = /\branqueada\b/.test(r.t) ? `Na ranqueada: ${names(R.ranked)}, com ${R.rankedShare}% de chance cada.` : rot.status === 'atual' ? `Nesta semana, na sua região: ${names(rot.maps)}.` : rot.status === 'vencido' ? 'O calendário que a base tem já venceu. Não sei quais são os mapas desta semana.' : `A partir de ${date(rot.from.toISOString())}: ${names(rot.maps)}.`
      add({ nature: 'fato', title: 'Calendário da ' + R.update, items: [`Partida normal, semana ${rot.week}: ${names(rot.maps)}, até ${date(rot.until.toISOString())}`, `Ranqueada: ${names(R.ranked)}`], note: 'No PC, para a região escolhida em Configurações.', from: src })
      if (rot.status === 'vencido') a.missing.push(`O relatório de mapas seguinte ao da ${R.update}.`); if (tech) { const w = R.regions[k.region]; add({ nature: 'fato', title: 'Semana a semana', items: w.map((m, i) => `Desde ${date(R.starts[i])}: ${names(m)}`), from: src }) }
      link('Trocar a região no Painel', 'painel')
    },
  }
  const sum = (g: { recoil: { v: number; h: number } | null }) => (g.recoil?.v ?? 0) + (g.recoil?.h ?? 0)
  const date = (s: string) => new Date(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const told = new Set<string>()
  function changes(ids: string[]) {
    const ups = k.entries.filter(e => e.type === 'update') as Entry<UpdateData>[]
    for (const id of ids) { told.add(id); const e = get(id)!, u = ups.find(x => x.data.affects.includes(id) && e.evidence.sourceUpdatedAt && x.data.releasedAt > e.evidence.sourceUpdatedAt); if (u) add({ nature: 'fato', title: `${e.title} mudou na ${u.data.version}`, text: u.data.affectsWhy[id], from: u.id }) }
  }
  function search() {
    const ts = terms(ix, text), l = rank(ix, ts), top = l[0], typed = text.split(/[^\p{L}\p{N}]+/u), unknown = ts.filter(t => !t.match.size).map(t => typed.find(w => normalize(w) === t.ask) ?? t.ask)
    ctx.intent = 'busca'
    const wait = AREAS.flatMap(x => x.pending.map(p => ({ p, n: ts.filter(t => t.match.size && [...words(`${p.title} ${p.keywords ?? ''}`)].some(w => t.match.has(w) || w === t.ask)).length }))).filter(x => ts.length > 1 ? x.n >= 2 : x.n === 1 && ts.length === 1 && x.p.title.length > 0).sort((x, y) => y.n - x.n)[0]
    if (!ts.length || !top || top.cover < (unknown.length ? .5 : .45) || top.strong < .34) {
      a.found = false; a.topic = 'Não encontrei na base'
      a.lead = !ts.length ? 'Não entendi o assunto. Diga a arma, o mapa ou a situação.' : `A base não tem dados suficientes para responder isso.${unknown.length ? ` Nada nela cita ${join(unknown.map(u => `"${u}"`))}.` : ''} Prefiro dizer isso a chutar.`
      if (wait) a.missing.push(`${wait.p.title}: ${wait.p.needs ? `aguardando ${wait.p.needs}` : 'em desenvolvimento'}.`)
      l.filter(x => x.strong > .15).slice(0, 3).forEach(x => page(x.d.e)); a.follow = HELP.slice(0, 3); return
    }
    const show = (d: Doc, n: number) => {
      const bl = d.e.body.map((b, i) => ({ b, i, n: ts.filter(t => hit(t, d.blocks[i])).reduce((s, t) => s + t.idf, 0) + (b.t === 'steps' ? .6 : 0) + (i === 0 ? .5 : 0) })).filter(x => x.b.t !== 'quiz')
      const pick = [...bl].sort((x, y) => y.n - x.n || x.i - y.i).slice(0, n).sort((x, y) => x.i - y.i); let example = caseOf(d.e)
      for (const { b } of pick) { const p = pieceOf(d.e, b)!; if (p.nature === 'recomendacao' && example) { p.example = example; example = undefined } add(p) }
      const roles = (d.e.data as GuideData).roles; if (roles) add({ nature: natureOf(d.e), title: 'As funções', table: { cols: ['Função', 'O que faz', 'Onde fica'], rows: roles.map(x => [`${x.name} (${x.en})`, tech ? x.does.join('; ') : x.does[0], x.place]) }, from: d.e.id })
    }
    const e = top.d.e; a.topic = e.title; a.lead = e.summary; use(e.id); show(top.d, tech ? 9 : 2); page(e)
    const next = l.slice(1).filter(x => x.d.e.id !== e.id && x.strong >= .5 && x.score >= top.score * .6)
    if (tech && next[0]) show(next[0].d, 2); else if (!a.pieces.length && next[0]) show(next[0].d, 1)
    next.slice(0, 3).forEach(x => page(x.d.e))
    if (unknown.length) a.missing.push(`Nada na base cita ${join(unknown.map(u => `"${u}"`))}. A resposta trata do assunto em geral.`)
    if (wait) a.missing.push(`${wait.p.title}: ${wait.p.needs ? `aguardando ${wait.p.needs}` : 'em desenvolvimento'}.`)
  }
  ;(HANDLERS[intent] ?? search)()
  for (const id of a.used) { const e = get(id)!; for (const w of told.has(id) ? [] : e.review.slice(0, 1)) a.warnings.push(`${e.title}: ${w}`); for (const v of k.unread?.get(id) ?? []) a.warnings.push(`${e.title}: a nota da ${v} cita este item, e a base ainda não a tem.`) }
  a.warnings = [...new Set(a.warnings)].slice(0, tech ? 4 : 2); a.missing = [...new Set(a.missing)].slice(0, 5); a.open = a.open.slice(0, 5)
  return a
}
