import type { FlownRow, ImportState } from './flight'
import type { UpdateState } from './release'
import type { Build, BuildKind, Collection, Loadout, Sample, Squad } from './builds'
import type { SimData } from './zonesim'
import type { KitChoice, KitData } from './kit'
import type { TrainPlan, TrainResult } from './training'
import type { MarkKind, RouteKind } from './plan'
import type { MatchLog } from './diary'
import type { CheckResult } from './updates'

export type EvidenceStatus = 'oficial' | 'testado' | 'estimativa' | 'comunidade' | 'historico' | 'nao-verificado'
export type EntryType = 'weapon' | 'vehicle' | 'map' | 'lesson' | 'update' | 'spots' | 'attachment' | 'throwable' | 'guide' | 'drill'

export interface Source { id: string; title: string; publisher: string; url: string }
export interface Evidence {
  status: EvidenceStatus
  sources: { id: string }[]
  consultedAt: string
  /** Data da ficha na própria fonte, quando a fonte informa. */
  sourceUpdatedAt: string | null
  gameVersion: string | null
  platform: string
  mode: string
  notes?: string
  /** Conferência do Atlas depois da data da ficha. `open` é o que nenhuma fonte publica. */
  reviewed?: { at: string; version: string; text: string; open?: string }
}
export type Block =
  | { t: 'p'; text: string }
  /** `why` é o motivo da recomendação. `status` aparece quando o bloco tem procedência diferente do resto da página. */
  | { t: 'list' | 'steps' | 'exercise'; title: string; items: string[]; status?: EvidenceStatus; why?: string }
  | { t: 'table'; title: string; cols: string[]; rows: string[][]; status?: EvidenceStatus; note?: string; why?: string }
  | { t: 'note'; title: string; text: string }
  | { t: 'quiz'; q: string; options: string[]; answer: number; why: string }

export interface Entry<D = any> {
  id: string; type: EntryType; area: string
  title: string; subtitle: string; summary: string
  keywords: string[]; data: D; body: Block[]; evidence: Evidence
  /** Motivos calculados pelos quais a entrada precisa de revisão. */
  review: string[]
}
export interface EntryDetail extends Entry { sources: Source[] }

export interface WeaponStats { damage: number; dps: number; rateOfFire: number; velocity: number; stability: number; range: number }
export interface WeaponData {
  cls: string; clsName: string; clsShort: string; ammo: string | null
  stats: WeaponStats | null
  slots: { muzzle: number; grip: number; sight: number; magazine: number; stock: number } | null
}
export interface VehicleData {
  env: string; seats: number; health: number | null
  speedLand: number | null; speedWater: number | null; speedAir: number | null
  maps: string[]; allMaps: boolean
  /** Números que mudaram depois da ficha. conta: calculado pelo Atlas; mais: é maior que isto; oficial: nota posterior; incerto: só se conhece o antigo. */
  now?: Partial<Record<VehicleStat, { sheet: number; q: 'conta' | 'mais' | 'oficial' | 'incerto'; why: string }>>
}
export type VehicleStat = 'health' | 'speedLand' | 'speedWater' | 'speedAir'
export interface MapData {
  slug: string; apiName: string; extentCm: number
  pins: { x: number; y: number; name: string; approx?: boolean }[]
  group: 'rotacao' | 'treino' | 'historico'
}
/** Locais de um mapa: salas secretas, áreas construídas ou fama de loot. */
export interface SpotsData { map: string; kind: 'salas' | 'construcoes' | 'fama' | 'carros' | 'planadores' | 'postos' | 'barcos' | 'tuneis'; areaM?: number
  /** level 2: lugar possível; level 3: possível e numeroso, aparece só como ponto no mapa. */
  points: { x: number; y: number; name: string; note?: string; score?: number; tag?: string; level?: 2 | 3 }[]; related?: string[] }
export type Slot = 'muzzle' | 'grip' | 'sight' | 'magazine' | 'stock'
export interface AttachmentData {
  slot: Slot; best: string
  /** Porcentagens publicadas em nota oficial. k: vertical, horizontal, velocidade de mira ou outro. */
  effects: { k: 'v' | 'h' | 'ads' | 'x'; name: string; pct: number; source: string; update: string }[]
  variants: { name: string; weapons: string[] }[]
}
export interface ThrowableData {
  /** Pontos [metros, dano]; entre eles o dano cai em linha reta. */
  curve: [number, number][] | null
  radius: number | null; kill: number | null
  fuse: string; effect: string; weight: number | null
}
export interface ZoneMode { name: string; delay: number; phases: [wait: number, shrink: number][] }
/** Desenho em 100 x 92. Círculos são [x, y, raio]; muros, [x, y, largura, altura]. */
export interface Scheme { name: string; use: string; plus: string; minus: string; now?: number[]; next?: number[]; you: number[]; paths: number[][][]; foes: number[][]; walls?: number[][]; smoke?: number[][]; shots?: number[][][] }
export interface GuideData { group: string; related: string[]; mortar?: boolean; kit?: KitData; schemes?: Scheme[]; zones?: Record<string, ZoneMode>; roles?: Role[]; season?: Season; scoring?: boolean; diary?: boolean; tool?: ToolId; sim?: SimData }
export type ToolId = 'comparador' | 'recuo' | 'loadout' | 'squad' | 'mapa' | 'zona' | 'loot'
/** `atlas`: a descrição é organização do Atlas, porque as fontes falam pouco dela. */
export interface Role { id: string; name: string; en: string; does: string[]; place: string; says: string; carry: string; wrong: string; fits: string; atlas: boolean }
export interface Season { year: number; note: string; events: { name: string; from: string; to: string; when: string; kind: 'fase' | 'copa' }[] }
export interface UpdateData { version: string; releasedAt: string; releasedConsole: string; affects: string[]; affectsWhy: Record<string, string> }

export interface Rotation {
  update: string; sourceId: string; consultedAt: string; starts: string[]
  regions: Record<string, string[][]>; ranked: string[]; rankedShare: number; note: string
}
export interface Track { id: string; title: string; goal: string; modules: { title: string; level: number; entryId: string | null }[] }

export interface Pack {
  id: string; version: number
  sources?: Source[]
  entries?: Omit<Entry, 'review'>[]
  documents?: Record<string, unknown>
}

export interface SearchHit { id: string; kind: EntryType | 'topic' | 'collection'; area: string; title: string; subtitle: string; summary: string }

export interface Settings { region: string; intro: 'completa' | 'curta' | 'desligada'; motion: boolean; level: 'iniciante' | 'intermediario' | 'avancado' | 'competitivo'; kit: KitChoice | null; /** Procurar notas novas ao abrir, no máximo uma vez por dia. */ autoCheck: boolean; /** Procurar versão nova do Atlas ao abrir. */ autoApp: boolean; /** Tamanho da interface, em porcentagem. */ scale: number; /** Nome no jogo e plataforma, para importar partidas. */ player: string; shard: 'steam' | 'kakao' }
export const SCALES = [90, 100, 110, 125]
export const DEFAULT_SETTINGS: Settings = { region: 'SA', intro: 'completa', motion: true, level: 'iniciante', kit: null, autoCheck: false, autoApp: true, scale: 100, player: '', shard: 'steam' }

export interface MapMark { id: string; map: string; kind: MarkKind; x: number; y: number; name: string; note: string; at: string }
export interface MapRoute { id: string; map: string; kind: RouteKind; points: { x: number; y: number }[]; name: string; note: string; at: string }
export interface HistoryItem { entryId: string; at: string }
export interface UserState {
  settings: Settings
  favorites: { entryId: string; at: string }[]
  notes: { entryId: string; text: string; at: string }[]
  progress: { entryId: string; at: string }[]
  history: HistoryItem[]
  marks: MapMark[]
  routes: MapRoute[]
  /** Do mais antigo ao mais novo. */
  results: TrainResult[]
  plans: TrainPlan[]
  matches: MatchLog[]
  loadouts: Loadout[]
  squads: Squad[]
  samples: Sample[]
  collections: Collection[]
  /** Última verificação que conseguiu falar com ao menos uma fonte. */
  check: CheckResult | null
  /** Da mais nova à mais antiga. */
  questions: { q: string; at: string }[]
}
export interface BackupInfo { name: string; size: number; at: string }
export interface AppInfo { version: string; dataDir: string; contentEntries: number; latestUpdate: string; recovered: string | null; packErrors: string[] }
export interface ActionResult { ok: boolean; message: string }

export interface AtlasApi {
  info(): Promise<AppInfo>
  entries(type: EntryType): Promise<Entry[]>
  entry(id: string): Promise<EntryDetail | null>
  sources(): Promise<Source[]>
  document<T>(key: string): Promise<T | null>
  search(query: string): Promise<SearchHit[]>
  user(): Promise<UserState>
  saveSettings(patch: Partial<Settings>): Promise<UserState>
  setFavorite(entryId: string, on: boolean): Promise<UserState>
  setNote(entryId: string, text: string): Promise<UserState>
  setProgress(entryId: string, done: boolean): Promise<UserState>
  visit(entryId: string): Promise<UserState>
  saveMark(m: MapMark): Promise<UserState>
  deleteMark(id: string): Promise<UserState>
  saveRoute(r: MapRoute): Promise<UserState>
  deleteRoute(id: string): Promise<UserState>
  saveResult(r: TrainResult): Promise<UserState>
  deleteResult(id: string): Promise<UserState>
  savePlan(p: TrainPlan): Promise<UserState>
  deletePlan(id: string): Promise<UserState>
  saveMatch(m: MatchLog): Promise<UserState>
  deleteMatch(id: string): Promise<UserState>
  saveBuild(kind: BuildKind, b: Build): Promise<UserState>
  deleteBuild(id: string): Promise<UserState>
  saveQuestion(q: string): Promise<UserState>
  clearQuestions(): Promise<UserState>
  /** Consulta as notas oficiais na internet. Não altera o conteúdo. */
  checkUpdates(): Promise<{ result: CheckResult; user: UserState }>
  openNote(url: string): Promise<void>
  /** Atualização do próprio Atlas pelo GitHub. */
  updateState(): Promise<UpdateState>
  updateSeen(): Promise<void>
  updateCheck(): Promise<UpdateState>
  updateDownload(): Promise<UpdateState>
  updateCancel(): Promise<UpdateState>
  updateInstall(): Promise<UpdateState>
  openRelease(): Promise<void>
  /** Partidas terminadas, pela API oficial. A chave nunca volta para a tela. */
  importState(): Promise<ImportState>
  importKey(key: string): Promise<ImportState>
  importForget(): Promise<ImportState>
  importStart(q: { own: boolean; map: string; size: number }): Promise<ImportState>
  importCancel(): Promise<void>
  openKeySite(): Promise<void>
  flights(): Promise<FlownRow[]>
  clearFlights(): Promise<FlownRow[]>
  backups(): Promise<BackupInfo[]>
  backupNow(): Promise<ActionResult>
  restore(name: string): Promise<ActionResult>
  exportData(): Promise<ActionResult>
  importData(): Promise<ActionResult>
  installPack(): Promise<ActionResult>
  openDataDir(): Promise<void>
  openSource(url: string): Promise<void>
}
