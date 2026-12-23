# Relatório de situação — Dados do Destino

**Data:** 22 de dezembro de 2026

**Repositório:** [simulador-de-dados-de-rpg](https://github.com/julioaiublima-ui/simulador-de-dados-de-rpg)

## Resumo

O simulador standalone está separado da Toca do Coelho e tem motor matemático,
controles de rolagem, personalização, armazenamento local, animação física e
testes automatizados. A fórmula de vantagem/desvantagem agora é apresentada em
linguagem legível, sem expor a notação interna `kh1`/`kl1`.

Os testes, o lint e o build locais passaram. O commit foi enviado para `main`,
o workflow do GitHub Actions concluiu o deploy e a versão publicada foi
verificada no navegador.

## O que foi feito

- **Motor matemático:** suporta D4, D6, D8, D10, D12, D20 e D%; valida fórmulas,
  separa resultado natural de modificadores e implementa vantagem/desvantagem.
- **Fórmula e modificador:** a fórmula é montada pelos controles e não pode ser
  editada diretamente. O modificador só muda pelos botões `+`/`−`. A tela,
  o detalhamento e o texto copiado descrevem vantagem e desvantagem por extenso.
- **Resultado visual:** os valores sorteados alimentam os dados desenhados; a
  face final é alinhada ao resultado calculado.
- **Animação e áudio:** a física usa `cannon-es` para gravidade e colisões entre
  dados e com a mesa. O áudio é procedural e as configurações permitem controlar
  animação, velocidade e volume.
- **Personalização:** tema global e individual por modelo, cores, material,
  acabamento, transparência e imagens para todas as faces ou para faces
  específicas.
- **Persistência:** configurações são mantidas no navegador; imagens são
  armazenadas no IndexedDB e suas referências no `localStorage`.
- **Interface móvel:** os controles e seletores foram ajustados para telas
  estreitas, incluindo o layout verificado em 320 px.
- **Documentação e testes:** README atualizado e testes para motor, geometria,
  física, persistência, imagens e integração da interface.

## Validação realizada

- `npm test`: **39 testes aprovados**.
- `npm run lint`: aprovado.
- `npm run build`: aprovado.
- Teste funcional local: vantagem exibiu
  `2d20 (vantagem: mantém o maior)`; uma rolagem de exemplo obteve 7 e 4, manteve
  7 e apresentou total 7. A interface não expôs `kh1`.
- GitHub Actions: [execução de publicação nº 3](https://github.com/julioaiublima-ui/simulador-de-dados-de-rpg/actions/runs/51205359291)
  concluiu com sucesso para o commit `ac8ba8d`.
- Teste funcional publicado: a página carregou com fórmula `1d20` somente para
  leitura; vantagem exibiu `2d20 (vantagem: mantém o maior)`. Os dados 9 e 14
  produziram total 14, mantendo o maior.

## O que falta fazer antes de considerar o teste funcional completo

1. Fazer uma rodada manual com todos os modelos, múltiplos dados, modificadores
   positivos e negativos, limites e combinações de regras.
2. Testar importação, aplicação, cancelamento, remoção e persistência de imagens
   globais e por face, inclusive após recarregar a página.
3. Repetir a verificação visual em celular, tablet e desktop e nos navegadores
   usados pelo público.
4. Verificar áudio, animação, movimento reduzido e sincronização da face final
   em uma sessão completa no navegador.

## O que ainda precisa de revisão

- A interface usa Canvas 2D com física; **modelos GLB e renderização 3D não
  fazem parte desta versão standalone**.
- As imagens e preferências ficam somente no navegador atual; não há
  sincronização entre dispositivos nem cópia de segurança integrada.
- Os testes automatizados cobrem os módulos e regras principais, mas não
  substituem testes end-to-end visuais em navegadores reais.
- Confirmar o comportamento de armazenamento em navegadores com IndexedDB
  indisponível ou espaço limitado, e a recuperação de preferências antigas.

## Melhorias possíveis, fora do bloqueio de publicação

- Adicionar testes Playwright de ponta a ponta ao workflow, incluindo rolagem,
  fórmula, personalização, persistência e tamanhos de tela.
- Oferecer exportação/importação de configurações e imagens para cópia de
  segurança, mantendo o funcionamento local como padrão.
- Fazer uma revisão de acessibilidade por teclado, leitores de tela, contraste
  e preferências de movimento reduzido.
- Medir desempenho em celulares de entrada com muitos dados e imagens grandes.
- Avaliar integração de GLB como etapa independente, caso a prioridade passe a
  ser substituir ou complementar os dados desenhados em Canvas.
