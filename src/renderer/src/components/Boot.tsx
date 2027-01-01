import { useEffect, useMemo, useRef, useState } from 'react'
import { contours } from '../lib/contours'

const PINS = [[356, 566, .27], [700, 470, .46], [1010, 384, .64], [1300, 303, .8]]
/** Avião cruza o mapa, marca pontos, o nome entra e o círculo seguro abre a interface. */
export function Boot({ short, onDone }: { short: boolean; onDone: () => void }) {
  const paths = useMemo(() => contours(1600, 900), [])
  const [leaving, setLeaving] = useState(false)
  const done = useRef(onDone); done.current = onDone
  const flight = short ? 900 : 1900
  useEffect(() => {
    const leave = () => setLeaving(true)
    const t = setTimeout(leave, short ? 1500 : 3300)
    addEventListener('keydown', leave); addEventListener('pointerdown', leave)
    return () => { clearTimeout(t); removeEventListener('keydown', leave); removeEventListener('pointerdown', leave) }
  }, [short])
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => done.current(), 720); return () => clearTimeout(t) }, [leaving])
  return (
    <div className={'boot' + (leaving ? ' saindo' : '')} style={{ '--voo': `${flight}ms`, '--nome': `${short ? 450 : 1500}ms` } as any} aria-label="Abrindo o PUBG Atlas">
      <div className="boot-cena">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs><mask id="trilha"><path d="M-60 682 L1660 202" pathLength={1} className="boot-revela" /></mask></defs>
          <g className="boot-relevo">{paths.map((d, i) => <path key={i} d={d} style={{ animationDelay: `${i * 60}ms`, opacity: .2 + i * .07 }} />)}</g>
          <path d="M-60 682 L1660 202" className="boot-rota" mask="url(#trilha)" />
          {PINS.map(([x, y, at]) => <g key={x} transform={`translate(${x} ${y})`}><g className="boot-ponto" style={{ animationDelay: `${flight * at + 250}ms` }}><circle r="26" /><circle r="6" /></g></g>)}
          <g className="boot-aviao"><g transform="rotate(74.4)">
            <path d="M0-46c5 0 7 9 7 18v10l44 8v10L7 5v22l17 7v7L0 38l-24 3v-7l17-7V5L-51 0v-10l44-8v-10c0-9 2-18 7-18z" /></g></g>
        </svg>
        <div className="boot-nome"><strong>PUBG Atlas</strong><span>Universal Tactical Knowledge System</span></div>
      </div>
      <i className="boot-zona" />
    </div>
  )
}
