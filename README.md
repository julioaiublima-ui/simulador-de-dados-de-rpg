# Dados do Destino

Simulador de dados de RPG, separado do site Toca do Coelho. O motor matemático
está em `src/core/diceEngine.ts`; a página independente é `index.html`.

## Desenvolvimento

```sh
npm ci
npm test
npm run lint
npm run build
npm run dev
```

## GitHub Pages

O workflow publica o conteúdo de `dist` quando há push para `main`. No
repositório, selecione **Settings → Pages → Build and deployment → GitHub
Actions**. O endereço esperado será
`https://julioaiublima-ui.github.io/simulador-de-dados-de-rpg/`.
