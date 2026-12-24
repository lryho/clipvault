/* Configure aqui a URL pública do seu Cloudflare Worker, depois de publicá-lo. */
const VAULTSEARCH_API = 'https://SEU-WORKER.seu-subdominio.workers.dev';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const form = $('#vaultSearchForm');
  if (!form) return;

  // Navegação das páginas do ClipVault, incluindo a nova seção.
  document.querySelectorAll('.nav-item[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.dataset.page;
      document.querySelectorAll('.page').forEach((page) => {
        const active = page.id === target;
        page.hidden = !active;
        page.classList.toggle('active', active);
      });
      document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('selected', item === button));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const queryInput = $('#vaultSearchQuery');
  const sourceSelect = $('#vaultSearchSource');
  const status = $('#vaultSearchStatus');
  const results = $('#vaultSearchResults');
  const submit = $('#vaultSearchSubmit');

  function setStatus(message) { status.textContent = message; }
  function safeText(value, fallback = 'Não informado') {
    return typeof value === 'string' && value.trim() ? value.trim() : fallback;
  }
  function createResult(item) {
    const card = document.createElement('article');
    card.className = 'vault-result';
    const thumb = document.createElement('div');
    thumb.className = 'vault-result-thumb';
    if (item.thumbnail) {
      const image = document.createElement('img');
      image.src = item.thumbnail;
      image.alt = '';
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.onerror = () => { image.remove(); thumb.textContent = '▣'; };
      thumb.append(image);
    } else thumb.textContent = '▣';

    const content = document.createElement('div');
    content.className = 'vault-result-content';
    const title = document.createElement('h3');
    title.textContent = safeText(item.title, 'Vídeo sem título');
    const meta = document.createElement('div');
    meta.className = 'vault-result-meta';
    const details = [safeText(item.source), item.duration ? `${Math.round(item.duration)} s` : '', item.resolution || '', item.size ? `${(item.size / 1048576).toFixed(1)} MB` : ''].filter(Boolean);
    meta.textContent = details.join(' · ');
    const license = document.createElement('span');
    license.className = `vault-result-license${item.downloadUrl ? '' : ' restricted'}`;
    license.textContent = item.downloadUrl ? `Download indicado · ${safeText(item.license, 'Licença aberta')}` : safeText(item.license, 'Download não confirmado');
    const actions = document.createElement('div');
    actions.className = 'vault-result-actions';
    const sourceLink = document.createElement('a');
    sourceLink.href = item.sourceUrl;
    sourceLink.target = '_blank';
    sourceLink.rel = 'noopener noreferrer';
    sourceLink.textContent = 'Ver fonte';
    actions.append(sourceLink);

    if (item.downloadUrl) {
      const downloadButton = document.createElement('button');
      downloadButton.type = 'button';
      downloadButton.className = 'primary';
      downloadButton.textContent = 'Baixar e importar';
      downloadButton.addEventListener('click', async () => {
        if (!window.clipVaultImportRemote) {
          setStatus('A biblioteca ainda não terminou de carregar. Atualize a página e tente novamente.');
          return;
        }
        downloadButton.disabled = true;
        downloadButton.textContent = 'Baixando…';
        try {
          await window.clipVaultImportRemote(item, VAULTSEARCH_API);
          downloadButton.textContent = 'Adicionado à biblioteca';
          setStatus(`“${item.title}” foi importado para sua biblioteca.`);
        } catch (error) {
          console.error(error);
          downloadButton.disabled = false;
          downloadButton.textContent = 'Tentar novamente';
          setStatus(error.message || 'Não foi possível baixar este arquivo. Abra a fonte para conferir a disponibilidade.');
        }
      });
      actions.append(downloadButton);
    }
    content.append(title, meta, license, actions);
    card.append(thumb, content);
    return card;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = queryInput.value.trim();
    if (!query) return;
    if (!VAULTSEARCH_API.startsWith('https://') || VAULTSEARCH_API.includes('SEU-WORKER')) {
      setStatus('O mecanismo de pesquisa ainda não está conectado. Publique o Worker incluído no pacote e configure sua URL em vaultsearch.js.');
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Pesquisando…';
    results.replaceChildren();
    setStatus('A IA está interpretando o tema e consultando as fontes conectadas…');
    try {
      const response = await fetch(`${VAULTSEARCH_API}/api/search?q=${encodeURIComponent(query)}&source=${encodeURIComponent(sourceSelect.value)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `Erro de pesquisa (${response.status}).`);
      if (payload.aiUsed) setStatus(`A IA expandiu sua pesquisa. ${payload.total} resultado(s) encontrado(s) em ${payload.sources.join(' e ')}.${payload.warning ? ` ${payload.warning}` : ''}`);
      else setStatus(`Pesquisa concluída sem expansão por IA. ${payload.total} resultado(s) encontrado(s).${payload.warning ? ` ${payload.warning}` : ''}`);
      if (!payload.results?.length) {
        const empty = document.createElement('div');
        empty.className = 'empty';
        empty.innerHTML = '<div class="empty-icon">⌕</div><h2>Nenhum vídeo encontrado</h2><p>Tente outro termo ou selecione todas as fontes.</p>';
        results.append(empty);
      } else payload.results.forEach((item) => results.append(createResult(item)));
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Não foi possível conectar ao mecanismo de pesquisa.');
    } finally {
      submit.disabled = false;
      submit.textContent = 'Pesquisar';
    }
  });
})();
