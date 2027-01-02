# PUBG Atlas: planejamento técnico

## Decisões

| Tema | Escolha | Motivo |
|---|---|---|
| Aplicativo | Electron 45 + TypeScript | Mapas interativos, animação e gráficos são mais fortes na web; gera instalador Windows |
| Interface | React 19 + Vite | Componentes por área, sem biblioteca visual pronta, para manter identidade própria |
| Banco | SQLite embutido no Node (`node:sqlite`) | Não exige compilar módulo nativo; inclui FTS5 para a pesquisa |
| Conteúdo | Pacotes JSON em `content/` | Atualiza informação sem mexer em tela |
| Testes | Vitest (dados) e Playwright (aplicativo real) | Cobrem persistência, busca e navegação |

## Dois bancos separados

- `content.db`: base de conhecimento. É descartável, reconstruída a partir dos pacotes quando eles mudam.
- `user.db`: favoritos, anotações, progresso, histórico, marcas, rotas, resultados de treino, planos, partidas do diário, montagens, squads, amostras de loot, coleções, perguntas ao Assistente, última verificação e ajustes. Tem migrações, backup diário e recuperação automática.

Atualizar conteúdo nunca toca nos dados do jogador.

## Camadas

```
content/*.json ──> main/db/content.ts ──> content.db ──┐
                                                       ├─> main/ipc.ts ─> preload ─> renderer
ações do jogador ─> main/db/user.ts ───> user.db ──────┘
```

- `src/shared`: tipos, áreas do aplicativo e regras puras (rotação, busca, Assistente, leitura das notas oficiais).
- `src/main`: processo principal: bancos, backup, logs, IPC.
- `src/preload`: única ponte entre interface e sistema.
- `src/renderer`: telas. Não acessa disco nem banco diretamente.

A janela roda com `sandbox` e `contextIsolation`, sem acesso à rede. Só o processo principal consulta a internet, e só em `main/check.ts` (notas do jogo) e `main/update.ts` (versão do Atlas).

## Assistente

`shared/assistant.ts` é uma função pura: `answer(base, pergunta, detalhe, contexto anterior)`. Não usa IA generativa nem rede.

1. Reconhece nomes (armas, peças, veículos, mapas, lugares), distância, proteção e fase.
2. Escolhe uma intenção e monta a resposta com fichas e cálculos que já existem.
3. Sem intenção clara, procura nos textos e dá peso às palavras raras. Se poucas palavras da pergunta batem, responde que não encontrou.

Cada trecho guarda a ficha de origem (`from`) e a natureza (`nature`). O campo `why` de um bloco de conteúdo é o motivo mostrado na resposta e na própria ficha.

## Verificação de atualizações

`shared/updates.ts` lê as listas e `main/check.ts` faz a consulta: a página de notas do pubg.com e o serviço público de notícias da Steam. O resultado fica em `user.db`, tabela `checks`. O conteúdo nunca é alterado por ela.

- Falta uma nota quando a versão é maior que a mais antiga da base e não está cadastrada.
- Se nenhuma fonte responder, vale o último resultado bom, com aviso na tela.
- Nos testes, `ATLAS_CHECK_SITE` e `ATLAS_CHECK_STEAM` trocam os endereços por um servidor local.

## Atualização do Atlas

`shared/release.ts` lê a resposta do GitHub e `main/update.ts` baixa e instala. Para publicar uma versão que os usuários recebam:

1. Mude a versão em `package.json` e rode `npm run dist`.
2. Crie no GitHub uma release com a marca `vX.Y.Z` e anexe `PUBG-Atlas-Setup-X.Y.Z.exe`, com esse nome exato. Rascunho e pré-lançamento são ignorados.
3. Os itens com `-` do texto da release aparecem em "O que muda", até o título Limites.

O arquivo precisa vir do repositório oficial e bater com o tamanho e a soma SHA-256 que o GitHub informa. Isso pega arquivo trocado ou incompleto no caminho, mas não protege se a conta do GitHub for invadida: para isso é preciso assinatura digital. O instalador roda com `--updated /S --force-run`. `instalando.txt` guarda a versão pedida, para a próxima abertura dizer se deu certo. `ATLAS_UPDATE_API` troca o endereço só nos testes e só aceita `127.0.0.1`.

## Modelo de uma informação

Toda entrada tem `evidence`: status, fontes, data de consulta, data da ficha na fonte, versão do jogo, plataforma, modo e observações. O importador **recusa** pacote com entrada sem fonte ou com fonte desconhecida.

Status: confirmado oficialmente, confirmado por testes, estimativa por amostras, comunidade, histórico, não verificado.

Uma entrada é marcada para revisão quando:

1. uma atualização posterior à ficha declara que a afeta (`affects`); ou
2. a ficha na fonte tem mais de 24 meses em relação à última atualização cadastrada.

Para tirar a marca, confira a ficha em fontes e registre `evidence.reviewed`: `at` (data), `version` (versão do jogo), `text` (o que foi conferido) e, se algo ficou sem resposta, `open`. A conferência vale até a próxima atualização que declare afetar a ficha; aí a marca volta sozinha. Nunca registre uma conferência que não foi feita.

Nos veículos, `data.now` diz de onde vem cada número diferente da ficha: `conta`, `mais`, `oficial` ou `incerto` (`src/shared/vehicle.ts`).

## Tipos de conteúdo

| Tipo | Pacote | Dados próprios (`src/shared/types.ts`) |
|---|---|---|
| `weapon`, `vehicle`, `map`, `update` | `10`, `20`, `30`, `50` | Fichas oficiais |
| `attachment` | `15-attachments.json` | Encaixe, porcentagens com a nota de origem e armas compatíveis por versão da peça |
| `throwable` | `17-throwables.json` | Curva de dano `[metros, dano]`, raio, tempo |
| `guide` | `25-fundamentos.json`, `26-morteiro.json`, `27-tatica.json`, `28-competitivo.json`, `29-ferramentas.json` | Grupo, páginas relacionadas e, na zona azul, os tempos por modo |
| `spots` | `35-drops.json`, `36-locais-fase3.json` | Pontos em um mapa. `level` 2 é lugar possível; 3 aparece só como ponto menor |
| `lesson` | `60`, `62`, `64`, `66` e `67` | Duração, nível, páginas relacionadas |
| `drill` | `66-treinos.json` | Exercício: onde se faz, unidade contada, máximo e três metas (`null` quando a meta sai dos seus resultados) |

Um bloco de texto ou tabela aceita `status` quando a procedência dele difere da página. O cálculo da explosão (`blast.ts`) e da zona (`zone.ts`) fica em `src/shared`, sem depender de tela, e é testado contra as tabelas publicadas. Um teste também compara o catálogo de acessórios com a contagem oficial de encaixes de cada arma.

## Mapas

As imagens ficam em `maps/<mapa>/<nível>/<x>_<y>.webp` e chegam à tela pelo protocolo interno `atlas://`, que só entrega imagens de mapa.


Coordenadas seguem a API oficial: centímetros, origem no canto superior esquerdo, X e Y de 0 até a extensão do mapa. Marcas e rotas do jogador ficam em fração do lado do mapa (0 a 1); multiplicar pela extensão dá o sistema da API oficial. `plan.ts` valida e mede, e vale para a tela, o IPC e arquivos importados. `mortar.ts` tem a conta do morteiro.

### Mochila e desenhos táticos

`guia/mochila` traz em `data.kit` os pesos, o espaço e as faixas. `src/shared/kit.ts` só faz a conta: põe o mínimo de cada item por ordem de importância e divide o resto por quem está mais longe da meta. Mudou um peso no jogo? Troque no JSON.

`data.schemes` desenha situações em uma área de 100 x 92: `now` e `next` são círculos, `paths` caminhos, `foes` inimigos, `walls` cobertura, `shots` linhas de tiro.

Guias aparecem na área do campo `area`, agrupados por `data.group`.

### Treino

`66-treinos.json` também traz os documentos `skills` (dificuldades, com aulas, guias e teste de cada uma) e `situations` (perguntas da prova). `src/shared/training.ts` monta o plano, calcula metas, diz qual sessão está aberta, compara começo e fim e sorteia a prova. Exercício feito em partida não trava a sessão seguinte. Uma meta só vale com dois resultados seguidos.

### Competitivo

`28-competitivo.json` traz os guias da área. Campos próprios em `data`: `roles` (funções), `season` (calendário), `scoring` (liga a calculadora) e `diary` (atalho para o diário). `src/shared/points.ts` guarda a tabela oficial e o desempate. `src/shared/diary.ts` valida a partida, acha a fase da zona de cada momento e faz o resumo. Só mapas de 8 × 8 km mostram fases, porque os tempos oficiais são deles.

Para uma temporada nova, troque `season` e as tabelas em `guia/temporada-2027`. Para um regulamento novo, confira `points.ts`, `guia/regulamento`, `guia/pontuacao` e `guia/dano-e-previsao`.

## Ferramentas

Cada ferramenta é um guia de `29-ferramentas.json` com `data.tool`; `pages/Tools.tsx` escolhe a tela. As contas ficam em `src/shared`, sem depender da interface:

- `ballistics.ts` usa o documento `ballistics` de `12-ballistics.json`: dano, cadência, curvas de perda e de velocidade, multiplicadores por parte do corpo e proteção. Em uma atualização de balanço, troque só esse arquivo e a versão dentro dele. `tests/falloff.json` guarda valores lidos na calculadora do site para conferir as curvas.
- `zonesim.ts` sorteia círculos e simula a corrida. As proporções e o dano por fase estão em `data.sim` do guia; os tempos vêm de `guia/zona-azul`.
- `builds.ts` limpa e avalia montagens, squads e amostras, gravados na tabela `builds` de `user.db`, e traz a margem de erro de Wilson.

## Coleções

Uma coleção é um registro do tipo `collection` na tabela `builds`, então não precisou de migração. Guarda só o tipo e o id de cada item (`ficha`, `marca`, `rota`, `loadout`, `squad`); `renderer/lib/items.ts` transforma isso em título, ícone e destino. Item apagado continua na lista e não aparece, para o Desfazer da tela de origem trazer tudo de volta.

## Testes

- `npm test`: dados, contas, busca e persistência.
- `npm run e2e`: o aplicativo real em onze partes, cinco por vez. As partes 8 a 10 abrem todas as telas em três tamanhos e recusam conteúdo cortado, controle sem nome e contraste abaixo de 4,5 (3 em texto grande).
- `npm run perf`: abertura, troca de tela, salvar, busca e memória, com uma conta nova e uma cheia (400 marcas, 600 partidas, 250 anotações). Falha se passar dos limites do arquivo.

O último argumento pode ser o caminho do `.exe` empacotado.

## Fases

| Fase | Entrega | Situação |
|---|---|---|
| 1 | Fundação: estrutura, bancos, busca, navegação, dashboard, identidade, abertura | Implementada |
| 2 | Enciclopédia: fundamentos, mecânicas, acessórios, granadas | Implementada. O que não tem fonte está listado em cada área |
| 3 | Atlas interativo com camadas, marcações e rotas | Implementada. O que não tem fonte está listado em Mapas |
| 4 | Drops, probabilidades, rotação, zona, combate, mochila | Implementada. Locais disputados e probabilidade de loot aguardam fonte |
| 5 | Academia: aulas, exercícios, planos | Implementada: 28 aulas, 26 exercícios, planos, metas e avaliação |
| 6 | Competitivo | Implementada: 16 guias, regulamento, temporada 2027 e diário de partidas |
| 7 | Ferramentas: comparador, recuo, loadout, squad, rotas, zona e loot | Pronta (0.9.0). A altura do morteiro pelo mapa aguarda fonte |
| 8 | Assistente e verificação de atualizações | Pronta (1.0.0-beta) |
| 9 | Coleções, polimento, desempenho, distribuição | Pronta (1.0.0). O instalador ainda não tem assinatura digital |

A ordem dentro de cada fase é: definir fonte, importar, validar, só então criar a tela.

## Duas trilhas

1. **Domínio do PUBG**: do primeiro pouso ao domínio completo no PC.
2. **Rumo ao competitivo**: recoil, mira, movimentação, posicionamento, sobrevivência e jogo em equipe.

Uma aula pode aparecer nas duas; concluir em uma conclui na outra.

## Partidas importadas

- `src/main/matches.ts` fala com a API (`api.pubg.com`) e baixa o registro da partida só de `telemetry-cdn.pubg.com`. A chave vai apenas nas consultas de jogador e de amostra, e fica em `chave-pubg.bin`, cifrada pelo sistema.
- `src/main/reader.ts` lê o registro em outro processo leve, porque são dezenas de MB.
- `src/shared/flight.ts` acha a rota e agrupa. A rota é a reta que passa pelas posições de quem estava em `TransportAircraft` antes do primeiro círculo. Sem pontos suficientes em linha reta, a partida fica sem rota.
- Duas rotas são a mesma quando nunca se afastam mais de 10% do lado do mapa (`SAME`). A linha desenhada é uma rota que aconteceu, a que tem mais parecidas; nunca uma média.
- A tabela `flown` do `user.db` guarda as partidas. Elas ficam fora de `state()` e a tela recebe só um resumo.
- Nos testes, `ATLAS_PUBG_API` troca o endereço, e só aceita `127.0.0.1`.
