# Roadmap de ideias

Nada aqui está decidido. São ideias para pensar se entram ou não no PUBG Atlas. O que já foi feito está em [MUDANCAS.md](MUDANCAS.md).

Situação de cada ideia: **em análise**, **aprovada**, **descartada** ou **feita**. Tamanho: pequeno, médio ou grande, em comparação com as fases anteriores.

## O caminho em um diagrama

Proposta de ordem, ainda sem aprovação. As setas mostram o que depende do quê.

```mermaid
flowchart TD
  A["1.1.1: 59 fichas revisadas<br/>pronta"] --> B
  subgraph B["Etapa 1: durante a partida"]
    B1["7 Segunda tela"] --> B2["7b Relógio da zona<br/>7c Hora de sair"] --> B3["7h Avisos por voz"]
  end
  B --> C
  subgraph C["Etapa 2: suas partidas"]
    C1["4 Importar partidas"] --> C2["5 Rever no mapa"]
    C1 --> C3["6 Calor dos pousos"]
    C1 --> C4["13 Evolução por mês"]
  end
  C --> D
  subgraph D["Etapa 3: squad e treino"]
    D1["9 Compartilhar coleção"] ~~~ D2["10 Quadro tático"] ~~~ D3["11 Revisão espaçada"]
  end
  D --> E
  subgraph E["Etapa 4: mais alcance"]
    E1["3 Conteúdo sem reinstalar"] ~~~ E2["8 Ver no celular"] ~~~ E3["14 Inglês e espanhol"]
  end
```

Sem etapa definida: 12 (falta a fórmula), 15 (é paga) e 16 (falta decidir quem responde).

## Minhas três primeiras

1. Modo segunda tela (ideia 7): deixa o Atlas útil durante a partida, e não só antes dela. Vem primeiro porque quase tudo já está na base.
2. Importar suas partidas (ideia 4): é a que mais muda o aplicativo, porque o treino passa a partir do que você joga. Precisa antes conferir as regras da API.
3. Compartilhar coleção ou estratégia (ideia 9): pequena, e serve para o squad inteiro.

## Aplicativo

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 1 | Aviso de versão nova | O Atlas avisa que saiu outra versão no GitHub e abre a página para baixar | Pequeno | Decidir se consulta ao abrir ou só a pedido | Feita na 1.1.0 |
| 2 | Atualizar com um clique | Baixa e instala a versão nova sem sair do Atlas | Médio | Fazer a 1. Sem assinatura digital, o Windows pode mostrar alertas | Feita na 1.1.0 |
| 3 | Conteúdo novo sem reinstalar | Fichas e mapas da semana chegam como pacote, sem baixar os 231 MB de novo | Médio | Definir como conferir que o pacote é mesmo nosso | Em análise |

## Suas partidas

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 4 | Importar suas partidas | O diário se preenche com colocação, abates, mapa e armas, a partir do seu nome no jogo | Grande | Conferir as regras e os limites da API oficial. Cada pessoa precisaria da própria chave, guardada só no computador dela | Em análise |
| 5 | Rever a partida no mapa | Seu caminho, a zona e os combates desenhados no mapa depois do jogo | Grande | Depende da 4 e dos registros detalhados da API | Em análise |
| 6 | Mapa de calor dos pousos | Mostra onde se cai mais, com o número de partidas analisadas | Grande | Depende da 4. Só vale com amostra grande, com data e versão do jogo | Em análise |

A ideia 6 resolveria um item que hoje aparece como "aguardando fonte": quais locais são mais disputados.

## Durante o jogo

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 7 | Modo segunda tela | Tela limpa, com letras grandes: mapa, suas marcas e relógio da zona em outro monitor | Médio | Fica em janela separada. Não lê nem toca no jogo, para não esbarrar no anticheat | Em análise |
| 8 | Ver no celular | Abre o mapa e as coleções no celular, pela rede de casa | Grande | Abre uma porta no computador, então precisa de senha e de ficar desligado por padrão | Em análise |

### O que o copiloto mostraria

Ideias para a ideia 7. Tudo funciona por botão ou atalho do jogador. O copiloto não lê o jogo, não mostra inimigos e não mexe na mira.

| # | Painel | Como funciona | Falta | Situação |
|---|---|---|---|---|
| 7a | Hora de pular | Você escolhe a rota do avião e a cidade. Ele mostra onde sair e, com um toque no começo do voo, conta o tempo até lá | O ponto de saída já existe em Drops. A contagem precisa de fonte para a velocidade do avião | Em análise |
| 7b | Relógio da zona | Um toque quando a partida começa. Ele avisa que a zona vai andar e diz quanto falta para cada fase | Nada: os tempos oficiais já estão na base | Em análise |
| 7c | Hora de sair | Você informa a distância até o círculo. Ele compara com o tempo da zona e avisa quando andar, a pé ou de carro | Nada: as contas já existem | Em análise |
| 7d | Checklist da mochila | O que pegar para as suas armas, riscando com um toque | Nada: usa a Mochila | Em análise |
| 7e | Calls do squad | Função de cada um e as frases combinadas antes da partida | Nada: usa o Planejador de squad | Em análise |
| 7f | Foco da partida | Um objetivo só, vindo do seu treino, como "não brigar antes da fase 3" | Nada: usa o plano de treino | Em análise |
| 7g | Fim de partida | Três toques (colocação, abates, erro principal) e já vai para o Diário | Nada: usa o Diário | Em análise |
| 7h | Avisos por voz | O Atlas fala os avisos, para você não tirar o olho do jogo | Escolher voz em português que funcione sem internet | Em análise |

Por onde eu começaria: 7b, 7c e 7h juntos. É o que mais ajuda durante a partida, e com voz nem precisa de nada por cima do jogo.

Copiloto por cima da tela do jogo: **não recomendado**. Em 1º de janeiro de 2027 não achei regra oficial que cite painel por cima do jogo, nem para permitir nem para proibir. Mas a equipe de anticheat da KRAFTON diz que pune programa de terceiros não autorizado, seja qual for o formato, e que a suspensão pode vir sem aviso ([carta oficial](https://pubg.com/news/10338), [regras de conduta](https://pubg.com/en/clause/rules_of_conduct)). Só valeria com autorização por escrito do suporte do PUBG. A ideia 7 entrega quase o mesmo em janela separada.

## Treino e estratégia

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 9 | Compartilhar coleção ou estratégia | Gera um arquivo com marcas, rotas e montagens para o squad importar | Pequeno | Importar sem apagar o que a pessoa já tem | Em análise |
| 10 | Quadro tático | Desenhar setas, áreas e posições do squad sobre o mapa e salvar como jogada | Médio | Nada | Em análise |
| 11 | Revisão espaçada | Perguntas curtas das aulas já feitas voltam de tempos em tempos | Pequeno | Nada | Em análise |
| 12 | Conversor de sensibilidade | Converte a sensibilidade entre miras e DPI e guarda os seus ajustes | Médio | Achar fonte confiável para a fórmula do jogo | Em análise |
| 13 | Linha do tempo da evolução | Junta treino, diário e aulas em um gráfico por mês | Médio | Ter alguns meses de registros para valer a pena | Em análise |

## Alcance

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 14 | Inglês e espanhol | Mais gente consegue usar | Grande | Traduzir também as fichas e manter as versões iguais a cada atualização | Em análise |
| 15 | Assinatura digital | Menos alertas do Windows ao instalar | Pequeno | É paga. Ver o preço e se assina como pessoa ou empresa | Em análise |
| 16 | Canal de sugestões | Um botão no Atlas abre o GitHub para avisar erro ou pedir algo | Pequeno | Decidir se vocês querem receber e responder | Em análise |

## Esperando fonte confiável

Estes não são uma escolha: entram quando houver dado que possa ser citado. A lista completa aparece em cada área do aplicativo.

- Taxas oficiais de loot.
- Desenho do recuo tiro a tiro de cada arma.
- Salas secretas de Deston e Paramo.
- Carros em Sanhok, Karakin e Paramo.
- Altura do alvo do morteiro calculada pelo mapa.
- Dano da zona azul por fase na partida normal, depois da 42.1.

## Fora de cogitação

- Ler a memória do jogo, mostrar inimigos ou automatizar mira e recuo. Viola as regras e pode banir a conta.
- Mostrar probabilidade ou estatística sem fonte.
