import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { SCALES, type ActionResult, type BackupInfo, type Settings } from '../../../shared/types'
import { AppUpdate } from '../components/AppUpdate'
import { PageHead } from '../components/ui'
import { useStore } from '../lib/store'
import { fmtMoment, REGIONS } from '../lib/format'

const REASON: Record<string, string> = { diario: 'Automático', manual: 'Feito por você', 'antes-de-restaurar': 'Antes de uma restauração', 'antes-de-importar': 'Antes de uma importação', 'antes-da-migracao': 'Antes de atualizar o aplicativo', 'antes-de-apagar-partidas': 'Antes de apagar partidas importadas', 'antes-de-instalar': 'Antes de instalar outra versão' }
const Row = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => <div className="ajuste"><div><b>{title}</b>{hint && <small>{hint}</small>}</div><div>{children}</div></div>

export function SettingsPage() {
  const { user, act, info, reload, toast } = useStore()
  const s = user.settings
  const [backups, setBackups] = useState<BackupInfo[]>([]), [confirm, setConfirm] = useState(''), [busy, setBusy] = useState(false)
  const refresh = useCallback(() => window.atlas.backups().then(setBackups), [])
  useEffect(() => { refresh() }, [refresh])
  const set = (p: Partial<Settings>) => act(window.atlas.saveSettings(p))
  const run = async (f: () => Promise<ActionResult>) => {
    setBusy(true)
    try { const r = await f(); if (r.message) toast(r.message, !r.ok); if (r.ok) { await reload(); await refresh() } }
    finally { setBusy(false); setConfirm('') }
  }
  const select = (k: 'region' | 'intro' | 'level', opts: Record<string, string>, label: string) => <select aria-label={label} value={s[k]} onChange={e => set({ [k]: e.target.value } as any)}>{Object.entries(opts).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
  return <><PageHead title="Configurações">Tudo fica salvo neste computador.</PageHead>
    <AppUpdate />
    <section className="ajustes"><h2>Preferências</h2>
      <Row title="Região do servidor" hint="Define os mapas da semana no painel.">{select('region', REGIONS, 'Região do servidor')}</Row>
      <Row title="Seu nível" hint="Muda a trilha e as estratégias que aparecem no painel.">{select('level', { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado', competitivo: 'Competitivo' }, 'Seu nível')}</Row>
      <Row title="Tamanho da interface" hint="Também com Ctrl + e Ctrl -. Ctrl 0 volta ao normal."><select aria-label="Tamanho da interface" value={s.scale} onChange={e => set({ scale: +e.target.value })}>{SCALES.map(n => <option key={n} value={n}>{n}%</option>)}</select></Row>
      <Row title="Animação de abertura" hint="Clique ou aperte uma tecla para pular.">{select('intro', { completa: 'Completa', curta: 'Curta', desligada: 'Desligada' }, 'Animação de abertura')}</Row>
      <Row title="Transições entre telas"><label className="chave"><input type="checkbox" aria-label="Transições entre telas" checked={s.motion} onChange={e => set({ motion: e.target.checked })} /><span>{s.motion ? 'Ligadas' : 'Desligadas'}</span></label></Row>
      <Row title="Procurar atualizações do jogo ao abrir" hint="No máximo uma vez por dia. Lê as notas oficiais e avisa se saiu alguma. Não muda a base."><label className="chave"><input type="checkbox" aria-label="Procurar atualizações do jogo ao abrir" checked={s.autoCheck} onChange={e => set({ autoCheck: e.target.checked })} /><span>{s.autoCheck ? 'Ligado' : 'Desligado'}</span></label></Row></section>
    <section className="ajustes"><h2>Atalhos do teclado</h2><dl className="atalhos">{[['Ctrl K ou /', 'Buscar em todo o Atlas'], ['Alt ←', 'Voltar'], ['Ctrl + e Ctrl -', 'Aumentar e diminuir a interface'], ['Setas e Enter', 'No mapa: mover e marcar o centro'], ['Esc', 'Fechar a busca, a janela ou a ferramenta do mapa']].map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl></section>
    <section className="ajustes"><h2>Seus dados</h2>
      <Row title="Exportar e importar" hint="Favoritos, coleções, marcas, anotações, progresso, perguntas, partidas importadas e preferências. A importação soma ao que já existe."><button className="btn" disabled={busy} onClick={() => run(() => window.atlas.exportData())}>Exportar</button><button className="btn" disabled={busy} onClick={() => run(() => window.atlas.importData())}>Importar</button></Row>
      <Row title="Backup" hint="Um por dia, automático. Ficam os 10 mais recentes."><button className="btn" disabled={busy} onClick={() => run(() => window.atlas.backupNow())}>Fazer backup</button></Row>
      <ul className="backups">{backups.map(b => <li key={b.name}><span>{fmtMoment(b.at)}</span><small>{REASON[b.name.replace(/^user-[\dT-]+Z-/, '').replace('.db', '')] ?? 'Backup'}</small>
        {confirm === b.name ? <><button className="btn forte" disabled={busy} onClick={() => run(() => window.atlas.restore(b.name))}>Trocar dados atuais por este</button><button className="btn" onClick={() => setConfirm('')}>Cancelar</button></> : <button className="btn" onClick={() => setConfirm(b.name)}>Restaurar</button>}</li>)}</ul></section>
    <section className="ajustes"><h2>Base de conhecimento</h2>
      <Row title={`${info.contentEntries} itens, atualização ${info.latestUpdate}`} hint="Um pacote de conteúdo atualiza a base sem mexer nos seus dados. Pacote sem fonte é recusado."><button className="btn" disabled={busy} onClick={() => run(() => window.atlas.installPack())}>Instalar pacote</button></Row>
      {info.packErrors.length > 0 && <div className="aviso"><b>Pacotes com problema:</b> {info.packErrors.slice(0, 4).join('; ')}</div>}
      <Row title="Pasta do aplicativo" hint={info.dataDir}><button className="btn" onClick={() => window.atlas.openDataDir()}>Abrir pasta</button></Row></section>
    <p className="legenda">PUBG Atlas {info.version}. Projeto de fã, sem vínculo com a KRAFTON. PUBG: BATTLEGROUNDS e seus nomes pertencem à KRAFTON, Inc.</p></>
}
