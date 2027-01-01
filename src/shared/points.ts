/** Tabela oficial do PUBG Esports (SUPER 6.0.3, seção 10). Do 9º ao 16º não há pontos de colocação. */
export const PLACE_POINTS = [10, 6, 5, 4, 3, 2, 1, 1]
export const LOBBY = 16
export interface Game { place: number; kills: number }
export const placePoints = (place: number) => PLACE_POINTS[place - 1] ?? 0
export const gamePoints = (g: Game) => placePoints(g.place) + g.kills
export const totals = (games: Game[]) => ({ place: games.reduce((s, g) => s + placePoints(g.place), 0), kills: games.reduce((s, g) => s + g.kills, 0), total: games.reduce((s, g) => s + gamePoints(g), 0) })

export type Criterion = 'total' | 'colocacao' | 'ultima' | 'ultimo-lugar' | 'dano'
/** Ordem oficial de desempate. `lead` positivo: a primeira equipe está na frente. O dano não é conhecido aqui, então sobra como último critério. */
export function compareTeams(a: Game[], b: Game[]): { lead: number; by: Criterion } {
  const A = totals(a), B = totals(b), x = a.at(-1), y = b.at(-1)
  if (A.total !== B.total) return { lead: A.total - B.total, by: 'total' }
  if (A.place !== B.place) return { lead: A.place - B.place, by: 'colocacao' }
  if (x && y && gamePoints(x) !== gamePoints(y)) return { lead: gamePoints(x) - gamePoints(y), by: 'ultima' }
  if (x && y && x.place !== y.place) return { lead: y.place - x.place, by: 'ultimo-lugar' }
  return { lead: 0, by: 'dano' }
}
