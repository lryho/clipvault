# ClipVault + VaultSearch

Versão do ClipVault com a biblioteca atual (favoritos, filtros, categorias, miniaturas e reprodução) e uma nova área de pesquisa chamada **VaultSearch**.

## O que o VaultSearch faz

- Recebe um tema digitado pelo usuário.
- Usa Cloudflare Workers AI para sugerir variações de pesquisa.
- Pesquisa vídeos no Wikimedia Commons e no Internet Archive.
- Mostra título, origem, miniatura e metadados disponíveis.
- Só oferece o botão **Baixar e importar** quando a fonte informa uma licença aberta reconhecida (domínio público, CC0, CC BY ou CC BY-SA).
- Importa o arquivo para o mesmo IndexedDB `clipvault-demo` usado pela biblioteca.
- Mantém links para a página original da fonte.

O motor não pesquisa literalmente toda a internet: ele consulta as fontes públicas integradas. Resultados sem licença identificável podem ser abertos na fonte, mas não recebem botão de download/importação.

## Estrutura

- `index.html` — páginas Biblioteca, VaultSearch e Configurações.
- `app.js` — biblioteca local e importação de vídeos.
- `styles.css` — interface.
- `vaultsearch.js` — interface e integração com o backend.
- `sw.js` — cache do site.
- `manifest.webmanifest` — metadados do PWA.
- `worker/index.js` — API de busca, IA e proxy de download.
- `worker/wrangler.toml` — configuração do Cloudflare Worker e binding de IA.

## Instalação no GitHub Pages

1. Faça backup do repositório e exporte um backup da biblioteca pelo próprio ClipVault, se essa opção estiver disponível na sua versão.
2. Copie para a raiz do repositório os arquivos `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` e `vaultsearch.js`.
3. Envie também a pasta `worker/` completa. Não coloque os arquivos principais dentro de uma subpasta.
4. Faça commit e aguarde o GitHub Pages publicar a atualização.

A biblioteca usa o banco IndexedDB `clipvault-demo`, versão 1, com a object store `clips`; os identificadores foram mantidos. Não limpe os dados do site nem apague o IndexedDB.

## Ativar a IA e as pesquisas (necessário)

O GitHub Pages hospeda apenas o frontend. Para pesquisa real, é necessário publicar o Worker. A maneira mais simples é pelo painel Cloudflare:

1. Crie/acesse uma conta Cloudflare e abra **Workers & Pages**.
2. Crie um Worker novo e escolha a opção de editar o código.
3. Copie todo o conteúdo de `worker/index.js` para o editor do Worker e publique.
4. Nas configurações do Worker, abra **Bindings** e adicione um binding do tipo **Workers AI**, com o nome exatamente `AI`. Salve e publique novamente.
5. Em **Variables and Secrets**, crie a variável `ALLOWED_ORIGIN` com a origem exata do GitHub Pages. Exemplo: `https://usuario.github.io` (sem o caminho `/repositorio`). Salve e publique novamente.
6. Copie o endereço `https://...workers.dev` que a Cloudflare forneceu.
7. Abra `vaultsearch.js` na raiz e substitua `https://SEU-WORKER.seu-subdominio.workers.dev` em `VAULTSEARCH_API` pelo endereço recebido, sem barra no final.
8. Faça commit no GitHub e atualize o site.
9. Teste abrindo `https://SEU-WORKER.workers.dev/api/health`. A resposta deve indicar `ok: true` e `aiConfigured: true`.

**Alternativa por terminal:** instale Node.js, entre na pasta `worker/`, ajuste `ALLOWED_ORIGIN` em `wrangler.toml`, execute `npx wrangler login` e `npx wrangler deploy`. O binding Workers AI já está declarado no `wrangler.toml`.

Não coloque chaves privadas no `vaultsearch.js` nem no repositório.

## Limites e segurança

- A IA e as pesquisas dependem de disponibilidade e limites do Cloudflare Workers AI, Wikimedia Commons e Internet Archive.
- O Worker permite download apenas de hosts do Wikimedia Commons e Internet Archive, e a interface só exibe importação para licenças abertas reconhecidas. Isso é uma triagem automática, não uma garantia jurídica: confira a licença e os termos da página original.
- O proxy limita arquivos a 250 MB. O navegador também precisa ter espaço livre suficiente para armazenar o vídeo no IndexedDB.
- O Worker é um endpoint público. Configure limite de requisições/Rate Limiting no painel Cloudflare antes de divulgar o site amplamente; CORS não substitui autenticação nem proteção contra abuso.
- A busca não garante que todos os resultados sejam vídeos reproduzíveis no navegador. Formatos e codecs variam.
- O site continua sem sincronização de biblioteca entre dispositivos.

## Testes realizados neste pacote

- `node --check` nos scripts frontend e backend.
- Verificação estática de IDs e arquivos referenciados pelo HTML.
- Verificação da estrutura do pacote ZIP.

Não foi possível publicar o Worker, chamar as APIs externas, validar a IA na conta Cloudflare do usuário ou testar o GitHub Pages a partir deste ambiente. A função fica operacional depois das etapas de ativação acima.
