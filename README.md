# ClipVault + VaultSearch (sem Cloudflare)

Esta versão adiciona uma busca direta no navegador em dois acervos públicos: Wikimedia Commons e Internet Archive. Não exige Worker, Cloudflare, chave de API ou colagem de código em outro painel.

## Instalação
1. Faça backup do repositório GitHub.
2. Envie/substitua os arquivos da raiz deste pacote no repositório.
3. Publique pelo GitHub Pages.
4. Abra o site e entre em VaultSearch.

## O que faz
- Pesquisa por palavras-chave nas duas fontes.
- Mostra título, fonte e informação de licença quando disponível.
- Abre a página original e, quando a API fornece URL direta, oferece o link de download.
- Para adicionar um vídeo baixado à biblioteca, use “Adicionar vídeo” na Biblioteca.

## Limitações honestas
- Não é uma IA generativa; é uma busca multiacervo por palavras-chave, feita no navegador.
- A disponibilidade depende das APIs públicas e da conexão.
- Nem todo resultado oferece download direto. O Internet Archive abre a página do item para conferir arquivos e condições.
- A indicação de licença não é aconselhamento jurídico. Leia a licença na página original.
- Não há proxy nem conversão de vídeos.

## Preservação da biblioteca
O app.js mantém o banco IndexedDB `clipvault-demo`, versão 1, e a object store `clips`. Não limpe os dados do site nem apague o IndexedDB. Faça backup antes de atualizar.
