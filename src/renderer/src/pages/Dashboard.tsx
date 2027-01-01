import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Entry, MapData, Settings, UpdateData } from '../../../shared/types'
import { AREAS } from '../../../shared/areas'
import { currentRotation } from '../../../shared/rotation'
import { EntryRows, ICONS } from '../components/ui'
import { MapPlate } from '../components/MapPlate'
import { useStore } from '../lib/store'
import { entryPath, go } from '../lib/router'
import { fmtMoment, fmtWhen, plural, REGIONS } from '../lib/format'
import { PlanCall } from './Training'
import { TrackBar } from './Academy'

/** O que ler primeiro em cada nível. É organização do Atlas, não medida de habilidade. */
const START: Record<Settings['level'], string[]> = {
  iniciante: ['guia/inventario', 'guia/zona-azul', 'guia/cura-e-energia', 'guia/pouso-e-loot'],
  intermediario: ['guia/leitura-de-zona', 'guia/rotacoes', 'guia/complexos', 'guia/distancias'],
  avancado: ['guia/terceira-equipe', 'guia/regiao-cercada', 'guia/ultimos-circulos', 'guia/flanco'],
  competitivo: ['guia/ordem-e-voz', 'guia/rotacao-de-equipe', 'guia/dano-e-previsao', 'guia/fim-competitivo'],
}
const LEVELS: [Settings['level'], string][] = [['iniciante', 'Iniciante'], ['intermediario', 'Intermediário'], ['avancado', 'Avançado'], ['competitivo', 'Competitivo']]

export function Dashboard() {
  const { rotation, byId, user, act, list, tracks, pending } = useStore()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t) }, [])
  const rot = rotation && currentRotation(rotation, user.settings.region, now)
  const maps = (ids: string[]) => ids.map(m => byId.get('mapa/' + m) as Entry<MapData>).filter(Boolean)
  const update = (list('update') as Entry<UpdateData>[]).sort((a, b) => b.data.releasedAt.localeCompare(a.data.releasedAt))[0]
  const stale = [...byId.values()].filter(e => e.review.length).length
  const pick = (ids: { entryId: string; at: string }[]) => ids.map(x => byId.get(x.entryId)).filter((e): e is Entry => !!e).slice(0, 5)
  const favs = pick(user.favorites), seen = pick(user.history)
  const seenAt = new Map(user.history.map(h => [h.entryId, h.at]))
  const pro = ['avancado', 'competitivo'].includes(user.settings.level)
  const ordered = pro ? [...tracks].reverse() : tracks
  const done = new Set(user.progress.map(p => p.entryId))

  return <div className="painel">
    {rot && rotation && <section className="semana">
      <header>
        <h1>{rot.status === 'vencido' ? 'O calendário de mapas venceu' : rot.status === 'futuro' ? 'Próximos mapas' : 'Mapas desta semana'}</h1>
        <label>Partidas normais no PC, <select value={user.settings.region} onChange={e => act(window.atlas.saveSettings({ region: e.target.value }))} aria-label="Região do servidor">{Object.entries(REGIONS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <p>{rot.status === 'atual' ? `Previsto até ${fmtWhen(rot.until)}, no seu horário.` : rot.status === 'futuro' ? `A partir de ${fmtWhen(rot.from)}.` : `Estes foram os mapas até ${fmtWhen(rot.until)}. Falta cadastrar o relatório seguinte ao da ${rotation.update}.`}</p>
      </header>
      <div className={'escala' + (rot.status === 'vencido' ? ' vencida' : '')} style={{ '--n': rot.maps.length } as any}>{maps(rot.maps).map(m =>
        <button key={m.id} onClick={() => go(entryPath(m))}><MapPlate map={m} size="var(--lado)" scale /><b>{m.title}</b><small>{m.subtitle}</small></button>)}
      </div>
      <p className="ranqueada">Ranqueada: {maps(rotation.ranked).map((m, i) => <span key={m.id}>{i > 0 && ', '}<button className="link" onClick={() => go(entryPath(m))}>{m.title}</button></span>)}, com {rotation.rankedShare}% de chance cada.</p>
    </section>}

    <div className="duas">
      <section className="trilhas"><h2>Seu treinamento</h2><PlanCall />
        {ordered.map(t => {
          const ready = t.modules.filter(m => m.entryId), next = ready.find(m => !done.has(m.entryId!))
          return <div key={t.id} className="trilha-mini"><h3>{t.title}</h3><TrackBar track={t} />
            {next ? <button className="proxima" onClick={() => go('academia/' + next.entryId)}><span>{next.title}</span><ArrowRight size={18} aria-label="Abrir aula" /></button>
              : <p>Você concluiu as {ready.length} aulas prontas desta trilha.</p>}</div>
        })}
      </section>
      {update && <section className="novidade"><h2>Última atualização do jogo</h2>
        <h3><button className="link" onClick={() => go(entryPath(update))}>{update.title}</button></h3><p>{update.summary}</p>
        {pending.length > 0 && <p><button className="link alerta" onClick={() => go('atualizacoes')}>{plural(pending.length, 'nota oficial fora', 'notas oficiais fora')} da base: {pending.map(m => m.version).join(', ')}</button></p>}
        {stale > 0 && <p><button className="link alerta" onClick={() => go('atualizacoes')}>{plural(stale, 'ficha pede', 'fichas pedem')} revisão</button></p>}</section>}
    </div>

    <section className="recomendado"><header><h2>{user.settings.level === 'iniciante' ? 'Guias para começar' : 'Estratégias recomendadas'}</h2><label>Meu nível <select value={user.settings.level} onChange={e => act(window.atlas.saveSettings({ level: e.target.value as Settings['level'] }))}>{LEVELS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></header>
      <ul>{START[user.settings.level].map(id => byId.get(id)).filter((e): e is Entry => !!e).map(e => <li key={e.id}><button onClick={() => go(entryPath(e))}><b>{e.title}</b><span>{e.summary}</span></button></li>)}</ul></section>

    <section className="acesso"><h2>Ir para</h2><ul>{AREAS.filter(a => !['painel', 'configuracoes', 'favoritos', 'atualizacoes'].includes(a.id)).map(a => { const I = ICONS[a.id]; const n = a.id === 'enciclopedia' ? byId.size : a.type ? list(a.type).filter(e => a.type !== 'guide' || e.area === a.id).length : 0
      return <li key={a.id}><button onClick={() => go(a.id)}><I size={20} aria-hidden /><b>{a.name}</b><small>{n ? plural(n, 'item', 'itens') : a.id === 'assistente' ? 'Pergunte à base' : ''}</small></button></li> })}</ul></section>

    <div className="duas iguais">
      <section><h2>Favoritos</h2>{favs.length ? <EntryRows items={favs} /> : <p className="vazio">Toque na estrela de uma arma, mapa ou aula para guardar aqui.</p>}</section>
      <section><h2>Vistos por último</h2>{seen.length ? <EntryRows items={seen} meta={e => fmtMoment(seenAt.get(e.id)!)} /> : <p className="vazio">As páginas que você abrir aparecem aqui.</p>}</section>
    </div>
  </div>
}
