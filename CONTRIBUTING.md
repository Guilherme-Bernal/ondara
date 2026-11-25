# Guia de contribuição

## Primeiros passos

1. Faça um fork e clone o repositório.
2. Rode `pnpm install`. Isso também ativa os hooks do Git.
3. Rode `pnpm test` para conferir que está tudo verde.

## Fluxo

- `main` está sempre estável. Use branches curtas, como `feat/esfera-de-bloch`.
- Pull requests pequenos e focados. O CI precisa passar.

## Commits

Usamos Conventional Commits, validados pelo hook. Exemplos:

    feat(quantum): adiciona a porta de Toffoli
    fix(engine): corrige a colisão nas bordas do mapa
    docs: explica o fluxo de contribuição

## Código

- TypeScript estrito, sem `any`.
- A lógica de domínio fica em pacotes puros, sem Vue e sem DOM.
- Todo comportamento novo vem com teste.

## Conteúdo científico

- Toda afirmação científica ou histórica precisa de fonte no pull request.
- Diálogos de pessoas reais são ficção fiel às ideias delas, nunca citações inventadas.
- Só pessoas falecidas aparecem como personagens.

## Assets e licença

Só envie assets criados por você ou com licença compatível (CC0, CC BY, MIT). Ao contribuir, você
concorda que seu código seja licenciado sob a AGPL-3.0-or-later.
