# Dados do Destino

Simulador standalone de dados de RPG, separado do site Toca do Coelho. A
interface usa Canvas 2D para desenhar e animar os modelos; o motor matemático
em `src/core/diceEngine.ts` executa as fórmulas sem `eval()`.

## Modelos e rolagens

Modelos disponíveis: D4, D6, D8, D10, D12, D20 e D%.

Escolha o modelo do dado; ao trocar para um modelo sem dados ativos, um dado do
modelo atual é convertido para o selecionado, mantendo a quantidade total.
Use os botões `+` e `−` para ajustar quantidades, selecione a regra e ajuste o
modificador pelos botões `+` e `−`. A fórmula é montada automaticamente e não
pode ser editada diretamente. A vantagem e a desvantagem aparecem por extenso
na fórmula, em vez de usar códigos técnicos:

- `1d20` — um D20.
- `2d6` — soma dois D6.
- `2d20 (vantagem: mantém o maior)` — rola dois D20 e mantém o maior.
- `2d20 (desvantagem: mantém o menor)` — rola dois D20 e mantém o menor.
- `1d20 + 5` ou `1d20 − 3` — modificador positivo ou negativo.
- `3d8 + 2` — combina dados e modificador.

Vantagem e desvantagem geram pelo menos dois D20 e mantêm o maior ou o menor.
As opções de regra da interface são rolagem normal, vantagem e desvantagem.
Fórmulas rejeitam modelos não suportados, quantidades inválidas e resultados
fora dos limites antes de iniciar a rolagem.

O D% tem dez faces identificadas de 10 a 90 e 00. Internamente, 00 corresponde
ao resultado 100; em rolagens de vários dados, os valores percentuais são
somados normalmente.

## Aparência e imagens

As cores, o material, o acabamento, a transparência e a textura podem ser
definidos para o tema global ou para cada modelo. Configurações específicas
substituem apenas os valores correspondentes do tema global.

Para importar imagens:

1. Abra **Aparência dos dados** e escolha **Tema global** ou **Por dado**.
2. Se escolher **Por dado**, selecione o modelo.
3. Em **Imagem em todas as faces**, selecione PNG, JPEG ou WebP (até 5 MB e
   16 milhões de pixels), confira a prévia e confirme **Aplicar em todas as
   faces**.
4. Para personalizar uma face, use **Face sendo editada**, selecione o valor,
   escolha a imagem em **Imagem desta face** e confirme. Imagens específicas
   substituem a imagem geral somente naquela face.
5. Ajuste escala, posição, rotação e **Preencher a face** / **Manter imagem
   inteira**. Remover a imagem específica faz a face herdar a imagem geral.
6. A numeração pode ser exibida ou ocultada em **Configurações avançadas**.

As imagens são guardadas como `Blob` no IndexedDB. O tema e as referências das
imagens ficam no `localStorage`; imagens antigas em Base64 são migradas para o
IndexedDB sem apagar a versão anterior antes de salvar as novas referências.
As configurações de som, animação, velocidade, brilho e zoom também persistem
neste navegador. Os dados não são sincronizados entre dispositivos.

## Áudio, física e limitações conhecidas

O som procedural só é iniciado após uma ação do usuário e pode ser desativado
ou silenciado. A animação usa `cannon-es` para simular dados convexos, gravidade,
colisões com a mesa e entre dados. Depois que o movimento termina, a orientação
é alinhada à face correspondente ao resultado do motor matemático. Os modelos
continuam sendo desenhados em Canvas 2D; a física não altera valores nem
modificadores da rolagem.

## Desenvolvimento e validação

Requer Node.js e npm:

```sh
npm ci
npm test
npm run lint
npm run build
npm run dev
```

Os testes cobrem o motor de fórmulas, geometrias e valores dos modelos,
configurações de aparência, validação de imagens, IndexedDB e migração de dados
legados.

## Publicação

O workflow `.github/workflows/deploy.yml` executa testes, lint e build e publica
`dist` no GitHub Pages após push para `main`. Configure o Pages para usar
**Settings → Pages → Build and deployment → GitHub Actions**.

Simulador publicado:
<https://julioaiublima-ui.github.io/simulador-de-dados-de-rpg/>
