# PUBG Atlas

Sistema de conhecimento tático de PUBG: BATTLEGROUNDS para Windows, em português. Projeto de fã, sem vínculo com a KRAFTON.

![Mapa de Erangel aberto em Pochinki](docs/mapa-pochinki.png)

## Instalar

1. Em [Releases](https://github.com/AsuraKingDev/pubg-atlas/releases/latest), baixe o arquivo `PUBG-Atlas-Setup`.
2. Abra o arquivo e siga o instalador.
3. Se o Windows disser que protegeu o computador, clique em **Mais informações** e depois em **Executar assim mesmo**. Isso aparece porque o instalador não tem assinatura digital.

O aplicativo avisa quando sai nota nova do jogo, mas não se atualiza sozinho. Para trocar de versão, instale a nova por cima: seus dados continuam no lugar.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Abre em modo de desenvolvimento |
| `npm test` | Testa banco, busca, rotação, backup e recuperação |
| `npm run build` e `npm run e2e` | Testa o aplicativo real, tela por tela |
| `npm run perf` | Mede abertura, troca de tela, busca e memória |
| `npm run dist` | Gera o instalador em `release/` |

## Atualizar o conteúdo

Edite ou crie arquivos em `content/`. Toda entrada precisa de `evidence` com fonte cadastrada; sem isso o pacote é recusado. Também é possível instalar um pacote JSON em Configurações, sem gerar outra versão do aplicativo. Um pacote com o mesmo nome de arquivo substitui o original.

Ao cadastrar uma atualização do jogo em `50-updates.json`, liste em `affects` as fichas que ela altera. O Atlas marca essas fichas para revisão. Os mapas da semana ficam em `40-rotation.json`.

Planejamento técnico: [docs/ARQUITETURA.md](docs/ARQUITETURA.md). Mudanças: [docs/MUDANCAS.md](docs/MUDANCAS.md).

## Créditos

- PUBG: BATTLEGROUNDS, seus nomes, mapas e imagens são © KRAFTON, Inc.
- As fontes de cada informação estão em `content/` e aparecem em cada ficha do aplicativo.
