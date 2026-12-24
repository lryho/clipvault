const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const OPEN_LICENSE = /(public.?domain|creativecommons\.org\/(licenses|publicdomain)\/(by|by-sa|zero|cc0)|cc0|cc-by|cc-by-sa)/i;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = env.ALLOWED_ORIGIN || '*';
  const allowOrigin = allowed === '*' || origin === allowed ? (allowed === '*' ? '*' : origin) : 'null';
  return { 'access-control-allow-origin': allowOrigin, 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'Content-Type', 'vary': 'Origin' };
}
function json(data, status, request, env) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: { ...JSON_HEADERS, ...corsHeaders(request, env) } });
}
function cleanQuery(value) {
  return String(value || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
}
function termsFromAI(output, original) {
  const raw = typeof output === 'string' ? output : JSON.stringify(output || '');
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]);
      const terms = Array.isArray(parsed.queries) ? parsed.queries : [];
      return [original, ...terms].map(x => cleanQuery(x)).filter(Boolean).filter((x, i, a) => a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).slice(0, 4);
    } catch {}
  }
  return [original];
}
async function expandQuery(env, query) {
  if (!env.AI) return { queries: [query], aiUsed: false };
  try {
    const answer = await env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        { role: 'system', content: 'Você é um assistente de busca de vídeos em acervos públicos. Gere até três consultas curtas e úteis em português ou inglês para encontrar vídeos sobre o tema. Não invente títulos ou URLs. Responda somente JSON: {"queries":["..."]}.' },
        { role: 'user', content: `Tema: ${query}` }
      ],
      max_tokens: 180,
      temperature: 0.2
    });
    const content = answer?.response || answer?.result?.response || answer;
    return { queries: termsFromAI(content, query), aiUsed: true };
  } catch (error) {
    console.error('Workers AI unavailable:', error);
    return { queries: [query], aiUsed: false };
  }
}
async function searchCommons(query) {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: `filetype:video ${query}`, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '640', format: 'json', origin: '*' });
  const response = await fetch(url, { headers: { 'user-agent': 'ClipVault-VaultSearch/1.0 (personal media search)' } });
  if (!response.ok) throw new Error('Wikimedia Commons indisponível.');
  const data = await response.json();
  return Object.values(data.query?.pages || {}).map(page => {
    const info = page.imageinfo?.[0] || {};
    const meta = info.extmetadata || {};
    const license = meta.LicenseShortName?.value || meta.UsageTerms?.value || '';
    const original = info.url || '';
    const extension = (original.split('?')[0].split('.').pop() || '').toLowerCase();
    const video = /^(video\/|application\/ogg)/i.test(info.mime || '') || ['webm', 'ogv', 'ogg', 'mp4'].includes(extension);
    if (!video) return null;
    const open = OPEN_LICENSE.test(license) || OPEN_LICENSE.test(meta.LicenseUrl?.value || '');
    const pageTitle = page.title || 'Vídeo do Wikimedia Commons';
    const sourceUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, '_'))}`;
    return {
      id: `commons:${page.pageid}`, title: pageTitle.replace(/^File:/, ''), source: 'Wikimedia Commons', sourceUrl,
      thumbnail: info.thumburl || '', size: info.size || 0, resolution: info.width && info.height ? `${info.width}×${info.height}` : '',
      license: license || 'Licença não identificada', downloadUrl: open ? original : '', extension: extension || 'webm'
    };
  }).filter(Boolean);
}
async function searchArchive(query) {
  const url = new URL('https://archive.org/advancedsearch.php');
  url.search = new URLSearchParams({ q: `mediatype:movies AND (${query})`, fl: 'identifier,title,description,year', rows: '8', page: '1', output: 'json' });
  const response = await fetch(url);
  if (!response.ok) throw new Error('Internet Archive indisponível.');
  const data = await response.json();
  const docs = data.response?.docs || [];
  const items = await Promise.all(docs.slice(0, 6).map(async doc => {
    try {
      const metaResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`);
      if (!metaResponse.ok) throw new Error('metadata');
      const meta = await metaResponse.json();
      const license = meta.metadata?.licenseurl || meta.metadata?.rights || '';
      const files = (meta.files || []).filter(file => {
        const format = String(file.format || '').toLowerCase();
        const name = String(file.name || '').toLowerCase();
        return !file.source && (format.includes('mpeg4') || format.includes('h.264') || format.includes('ogg video') || /\.(mp4|webm|ogv)$/.test(name));
      }).sort((a, b) => (Number(a.size) || Infinity) - (Number(b.size) || Infinity));
      const file = files[0];
      const open = Boolean(file && OPEN_LICENSE.test(String(license)));
      return {
        id: `archive:${doc.identifier}`, title: doc.title || doc.identifier, source: 'Internet Archive',
        sourceUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
        thumbnail: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
        size: Number(file?.size) || 0, license: license || 'Licença não identificada',
        downloadUrl: open ? `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${encodeURIComponent(file.name)}` : '',
        extension: file?.name?.split('.').pop()?.toLowerCase() || 'mp4'
      };
    } catch { return { id: `archive:${doc.identifier}`, title: doc.title || doc.identifier, source: 'Internet Archive', sourceUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`, thumbnail: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`, license: 'Licença não verificada', downloadUrl: '' }; }
  }));
  return items;
}
async function handleSearch(request, env) {
  const url = new URL(request.url);
  const query = cleanQuery(url.searchParams.get('q'));
  const source = url.searchParams.get('source') || 'all';
  if (query.length < 2) return json({ error: 'Digite pelo menos dois caracteres.' }, 400, request, env);
  if (!['all', 'commons', 'archive'].includes(source)) return json({ error: 'Fonte inválida.' }, 400, request, env);
  const expanded = await expandQuery(env, query);
  const queries = expanded.queries.slice(0, 4);
  const jobs = [];
  if (source === 'all' || source === 'commons') jobs.push((async () => {
    const results = await Promise.all(queries.slice(0, 3).map(searchCommons));
    return results.flat();
  })());
  if (source === 'all' || source === 'archive') jobs.push((async () => {
    const results = await Promise.all(queries.slice(0, 2).map(searchArchive));
    return results.flat();
  })());
  const settled = await Promise.allSettled(jobs);
  const results = settled.filter(x => x.status === 'fulfilled').flatMap(x => x.value);
  const unique = [...new Map(results.map(item => [item.id, item])).values()].slice(0, 36);
  const failed = settled.some(x => x.status === 'rejected');
  return json({ query, aiUsed: expanded.aiUsed, expandedQueries: queries, total: unique.length, sources: [...new Set(unique.map(x => x.source))], results: unique, warning: failed ? 'Uma das fontes não respondeu; os demais resultados foram mantidos.' : '' }, 200, request, env);
}
async function handleDownload(request, env) {
  const url = new URL(request.url);
  const raw = url.searchParams.get('url');
  if (!raw) return json({ error: 'URL de download ausente.' }, 400, request, env);
  let target;
  try { target = new URL(raw); } catch { return json({ error: 'URL inválida.' }, 400, request, env); }
  const hostAllowed = target.protocol === 'https:' && (target.hostname === 'upload.wikimedia.org' || target.hostname === 'archive.org' || target.hostname.endsWith('.archive.org'));
  if (!hostAllowed) return json({ error: 'Esta origem não está autorizada para download pelo VaultSearch.' }, 403, request, env);
  const upstream = await fetch(target.toString(), { headers: { 'user-agent': 'ClipVault-VaultSearch/1.0' } });
  if (!upstream.ok) return json({ error: `A fonte recusou o download (${upstream.status}).` }, upstream.status, request, env);
  const length = Number(upstream.headers.get('content-length') || 0);
  if (length > 250 * 1024 * 1024) return json({ error: 'O arquivo excede o limite de 250 MB.' }, 413, request, env);
  const requestedName = (url.searchParams.get('name') || 'clipvault-video').replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 90);
  const extension = target.pathname.split('.').pop()?.replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'video';
  const headers = new Headers(corsHeaders(request, env));
  headers.set('content-type', upstream.headers.get('content-type') || 'application/octet-stream');
  headers.set('content-disposition', `attachment; filename="${requestedName}.${extension}"`);
  headers.set('cache-control', 'no-store');
  if (length) headers.set('content-length', String(length));
  return new Response(upstream.body, { status: 200, headers });
}
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    const url = new URL(request.url);
    if (url.pathname === '/api/health') return json({ ok: true, service: 'VaultSearch', aiConfigured: Boolean(env.AI) }, 200, request, env);
    if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405, request, env);
    try {
      if (url.pathname === '/api/search') return await handleSearch(request, env);
      if (url.pathname === '/api/download') return await handleDownload(request, env);
      return json({ error: 'Rota não encontrada.' }, 404, request, env);
    } catch (error) {
      console.error(error);
      return json({ error: 'Erro ao consultar as fontes. Tente novamente em instantes.' }, 502, request, env);
    }
  }
};
