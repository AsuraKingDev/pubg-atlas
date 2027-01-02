# Mudanças

## 1.2.0 (1º de janeiro de 2027): importar partidas e rotas reais do avião

- Competitivo, Importar partidas: busca na API oficial as suas partidas dos últimos 14 dias e partidas de amostra de outros jogadores. Cada pessoa usa a própria chave, grátis.
- Drops: rotas parecidas viram uma linha só, com a contagem de quantas vezes aconteceram. Clicar nela escolhe a rota e calcula o salto.
- O mesmo caminho no sentido contrário usa a mesma linha, com contagem separada.
- Suas partidas: lugar, abates e quantos adversários pousaram a até 200 m de você.
- A chave fica cifrada pelo Windows, fora dos backups e da exportação. Nenhum nome de outro jogador é guardado.

### Limites conhecidos

- Os testes automáticos usam partidas inventadas. A importação real foi vista funcionando em Taego.
- As rotas mostram o que já aconteceu. Não dizem qual será a próxima.
- Caminho, abates no mapa e pousos já são guardados, mas ainda não têm tela.

## 1.1.1 (1º de janeiro de 2027): revisão das 59 fichas marcadas

- As 59 fichas que pediam revisão foram conferidas com as notas oficiais de 2023 a 2026 e com fontes da comunidade que acompanham a 44.2. Cada uma mostra a data, a versão e o que foi conferido.
- Veículos: a vida agora é a de hoje, refeita com as notas 42.3 e 44.1. Cada número diz se é conta do Atlas ("cerca de") ou um mínimo ("mais de").
- Corrigido: o Pillar Security Car corre cerca de 162 km/h, não 180. A 34.1 tirou 10%, e o site oficial nunca mudou a ficha.
- Corrigido: o Atlas estimava 2.875 de vida para o BRDM-2 sem contar o corte da 36.2. Agora diz que o valor atual não foi publicado.
- Corrigido: o bote inflável chega a cerca de 60 km/h, não 50, e o motorista também pode atirar com pistola.
- Armas: dano conferido em duas bases da 44.2, tabela de dano por distância da MP9 e lista do que mudou em cada uma.
- Carros no mapa: os pontos continuam valendo depois da 43.2, que mudou só tipos e quantidades.
- Fama de loot: entraram Pochinki e Yasnaya Polyana em Erangel.
- Controles: entraram M, U, Y, R, F, B e o chute.

### Limites conhecidos

- Em 23 das 59 fichas ainda há um ponto em aberto, quase sempre um número que a KRAFTON mudou sem publicar. A lista está em Atualizações.
- Nada foi testado dentro do jogo.

## 1.1.0 (1º de janeiro de 2027): atualização pelo próprio Atlas

- Botão para atualizar: o Atlas procura a versão nova no GitHub, baixa, instala e abre de novo com os seus dados no lugar.
- Aviso no topo quando sai versão nova, com a lista do que muda. Dá para continuar usando o Atlas durante o download e para cancelar.
- O arquivo baixado só é instalado se for idêntico ao publicado. Antes de instalar, o Atlas faz um backup dos seus dados.
- A busca ao abrir consulta só o GitHub e pode ser desligada em Configurações.
- Leitores de tela passam a dizer o nome das caixas de ligar e desligar em Configurações.

### Limites conhecidos

- Quem está na 1.0.0 ou em versão anterior precisa baixar a 1.1.0 pela página do GitHub uma única vez.
- O instalador ainda não tem assinatura digital. O Windows ou o antivírus podem mostrar um aviso.

## 1.0.0 (31 de dezembro de 2026): Fase 9, Coleções, desempenho e polimento

- Coleções: junte fichas, marcas, rotas, montagens e squads em listas com nome, ordem e observações. O botão Coleção fica em cada ficha, na lista de marcas do mapa e nas montagens.
- Dentro da coleção: procurar e acrescentar itens, mudar a ordem, tirar e desfazer. Abrir uma marca, rota ou montagem leva direto a ela.
- As coleções aparecem na busca (Ctrl K) e vão no backup e na exportação.
- Painel: guias para começar ou estratégias recomendadas, conforme o seu nível.
- Tamanho da interface: 90, 100, 110 ou 125%, em Configurações ou com Ctrl + e Ctrl -.
- A janela reabre no tamanho e no lugar em que foi fechada. Em janela estreita, o menu vira só ícones.
- Teclado: ao trocar de página, o foco vai para o conteúdo novo. Lista de atalhos em Configurações.
- Busca: o nome exato de uma ficha aparece primeiro.
- Código da interface com metade do tamanho, e as telas redesenham só o que mudou depois de salvar. O mapa lista 60 marcas por vez.

### Limites conhecidos

- O instalador não tem assinatura digital, então o Windows pode mostrar um aviso.
- Itens de uma coleção apagados do Atlas deixam de aparecer nela, e a tela avisa quantos foram.

## 1.0.0-beta.2 (31 de dezembro de 2026): rotas de avião prontas

- Drops: escolha a cidade em uma lista e uma de 24 rotas prontas (8 direções, pelo centro ou por um dos lados). O mapa mostra onde pular.
- Para a cidade escolhida, lista das rotas que soltam você mais cedo. Para a rota escolhida, lista dos lugares que ela alcança rápido.
- As rotas são exemplos do Atlas, não rotas publicadas. O Atlas compara distância de voo, sem prometer segundos, porque a base não tem fonte para a velocidade do avião.

## 1.0.0-beta (31 de dezembro de 2026): Fase 8, Assistente e verificação de atualizações

- Assistente: perguntas em português, respondidas só com a base. Cada trecho diz se é fato oficial, dado da comunidade, recomendação, conta do Atlas ou histórico.
- Toda resposta mostra o motivo das recomendações, o que a base não sabe, o que pode ter mudado e as fichas usadas, com fonte, versão do jogo e data.
- Resposta simples ou técnica. O padrão segue o seu nível em Configurações.
- Perguntas em sequência ("E em Miramar?", "E a 300 m?"), 20 perguntas recentes guardadas e atalho na busca (Ctrl K).
- Verificação de atualizações: compara a base com as notas no site oficial e na Steam. Mostra a nota que falta e os itens que ela cita, avisa nessas fichas, no Painel e no Assistente.
- A verificação só roda quando você pede. Dá para ligar a consulta ao abrir, no máximo uma vez por dia.
- Atualizações: filtro por assunto, conteúdo que pede revisão e procedência das fichas, com a lista de fontes.
- Cinco notas novas na base: 44.1, 43.1, 42.3, 42.2 e 42.1. A 44.1 marca 29 fichas para revisão, quase todas de veículos.
- Guias ganharam o motivo das recomendações.
- `user.db` passou para a versão 6, com backup antes. As perguntas vão junto na exportação.

### Corrigido

- As escopetas não apareciam na Mochila e recebiam um aviso errado no Montador de loadout.

### Limites conhecidos

- O Assistente não é uma IA que escreve sozinha. Ele reconhece assuntos e nomes, então uma pergunta muito diferente do vocabulário da base pode ficar sem resposta.
- A verificação avisa, mas não muda o conteúdo. A lista de itens citados vem dos nomes no texto da nota, e um nome citado não prova que o item mudou.
- Se o site oficial ou a Steam mudarem o formato da página, a verificação avisa que falhou e guarda o último resultado bom.
- Notas anteriores à 42.1 não estão resumidas.

## 0.9.0 (31 de dezembro de 2026): Fase 7, Ferramentas

- A área Calculadoras virou Ferramentas, com 7 ferramentas novas e atalhos para as que já existiam (drop, mochila, morteiro, plano de treino, diário e pontuação).
- Comparador: até quatro armas, 8 partes do corpo, colete ou capacete e distância de 0 a 500 m. Gráfico, tabela e as mais rápidas nas mesmas condições.
- Central de recuo: subida e desvio de cada arma ao lado do índice oficial, com as peças que ajudam e o treino certo.
- Montador de loadout: duas armas com as peças que encaixam, comparação entre montagens e botão que leva a dupla para a Mochila.
- Planejador de squad: função e armas de até 4 jogadores, com avisos do que falta.
- Rotas e distâncias: tempo a pé e de carro para cada rota salva.
- Simulador de zona: você e o círculo no mapa, sorteio dos próximos círculos, folga, limite para sair e decisões possíveis.
- Calculadora de loot: conta a sua amostra e mostra a chance com margem de erro.
- As fichas de 48 armas ganharam tiros e tempo para derrubar por distância e proteção.
- Montagens, squads e amostras vão junto na exportação. `user.db` passou para a versão 5, com backup antes.

### Limites conhecidos

- Dano, perda por distância e recuo vêm de um site da comunidade que lê a versão 44.2. A KRAFTON só publica índices de 0 a 100. A MP9 não está lá e ficou sem estes números.
- O desgaste do colete durante a troca não entra na conta.
- Não há desenho do recuo tiro a tiro nem taxas oficiais de loot.
- A altura do alvo do morteiro continua manual. O único modelo de relevo encontrado não informa escala, data nem licença.
- No simulador, a posição do próximo círculo é um sorteio simples, e o tamanho do primeiro círculo é ajustado à mão.

## 0.8.0 (31 de dezembro de 2026): Fase 6, Competitivo

- 16 guias em quatro grupos: montar a equipe, jogar em equipe, disputar campeonatos e aprender com quem vence.
- Oito funções, com o que fazem, onde ficam, o que falam, o que levam e o erro que mais custa.
- 7 desenhos novos: três formas de girar em equipe e quatro formações de ataque e defesa.
- Regulamento oficial SUPER 6.0.3 resumido, com tabela de pontos, desempate e calculadora que compara duas equipes.
- Temporada 2027: calendário aproximado, vagas da liga sul-americana e caminho até o PGC.
- Diário de partidas: registre partidas suas, scrims ou oficiais, marque até 60 momentos no mapa e na linha do tempo da zona, e veja em que decisão e em que fase os erros se repetem.
- Aula nova, Scrims e análise de partidas. As duas trilhas da Academia estão completas.
- Zona azul: o dano por fase da ranqueada e do esports agora vem do regulamento. A espera de 10 s da fase 9 foi confirmada.
- Partidas do diário vão junto na exportação. `user.db` passou para a versão 4, com backup antes.

### Limites conhecidos

- Onde cada equipe profissional pousa e por onde gira continua sem fonte para PC. O Atlas não inventa: a página de equipes só usa números de partidas oficiais.
- As datas de 2027 são aproximadas, porque o anúncio traz só partes de mês. Formato e inscrição da liga sul-americana ainda não saíram.
- A tabela de PUBG Esports Points foi lida em publicações de terceiros e não tem todos os lugares.
- O dano da zona na partida normal segue sem valor publicado.
- O diário é preenchido à mão. O Atlas não lê replays.

## 0.7.0 (31 de dezembro de 2026): Fase 5, Academia com planos, metas e avaliação

- Meu plano: escolha até 3 dificuldades, sessões por semana, minutos e nível. O Atlas monta 4 semanas com aulas e exercícios, mede no começo e repete os mesmos testes no fim.
- 26 exercícios com instruções, o que contar, relógio com aviso sonoro, resultado anotado, gráfico e metas.
- Prova de decisão: 10 perguntas sorteadas, corrigidas pelo Atlas, com a página a reler em cada erro.
- Progresso: atividade das últimas 8 semanas e comparação entre antes e agora.
- 5 aulas novas: modo de treino, tiro longo, som, rever partidas e decidir sob pressão.
- O painel mostra a próxima sessão do plano.
- Resultados e planos vão junto na exportação. `user.db` passou para a versão 3, com backup antes.
- As respostas das perguntas das aulas não ficam mais sempre na mesma posição.
- Corrigido: o botão Tentar de novo, na tela de erro de abertura, não fazia nada.

### Limites conhecidos

- As metas são sugestão do Atlas. Não existe padrão oficial de desempenho para esses exercícios.
- O jogo não envia resultados ao Atlas: você anota o que contou. Só a Prova de decisão é automática.
- As regras do laboratório de mira e som e da arena vêm das notas da 16.2, 17.2 e 24.2. A 16.2 foi lida em uma cópia do texto oficial.

## 0.6.0 (31 de dezembro de 2026): Fase 4, inteligência tática e mochila

- Mochila: escolha armas, nível da mochila, colete, estilo e modo. O Atlas sugere munição, cura, energia e granadas dentro do espaço real, e cada quantidade pode ser ajustada.
- A escolha fica guardada e vai junto na exportação.
- Estratégias: 9 guias, com 7 tipos de rotação desenhados, leitura de zona, complexos, pontes, terceira equipe, região cercada, últimos círculos, pouso e loot, e squad.
- Combate: 6 guias, por distância, construções, campo e montanha, desvantagem, flanco e veículos.
- 6 aulas novas. As duas trilhas da Academia só têm um módulo em aberto: scrims e análise de partidas.
- Corrigido: a frag pesava 18 na ficha, valor de 2018. As notas da 6.2 passaram para 27.

### Limites conhecidos

- Cura, energia e munição de submetralhadora, metralhadora, escopeta, pistola e besta são estimativas do Atlas. Fuzil, DMR, sniper e granadas seguem o guia do Mythras.
- O peso da 9 mm é uma conta. C4, Sticky Bomb, granada de zona azul, 5.7 mm e .50 ficaram fora por falta de peso atual confirmado.
- Os guias táticos vêm da comunidade, quase todos de uma mesma fonte. Os desenhos são esquemas.
- Locais mais disputados e probabilidade de loot seguem sem fonte.

## 0.5.0 (31 de dezembro de 2026): Fase 3, Atlas com marcações, rotas e veículos

- Marcar ponto: seis tipos, nome, anotação, arrastar para mudar de lugar e desfazer ao apagar.
- Traçar rota: a pé, de carro, pela água ou pelo ar, com a distância total em linha reta. Grava a cada ponto.
- Medir: distância, rumo da bússola e, dentro do alcance, os metros para colocar no morteiro.
- Camadas novas: carros em 6 mapas, planadores em 6, postos em 6, barcos em Erangel, salas de Vikendi e bunkers de Karakin.
- Planadores: 2 fixos e 20 possíveis por mapa, como manda a nota da 43.2. As posições são da comunidade.
- Página Morteiro, com passo a passo, erros comuns e calculadora de altura.
- As marcas aparecem em Drops e Favoritos, e vão junto na exportação. O planejador de salto guarda o destino como marca.
- `user.db` passou para a versão 2, com backup antes. Arquivos exportados pela 0.4.0 continuam sendo aceitos.
- Corrigido: o primeiro clique no mapa podia rolar a página e cair no lugar errado.

### Limites conhecidos

- O guia de carros é anterior à mudança de veículos da 43.2, então os pontos são lugares para procurar, sem garantia.
- Sem fonte atual: salas de Deston e Paramo; carros em Sanhok, Karakin e Paramo.
- Morteiro: a correção de altura é uma conta de trajetória, não testada em partida. Dano por distância e presença na ranqueada atual não foram confirmados.
- Calcular a altura do alvo sozinho depende de um modelo de relevo (Fase 7). Coleções personalizadas foram para a Fase 9.

## 0.4.0 (31 de dezembro de 2026): Fase 2, fundamentos, mecânicas, acessórios e granadas

- Área Fundamentos: 12 páginas sobre zona azul, zonas especiais, cura, proteção, resgate, inventário, controles, recuo, mira, peek, movimentação e som.
- Zona azul com linha do tempo para partida normal (28:50) e ranqueada (30:10), lida dos gráficos oficiais da 42.1. Vale para mapas de 8 × 8 km.
- Área Acessórios: 29 peças com compatibilidade da ficha oficial. As porcentagens vêm das notas da 19.2 à 41.1 e trazem a atualização de origem. O filtro mostra só o que entra na arma escolhida.
- As páginas das armas agora listam os acessórios, em vez de só contar.
- Área Granadas: 7 itens com régua de alcance e dano conforme a distância. As granadas saíram da tabela de Armas, mas mantêm o mesmo identificador, então favoritos e anotações continuam valendo.
- 8 aulas novas, distribuídas nas duas trilhas.
- Blocos e tabelas podem mostrar procedência própria, para separar dado oficial de medição da comunidade.

### Sem fonte confiável, por isso fora da base

- Dano da zona azul por fase. A regra mudou na 42.1 e a KRAFTON não publicou os valores.
- Porcentagens de Compensator, Flash Hider, Suppressor e Tactical Stock.
- Duração e tamanho da nuvem de fumaça.
- Tempos atuais de sangramento e de resgate.
- Desenho do recuo de cada arma, tempos de recarga e consumo de combustível: dependem de teste reproduzível.

## 0.3.0 (31 de dezembro de 2026): drops

- Área Drops com planejador de salto: marque o destino, trace o avião e veja onde sair. Usa a faixa de 700 a 750 m, medida por um jogador (não é dado oficial).
- 59 salas secretas em Erangel, Miramar, Taego e Rondo. Existência e chave são oficiais; as posições vêm de um guia da comunidade e não foram conferidas em partida.
- Áreas com mais construções em 6 mapas, medidas pelo Atlas na imagem oficial (estimativa). Deston ficou de fora porque a areia confunde a medição; Karakin e Paramo não foram publicados.
- Fama de loot em Erangel e Miramar, com base em guias de 2018 a 2022.
- Aulas "Cair mais rápido" e "Pulos estratégicos".
- Corrigidos os nomes Kranik e Pavilka, em Vikendi.

## 0.2.0 (31 de dezembro de 2026): mapas reais

- As placas desenhadas deram lugar às imagens oficiais em alta (8192 × 8192) dos 11 mapas, com zoom, arraste, tela cheia, grade de 1 km e posição do cursor.
- De 44 para 186 locais nomeados. As posições vêm do texto da própria imagem oficial; 7 continuam aproximadas e estão marcadas assim.
- As imagens ficam em `maps/<mapa>/<nível>/<x>_<y>.webp` (blocos de 1024 px, 124 MB no total) e são servidas pelo protocolo interno `atlas://`, que só entrega imagens de mapa.
- Limite: os arquivos oficiais foram atualizados entre novembro de 2022 e outubro de 2024. Mudanças posteriores no jogo podem não aparecer. A data de cada um está na ficha do mapa.

## 0.1.0 (31 de dezembro de 2026): Fase 1

- Bancos SQLite separados para conteúdo e dados do jogador, com migrações, backup diário e recuperação automática.
- Pacotes de conteúdo com validação de fonte, a partir de páginas oficiais: 65 armas e itens, 28 veículos, 11 mapas, 6 aulas e a atualização 44.2.
- Busca por pergunta, com sinônimos, incluindo os assuntos que o Atlas ainda não cobre.
- Painel com os mapas da semana por região, trilhas de treino, favoritos e histórico.
- Favoritos, anotações, progresso, exportação e importação.
- Animação de abertura e transições, ambas configuráveis.

### Limites conhecidos

- Os números de armas são índices oficiais de 0 a 100, não unidades físicas.
- O calendário de mapas cadastrado vai até 6 de janeiro de 2027, 02:00 UTC. Depois disso o painel avisa que venceu.
- O instalador não tem assinatura digital; o Windows pode exibir um aviso do SmartScreen.
- `npm run dist` falha se o caminho da pasta do projeto for muito longo (limite de 260 caracteres do NSIS). Use uma pasta curta, como `C:\Projetos\pubg-atlas`.
