import type { ZoneMode } from './types'
import type { Pt } from './drop'

/** Vem do guia: proporção do raio e dano por segundo, uma linha por fase. */
export interface SimData { shrink: number[]; dps: number[]; foot: number; car: number }
/** Centro de 0 a 1 no mapa; raio em metros. */
export interface Circle extends Pt { r: number }
export type Rand = () => number

const gap = (a: Pt, b: Pt, side: number) => Math.hypot(a.x - b.x, a.y - b.y) * side
/** Sorteia o próximo círculo inteiro dentro do atual, com a mesma chance em qualquer ponto. */
export function nextCircle(c: Circle, ratio: number, side: number, rnd: Rand = Math.random): Circle {
  const r = c.r * ratio, room = c.r - r
  for (let i = 0; ; i++) {
    const a = rnd() * 2 * Math.PI, d = room * Math.sqrt(rnd()) / side, p = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r }
    if ((p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) || i > 50) return { ...p, x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }
  }
}
/** Parede azul entre um círculo e outro, com `f` de 0 a 1 do fechamento. */
export const wall = (from: Circle, to: Circle, f: number): Circle => ({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, r: from.r + (to.r - from.r) * f })

export interface Run { /** Metros até a borda branca, já com o desvio; 0 dentro. */ meters: number; need: number; /** Segundos até a zona parar. */ left: number; spare: number; inBlue: number; damage: number; /** Último segundo da fase em que dá para sair e chegar antes de a zona parar; null se já não dá. */ latest: number | null }
/** Corre em linha reta até o ponto mais próximo da borda branca, saindo no segundo `t` da fase. */
export function run(z: { wait: number; shrink: number; dps: number; blue: Circle | null; white: Circle }, you: Pt, t: number, speed: number, detour: number, side: number): Run {
  const d = gap(you, z.white, side), out = Math.max(0, d - z.white.r), meters = out * detour, need = meters / speed, end = z.wait + z.shrink, left = Math.max(0, end - t)
  let inBlue = 0
  if (z.blue) {
    const f = d ? out / d : 0
    for (let s = .5; s < Math.min(need, 1200); s++) {
      const k = s / need * f, at = { x: you.x + (z.white.x - you.x) * k, y: you.y + (z.white.y - you.y) * k }
      const w = wall(z.blue, z.white, Math.min(1, Math.max(0, (t + s - z.wait) / z.shrink))); if (gap(at, w, side) > w.r) inBlue++
    }
  }
  return { meters, need, left, spare: left - need, inBlue, damage: inBlue * z.dps, latest: end - need >= 0 ? end - need : null }
}
/** Em quantos sorteios o ponto cai dentro do próximo círculo. */
export function stayOdds(c: Circle, ratio: number, you: Pt, side: number, n = 2000, rnd: Rand = Math.random) {
  let ok = 0; for (let i = 0; i < n; i++) { const x = nextCircle(c, ratio, side, rnd); if (gap(you, x, side) <= x.r) ok++ }
  return ok / n
}
export interface Option { name: string; plus: string; minus: string; best?: boolean }
/** Decisões possíveis e o que cada uma custa. `odds`: chance estimada de o lugar servir na fase seguinte. */
export function options(r: Run, odds: number | null, phase: number, carNeed: number): Option[] {
  const stay = odds === null || odds >= .35
  if (r.meters === 0) return [
    { name: 'Ficar onde está', plus: odds === null ? 'É a última fase: não há próximo círculo.' : `Em ${Math.round(odds * 100)}% dos sorteios, este lugar também serve no próximo círculo.`, minus: 'Quem chega depois já sabe que as boas posições têm dono.', best: stay },
    { name: 'Ir para perto do centro', plus: 'Aumenta a chance de não precisar andar na próxima fase.', minus: 'Mais lados abertos e mais equipes em volta.', best: !stay && phase < 5 },
    { name: 'Segurar a borda', plus: 'As costas ficam para a zona, e você encontra quem chega atrasado.', minus: 'Se o próximo círculo cair do outro lado, a rota será a mais longa.', best: !stay && phase >= 5 }]
  const late = r.spare < 0, tight = r.spare < 30
  return [
    { name: 'Sair agora', plus: late ? 'Cada segundo parado aumenta o dano.' : tight ? 'Ainda dá para chegar, com pouca folga.' : `Você chega com ${Math.round(r.spare)} s de folga e escolhe o lugar.`, minus: late ? `A pé, a zona fecha ${Math.round(-r.spare)} s antes de você chegar.` : 'Você cruza terreno com outras equipes ainda paradas.', best: !(late && carNeed < r.need) },
    { name: 'Procurar um carro', plus: `No carro, o mesmo caminho leva perto de ${Math.round(carNeed)} s.`, minus: 'O barulho avisa todo mundo, e procurar também gasta tempo.', best: late && carNeed < r.need },
    { name: 'Esperar e entrar com a parede', plus: 'A zona protege as costas e os outros já se mostraram.', minus: late ? 'Aqui não serve: já não há tempo.' : `O limite para sair é ${Math.round(r.latest!)} s da fase. Depois disso, a zona para antes de você chegar.` }]
}
export const simPhase = (m: ZoneMode, d: SimData, i: number) => ({ wait: m.phases[i][0], shrink: m.phases[i][1], dps: d.dps[i] })
