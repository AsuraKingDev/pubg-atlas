# Roadmap de ideias

Nada aqui está decidido. São ideias para pensar se entram ou não no PUBG Atlas. O que já foi feito está em [MUDANCAS.md](MUDANCAS.md).

Situação de cada ideia: **em análise**, **aprovada**, **descartada** ou **feita**. Tamanho: pequeno, médio ou grande, em comparação com as fases anteriores.

## O caminho em um diagrama

Proposta de ordem, ainda sem aprovação. As setas mostram o que depende do quê.

```mermaid
flowchart TD
  A["1.1.1: 59 fichas revisadas<br/>publicada"] --> B
  subgraph B["Etapa 1: suas partidas"]
    B1["4 Importar partidas"] --> B2["17 Rotas reais do avião"]
    B1 --> B3["5 Rever no mapa"]
    B1 --> B4["6 Onde se cai"]
  end
  B --> C
  subgraph C["Etapa 2: squad e treino"]
    C1["9 Compartilhar coleção"] ~~~ C2["10 Quadro tático"] ~~~ C3["11 Revisão espaçada"] ~~~ C4["13 Evolução por mês"]
  end
  C --> D
  subgraph D["Etapa 3: mais alcance"]
    D1["3 Conteúdo sem reinstalar"] ~~~ D2["8 Ver no celular"] ~~~ D3["14 Inglês e espanhol"]
  end
```

Sem etapa definida: 12 (falta a fórmula), 15 (é paga) e 16 (falta decidir quem responde).

## Minhas três primeiras

1. Importar suas partidas (ideia 4): é a que mais muda o aplicativo, porque o treino passa a partir do que você joga.
2. Rotas reais do avião (ideia 17): junta às rotas de exemplo de Drops as que aconteceram de verdade.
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
| 4 | Importar suas partidas | O diário se preenche com colocação, abates, mapa e armas, a partir do seu nome no jogo | Grande | Cada pessoa cria a própria chave grátis, guardada só no computador dela. Testar com partidas reais | Feita na 1.2.0 |
| 5 | Rever a partida no mapa | Seu caminho, a zona e os combates desenhados no mapa depois do jogo | Grande | Depende da 4 e dos registros detalhados da API | Em análise |
| 6 | Mapa de calor dos pousos | Mostra onde se cai mais, com o número de partidas analisadas | Grande | Depende da 4. Só vale com amostra grande, com data e versão do jogo | Em análise |
| 17 | Rotas reais do avião | Drops mostra as rotas das partidas importadas, quantas vezes cada direção apareceu e em quantas partidas | Médio | Depende da 4. Com poucas partidas, mostra a contagem e não uma porcentagem | Feita na 1.2.0 |

### O que a API oficial entrega

Conferido na documentação em 1º de janeiro de 2027, ainda sem testar com uma partida real.

- Posição dos jogadores ao longo da partida, com marca de quem ainda está no avião. A linha do avião sai daí; a API não entrega a rota pronta.
- Ponto de pouso de cada jogador, zonas, abates, itens pegos e caixas aéreas ([eventos](https://documentation.pubg.com/en/telemetry-events.html), [objetos](https://documentation.pubg.com/en/telemetry-objects.html)).
- Uma lista de partidas de amostra, de outros jogadores. A KRAFTON avisa que a amostra não é uniforme no tempo ([amostras](https://documentation.pubg.com/en/samples-endpoint.html)).
- Só partidas dos últimos 14 dias, até 32 por jogador, e sem partidas personalizadas. O Atlas precisa guardar o que importar ([guia](https://documentation.pubg.com/en/getting-started.html)).
- Limite de 10 consultas por minuto por chave. Baixar partidas não conta nesse limite ([limites](https://documentation.pubg.com/en/rate-limits.html)).
- Os termos permitem guardar e mostrar os dados dentro de um aplicativo, e proíbem vender ou distribuir os dados separados dele ([termos](https://developer.pubg.com/tos)).

Os nomes dos outros jogadores não precisam ser guardados: bastam os pontos.

A ideia 6 resolveria um item que hoje aparece como "aguardando fonte": quais locais são mais disputados.

## Durante o jogo

| # | Ideia | O que muda para o jogador | Tamanho | Antes de fazer | Situação |
|---|---|---|---|---|---|
| 7 | Modo segunda tela | Tela limpa, com letras grandes: mapa, suas marcas e relógio da zona em outro monitor | Médio | Fica em janela separada. Não lê nem toca no jogo, para não esbarrar no anticheat | Descartada em 1º de janeiro de 2027 |
| 8 | Ver no celular | Abre o mapa e as coleções no celular, pela rede de casa | Grande | Abre uma porta no computador, então precisa de senha e de ficar desligado por padrão | Em análise |

O copiloto (ideia 7) foi descartado por dois motivos. Sem ler o jogo, tudo teria de ser informado à mão. E não há permissão oficial para programa de apoio durante a partida, nem em outra tela.

Copiloto por cima da tela do jogo: **não recomendado**. Em 1º de janeiro de 2027 não achei regra oficial que cite painel por cima do jogo, nem para permitir nem para proibir. Mas a equipe de anticheat da KRAFTON diz que pune programa de terceiros não autorizado, seja qual for o formato, e que a suspensão pode vir sem aviso ([carta oficial](https://pubg.com/news/10338), [regras de conduta](https://pubg.com/en/clause/rules_of_conduct)). Só valeria com autorização por escrito do suporte do PUBG.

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
