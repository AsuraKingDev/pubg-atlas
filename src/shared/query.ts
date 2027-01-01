/** Transforma uma pergunta em grupos de termos: cada grupo reúne um termo e seus sinônimos. */
const STOP = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas por para pra com sem e ou que qual quais como onde quando quem ' +
  'eu me meu minha voce devo deve posso pode fazer faz ser sao esta estao tem ter existe ficam fica encontrar achar usar utilizar jogar melhor melhores ' +
  'mais bom boa bons boas seria sobre ao aos se the of in jogo pubg').split(' '))

const SYNONYMS: string[][] = [
  ['recoil', 'recuo', 'estabilidade', 'spray'],
  ['veiculo', 'carro', 'transporte', 'moto'],
  ['morteiro', 'mortar'],
  ['planador', 'glider'],
  ['posto', 'gasolina', 'combustivel', 'abastecer'],
  ['treino', 'treinar', 'exercício', 'praticar'],
  ['cercado', 'cercada', 'preso', 'fugir', 'fuga'],
  ['clutch', '1v2', '1v3', '1v4', 'desvantagem'],
  ['complexo', 'compound'],
  ['tunel', 'bunker'],
  ['sniper', 'precisao', 'ferrolho'],
  ['escopeta', 'shotgun', 'doze'],
  ['fuzil', 'rifle', 'assalto'],
  ['granada', 'arremessavel', 'grenade'],
  ['fumaca', 'smoke'],
  ['pouso', 'pousar', 'drop', 'saltar', 'cair'],
  ['rotacao', 'rotacoes', 'rotacionar', 'rotation'],
  ['zona', 'circulo', 'zone'],
  ['ranqueada', 'ranked', 'rank'],
  ['equipe', 'time', 'squad', 'esquadrao'],
  ['secreta', 'secreto', 'secret', 'esconderijo'],
  ['besta', 'crossbow', 'balestra'],
  ['atualizacao', 'patch', 'update', 'novidade'],
  ['treino', 'treinar', 'praticar', 'exercicio'],
  ['ttk', 'stk', 'derrubar', 'matar'],
  ['comparar', 'comparador', 'versus', 'vs'],
  ['loadout', 'build', 'montagem'],
  ['probabilidade', 'chance', 'porcentagem', 'taxa'],
  ['longa', 'longo', 'longe'],
  ['curta', 'perto', 'proximo', 'cqb'],
]
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const stem = (w: string) => w.length < 4 ? w : w.replace(/oes$/, 'o').replace(/ais$/, 'a').replace(/s$/, '')

export function queryGroups(q: string): string[][] {
  const words = normalize(q).split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w))
  const groups = words.map(stem).map(w => {
    const syn = SYNONYMS.find(g => g.some(s => s === w || stem(s) === w))
    return syn ? [w, ...syn.filter(s => s !== w)] : [w]
  })
  const seen = new Set<string>()
  return groups.filter(g => { const k = [...g].sort().join(); return !seen.has(k) && seen.add(k) }).slice(0, 10)
}
/** Expressão FTS5 de um grupo. Só recebe [a-z0-9], então não há como injetar sintaxe. */
export const ftsGroup = (g: string[]) => g.map(w => w.length >= 3 ? `"${w}"*` : `"${w}"`).join(' OR ')
