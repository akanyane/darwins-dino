# Darwin's Dino

Uma população de dinossauros aprende a jogar o jogo do dinossauro por neuroevolução, ao vivo no navegador. **Jogue em https://akanyane.github.io/darwins-dino/**. O Modo Desafio já vem com um campeão treinado (`src/ai/champion.json`).

Rede neural e algoritmo genético são escritos do zero, sem bibliotecas de ML.

```sh
bun install
bun run dev      # desenvolvimento
bun run build    # checagem de tipos + build em dist/
```

## Como funciona

1. Cada geração joga em 3 mapas inéditos, iguais para todos. A nota de cada dinossauro é a média dos três.
2. A cada tick, cada dinossauro lê 5 valores e sua rede (5 → 8 tanh → 3) escolhe pular, abaixar ou correr.
3. Um mapa acaba quando todos morrem ou após 10.000 ticks. Depois do terceiro, os 5% melhores passam intactos. O resto nasce por torneio, crossover e mutação, mais 5% de indivíduos novos.

## Aprender errando

Além da evolução, há um modo com aprendizado por reforço (Double DQN). Um único dinossauro joga, e a rede (5 → 16 tanh → 3) estima quanto cada ação rende no futuro. A cada decisão ele treina com experiências sorteadas da memória, com retropropagação escrita à mão. As batidas ficam em uma memória separada, para não serem esquecidas quando ele passa a jogar bem.

Como o desempenho oscila, a cada 10 tentativas o cérebro faz uma prova em 5 mapas inéditos, sem treinar, e a melhor versão fica guardada. É ela que o botão de salvar grava. No Modo Desafio dá para escolher o adversário: o campeão do jogo ou os seus cérebros gravados.

## Estrutura

| Pasta | Papel |
| --- | --- |
| `src/game/` | Física, mapa, obstáculos e colisão. Não conhece a IA nem o DOM. |
| `src/ai/` | Rede neural, algoritmo genético, aprendizado por reforço, sentidos e gravação do cérebro. |
| `src/app/` | Modos de jogo (`Session`), loop de passo fixo e entrada humana. |
| `src/ui/` | Desenho nos canvas, HUD e controles. |

Para calibrar, comece por `src/game/constants.ts` (física) e pelo topo de `src/ai/GeneticAlgorithm.ts` (evolução). Mudar o número de neurônios em `src/ai/brain.ts` torna cérebros gravados incompatíveis, e eles passam a ser ignorados.

## Releases

O [release-please](https://github.com/googleapis/release-please) cuida da versão, do `CHANGELOG.md` e das releases no GitHub, a partir das mensagens de commit na `main`:

| Commit | Efeito na versão (antes da 1.0) |
| --- | --- |
| `fix: ...` | 0.1.0 → 0.1.1 |
| `feat: ...` | 0.1.0 → 0.2.0 |
| `feat!: ...` | 0.1.0 → 0.2.0, marcado como quebra de compatibilidade |

Ele mantém um pull request de release aberto. Ao fazer o merge, a tag e a release são criadas, com o build em `.zip` anexado, e o site no GitHub Pages é atualizado. Para publicar sem lançar versão, rode o workflow **Site** manualmente na aba Actions.

Requer, em **Settings > Actions > General**, a opção "Allow GitHub Actions to create and approve pull requests".
