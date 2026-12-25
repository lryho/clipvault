# ClipVault — Biblioteca aprimorada

Atualização incremental baseada na versão **Vídeo em Tela Cheia**. Esta atualização não substitui a estrutura HTML do projeto e não cria um banco de dados novo.

## Novidades desta versão

- Filtro rápido para mostrar todos os clipes ou somente os favoritos.
- Botão para marcar/desmarcar cada clipe como favorito.
- Ordenação por mais recentes, mais antigos, nome (A–Z) e tamanho.
- Contagem de favoritos na biblioteca.
- Mantém as miniaturas automáticas e a reprodução em visualizador central da versão-base.
- Mantém as categorias personalizadas, busca, download e exclusão.

## Como atualizar com segurança

1. Faça backup do repositório atual no GitHub.
2. Na raiz do repositório, substitua **somente** `app.js`, `styles.css` e `sw.js` pelos arquivos deste pacote.
3. Não substitua nem apague `index.html`, `manifest.webmanifest` ou outros arquivos existentes.
4. Faça o commit e aguarde a publicação.
5. Abra o site e atualize a página. Se a versão antiga continuar aparecendo, feche e abra novamente o navegador para atualizar o cache do aplicativo.

## Compatibilidade e armazenamento

- O banco IndexedDB continua sendo `clipvault-demo`, versão 1.
- A object store continua sendo `clips`.
- As categorias continuam na chave `clipvault-categories` do `localStorage`.
- O favorito é salvo como uma propriedade (`favorite`) no próprio registro do clipe. Não há migração destrutiva nem exclusão de vídeos.
- Os vídeos continuam armazenados localmente no navegador e não são enviados para um servidor.

## Importante

Não limpe os dados do site, não apague o IndexedDB e não desinstale o aplicativo durante a atualização. Isso pode remover os vídeos armazenados localmente. Faça e guarde backups regularmente.

## Testes realizados

- Verificação de sintaxe JavaScript com `node --check`.
- Verificação estática dos seletores e IDs esperados na estrutura HTML já utilizada pelo ClipVault.

A publicação no GitHub Pages e a reprodução de arquivos reais precisam ser confirmadas no dispositivo e navegador em que o ClipVault é usado.
