# ClipVault

Biblioteca pessoal de clipes com interface responsiva, tema escuro e detalhes em vinho.

## Recursos

- Biblioteca de vídeos com busca e filtros por categoria.
- Favoritos por clipe, filtro de favoritos e ordenação por data, nome ou tamanho.
- Criação e gerenciamento de categorias.
- Cadastro de clipes com nome, categoria e tags.
- Reprodução de vídeos em tela cheia.
- Download e exclusão de clipes.
- Exportação e importação de backup da biblioteca.
- Navegação entre Biblioteca e Configurações.
- Cache offline básico por meio de Service Worker e configuração de instalação como aplicativo.

## Arquivos

- `index.html` — estrutura das páginas e diálogos.
- `styles.css` — estilos e layout responsivo.
- `app.js` — funcionalidades da biblioteca e armazenamento.
- `sw.js` — cache e suporte offline.
- `manifest.webmanifest` — metadados para instalação como aplicativo.
- `INSTRUCOES.txt` — instruções adicionais de instalação e compatibilidade.

## Como executar

O projeto é um site estático. Para publicar:

1. Faça uma cópia de segurança do repositório atual.
2. Envie os arquivos desta pasta para a **raiz** do repositório, mantendo os nomes e a estrutura.
3. Configure a hospedagem para servir `index.html` como página inicial.
4. Faça o commit e aguarde a publicação.
5. Abra o endereço publicado em um navegador compatível.

Para testar localmente, use um servidor HTTP estático (por exemplo, a extensão Live Server do VS Code). Alguns recursos, como Service Worker, exigem HTTPS ou `localhost`.

## Armazenamento e privacidade

Os vídeos e as categorias são armazenados localmente no navegador/dispositivo. Esta versão não possui login, sincronização em nuvem ou compartilhamento automático entre aparelhos. Se os dados do navegador forem apagados, os vídeos locais podem ser perdidos. Exporte backups regularmente e guarde-os em outro local.

O banco IndexedDB utilizado é `clipvault-demo` (versão 1), e as categorias usam a chave `clipvault-categories` no `localStorage`. Esses identificadores foram mantidos para favorecer a compatibilidade com dados existentes desta versão.

## Limitações conhecidas

- A biblioteca não sincroniza entre dispositivos ou navegadores.
- O espaço disponível depende dos limites de armazenamento do navegador e do dispositivo.
- A publicação e a reprodução com arquivos reais devem ser testadas no ambiente de hospedagem de destino.

## Versão

1.1 — biblioteca aprimorada com favoritos e ordenação, preservando a base reconstruída.
