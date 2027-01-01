import type { EntryType } from './types'

/** Cada assunto depende só de aparecer uma fonte confiável. */
export interface Topic { title: string; needs?: string; keywords?: string }
export interface Area {
  id: string; name: string; purpose: string
  /** Tipo de conteúdo que a área já lista. */
  type?: EntryType
  group: 'inicio' | 'consulta' | 'tatica' | 'evolucao' | 'sistema'
  pending: Topic[]
}

/** Assuntos previstos. Entram na busca para que o app diga claramente o que ainda não sabe. */
export const AREAS: Area[] = [
  { id: 'painel', name: 'Painel', purpose: '', group: 'inicio', pending: [] },
  { id: 'enciclopedia', name: 'Enciclopédia', purpose: 'Todo o conteúdo do Atlas, por categoria.', group: 'consulta', pending: [] },
  { id: 'fundamentos', name: 'Fundamentos', purpose: 'As regras da partida e as mecânicas que decidem uma troca de tiros.', type: 'guide', group: 'consulta', pending: [
    { title: 'Dano da zona azul por fase na partida normal', needs: 'valores publicados depois da atualização 42.1', keywords: 'blue zone vida por segundo' },
    { title: 'Tempos de sangramento e de resgate', needs: 'valores atuais em nota oficial', keywords: 'derrubado dbno reviver segundos' }] },
  { id: 'mapas', name: 'Mapas', purpose: 'As imagens oficiais de cada mapa, na mesma escala. Abra um para ver carros e postos, marcar pontos, traçar rotas e medir distâncias.', type: 'map', group: 'consulta', pending: [
    { title: 'Salas secretas de Deston e Paramo', needs: 'posições em fonte atual', keywords: 'security room cartão pillar deston paramo' },
    { title: 'Carros em Sanhok, Karakin e Paramo', needs: 'posições em fonte atual', keywords: 'spawn garagem veículo' },
    { title: 'Chance de achar carro em cada ponto', needs: 'amostra de partidas pela API', keywords: 'probabilidade spawn garagem' }] },
  { id: 'drops', name: 'Drops', purpose: 'Descubra onde sair do avião para chegar primeiro e veja os locais que valem o pouso.', type: 'spots', group: 'tatica', pending: [
    { title: 'Quais locais são mais disputados', needs: 'posições de pouso da telemetria oficial', keywords: 'hot drop quantos jogadores' },
    { title: 'Taxas oficiais de loot', needs: 'valores publicados pela KRAFTON. Até lá, use a sua amostra na Calculadora de loot', keywords: 'chance spawn itens caixa' }] },
  { id: 'mochila', name: 'Mochila', purpose: 'Quanto levar de munição, cura, energia e granadas.', type: 'guide', group: 'tatica', pending: [] },
  { id: 'estrategias', name: 'Estratégias', purpose: 'Chegar ao próximo círculo, escolher onde ficar e decidir quando brigar.', type: 'guide', group: 'tatica', pending: [] },
  { id: 'armas', name: 'Armas', purpose: 'Fichas do site oficial. Clique em uma coluna para ordenar.', type: 'weapon', group: 'consulta', pending: [
    { title: 'Desenho do recuo tiro a tiro de cada arma', needs: 'teste reproduzível na versão atual', keywords: 'recoil padrão spray pattern' }] },
  { id: 'acessorios', name: 'Acessórios', purpose: 'O que cada peça faz, quanto muda e em que arma entra.', type: 'attachment', group: 'consulta', pending: [
    { title: 'Porcentagens de compensador, supressor, quebra-chamas e Tactical Stock', needs: 'valores publicados pela KRAFTON ou testes reproduzíveis', keywords: 'número redução' }] },
  { id: 'granadas', name: 'Granadas', purpose: 'Alcance, dano, tempo e o problema que cada uma resolve.', type: 'throwable', group: 'consulta', pending: [
    { title: 'Duração e tamanho da nuvem de fumaça', needs: 'teste reproduzível ou nota oficial', keywords: 'smoke segundos' }] },
  { id: 'veiculos', name: 'Veículos', purpose: 'Velocidade, resistência e lugares, pela ficha oficial de cada um.', type: 'vehicle', group: 'consulta', pending: [
    { title: 'Consumo de combustível e uso como cobertura', needs: 'testes reproduzíveis', keywords: 'gasolina proteção' }] },
  { id: 'combate', name: 'Combate', purpose: 'Situações de confronto, decisões possíveis e erros comuns.', type: 'guide', group: 'tatica', pending: [] },
  { id: 'academia', name: 'Academia', purpose: 'Aulas, exercícios com resultado e um plano feito para as suas dificuldades.', type: 'lesson', group: 'evolucao', pending: [] },
  { id: 'competitivo', name: 'Competitivo', purpose: 'Funções, estratégia de equipe, campeonatos e análise de partidas.', type: 'guide', group: 'evolucao', pending: [
    { title: 'Onde cada equipe profissional pousa e por onde gira', needs: 'replays oficiais analisados um a um, com data', keywords: 'pro esports drop rota equipes' },
    { title: 'Inscrição e datas da liga sul-americana de 2027', needs: 'anúncio da KRAFTON', keywords: 'psl brasil qualificatória' }] },
  { id: 'ferramentas', name: 'Ferramentas', purpose: 'Compare armas, monte o time, meça rotas e simule a zona.', type: 'guide', group: 'evolucao', pending: [
    { title: 'Morteiro: altura do alvo calculada pelo mapa', needs: 'modelo de relevo com escala e versão do jogo confirmadas', keywords: 'mortar altura elevação distância' },
    { title: 'Dano da MP9 por distância', needs: 'valores publicados ou teste reproduzível', keywords: 'ttk smg' }] },
  { id: 'assistente', name: 'Assistente', purpose: 'Pergunte com as suas palavras. A resposta sai da base do Atlas, com fonte, versão do jogo e motivo.', group: 'evolucao', pending: [] },
  { id: 'favoritos', name: 'Favoritos', purpose: 'O que você salvou, anotou e juntou em coleções.', group: 'sistema', pending: [] },
  { id: 'atualizacoes', name: 'Atualizações', purpose: 'O que mudou no jogo e quais fichas pedem revisão.', type: 'update', group: 'sistema', pending: [
    { title: 'Notas anteriores à 42.1 resumidas', needs: 'revisão das notas oficiais antigas', keywords: 'patch 41 40 histórico' }] },
  { id: 'configuracoes', name: 'Configurações', purpose: 'Preferências, backup e dados.', group: 'sistema', pending: [] },
]
export const areaById = (id: string) => AREAS.find(a => a.id === id)
