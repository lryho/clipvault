const $=s=>document.querySelector(s);
const grid=$('#grid'), input=$('#fileInput'), dialog=$('#clipDialog');
const categoriesDialog=$('#categoriesDialog');
const DEFAULT_CATEGORIES=['Anime','Séries','Filmes','Outro'];
let categories=loadCategories(), clips=[], pendingFile=null, activeFilter='all';
let libraryView='all', librarySort='newest';
const thumbnailJobs=new Set();
const previewUrls=new Set();
const dbReq=indexedDB.open('clipvault-demo',1);
dbReq.onupgradeneeded=()=>dbReq.result.createObjectStore('clips',{keyPath:'id',autoIncrement:true});
dbReq.onsuccess=()=>{const tx=dbReq.result.transaction('clips','readonly');tx.objectStore('clips').getAll().onsuccess=e=>{clips=e.target.result;render()}};
function loadCategories(){
  try { const saved=JSON.parse(localStorage.getItem('clipvault-categories')); return Array.isArray(saved)&&saved.length?saved:DEFAULT_CATEGORIES.slice(); }
  catch { return DEFAULT_CATEGORIES.slice(); }
}
function saveCategories(){localStorage.setItem('clipvault-categories',JSON.stringify(categories));}
function persist(clip){
  const tx=dbReq.result.transaction('clips','readwrite');
  tx.objectStore('clips').add(clip).onsuccess=e=>{
    clip.id=e.target.result;
    clips.push(clip);
    render();
    generateThumbnail(clip);
  };
}
function generateThumbnail(clip){
  if(!clip?.blob || clip.thumbnail || thumbnailJobs.has(clip.id)) return;
  thumbnailJobs.add(clip.id);
  const video=document.createElement('video');
  const sourceUrl=URL.createObjectURL(clip.blob);
  let finished=false;
  let timeoutId;
  const finish=(thumbnail=null)=>{
    if(finished)return;
    finished=true;
    if(timeoutId)clearTimeout(timeoutId);
    URL.revokeObjectURL(sourceUrl);
    thumbnailJobs.delete(clip.id);
    if(!thumbnail || !clips.some(item=>item.id===clip.id))return;
    clip.thumbnail=thumbnail;
    try{
      const tx=dbReq.result.transaction('clips','readwrite');
      tx.objectStore('clips').put(clip);
      tx.oncomplete=()=>{
        const card=Array.from(grid.querySelectorAll('.card')).find(node=>node.dataset.clipId===String(clip.id));
        const currentThumb=card?.querySelector('.thumb');
        if(currentThumb && !currentThumb.querySelector('.clip-preview-video')){
          const image=document.createElement('img');
          image.className='clip-thumbnail';
          image.src=thumbnail;
          image.alt=`Frame de prévia: ${clip.name}`;
          const placeholder=currentThumb.querySelector('.thumb-placeholder');
          if(placeholder)placeholder.replaceWith(image);
          else currentThumb.prepend(image);
        }
      };
    }catch(error){
      console.warn('Não foi possível guardar a miniatura:',error);
    }
  };
  const captureFrame=()=>{
    try{
      if(!video.videoWidth || !video.videoHeight)return finish();
      const maxWidth=480;
      const scale=Math.min(1,maxWidth/video.videoWidth);
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      const context=canvas.getContext('2d');
      context.drawImage(video,0,0,canvas.width,canvas.height);
      finish(canvas.toDataURL('image/jpeg',0.74));
    }catch(error){
      console.warn('Não foi possível gerar a miniatura:',error);
      finish();
    }
  };
  video.muted=true;
  video.playsInline=true;
  video.preload='metadata';
  video.addEventListener('loadeddata',()=>{
    const duration=Number.isFinite(video.duration)?video.duration:0;
    const frameTime=duration>0.6?Math.min(1,duration*0.15):0;
    if(frameTime>0.05){
      video.addEventListener('seeked',captureFrame,{once:true});
      try{video.currentTime=frameTime}catch{captureFrame()}
    }else captureFrame();
  },{once:true});
  video.addEventListener('error',()=>finish(),{once:true});
  timeoutId=setTimeout(()=>finish(),12000);
  video.src=sourceUrl;
  video.load();
}
function clearPreviewUrls(){
  previewUrls.forEach(url=>URL.revokeObjectURL(url));
  previewUrls.clear();
}
function playClipPreview(clip){
  // Abre o vídeo em um visualizador central, sem limitar a imagem ao cartão.
  let viewer=document.querySelector('#clipViewer');
  if(!viewer){
    viewer=document.createElement('div');
    viewer.id='clipViewer';
    viewer.className='clip-viewer';
    viewer.innerHTML=`<div class="clip-viewer-panel" role="dialog" aria-modal="true" aria-label="Reprodutor de clipe"><div class="clip-viewer-head"><span class="clip-viewer-title"></span><button type="button" class="clip-viewer-close" aria-label="Fechar vídeo">✕</button></div><video class="clip-viewer-video" controls playsinline></video></div>`;
    document.body.append(viewer);
    viewer.addEventListener('click',event=>{if(event.target===viewer)closeClipViewer()});
    viewer.querySelector('.clip-viewer-close').addEventListener('click',closeClipViewer);
    document.addEventListener('keydown',event=>{if(event.key==='Escape')closeClipViewer()});
  }
  const video=viewer.querySelector('video');
  const url=URL.createObjectURL(clip.blob);
  if(viewer.dataset.url)URL.revokeObjectURL(viewer.dataset.url);
  viewer.dataset.url=url;
  viewer.querySelector('.clip-viewer-title').textContent=clip.name;
  video.pause();video.removeAttribute('src');video.load();
  video.src=url;video.currentTime=0;
  viewer.classList.add('open');
  document.body.classList.add('viewer-open');
  const playback=video.play();
  if(playback?.catch)playback.catch(()=>{});
}
function closeClipViewer(){
  const viewer=document.querySelector('#clipViewer');
  if(!viewer)return;
  const video=viewer.querySelector('video');
  video.pause();video.removeAttribute('src');video.load();
  if(viewer.dataset.url){URL.revokeObjectURL(viewer.dataset.url);delete viewer.dataset.url;}
  viewer.classList.remove('open');
  document.body.classList.remove('viewer-open');
}

function createLibraryControls(){
  if(document.querySelector('#libraryTools')) return;
  const categoryBar=document.querySelector('.category-bar');
  if(!categoryBar) return;
  const tools=document.createElement('section');
  tools.id='libraryTools';
  tools.className='library-tools';
  tools.setAttribute('aria-label','Ferramentas da biblioteca');
  tools.innerHTML=`
    <div class="library-view-switch" role="group" aria-label="Exibir clipes">
      <button type="button" class="library-view active" data-library-view="all">Todos</button>
      <button type="button" class="library-view" data-library-view="favorites">★ Favoritos</button>
    </div>
    <label class="sort-control">Ordenar por
      <select id="librarySort" aria-label="Ordenar clipes">
        <option value="newest">Mais recentes</option>
        <option value="oldest">Mais antigos</option>
        <option value="name">Nome (A–Z)</option>
        <option value="size">Maior tamanho</option>
      </select>
    </label>`;
  categoryBar.insertAdjacentElement('afterend',tools);
  tools.querySelectorAll('[data-library-view]').forEach(button=>{
    button.addEventListener('click',()=>{
      libraryView=button.dataset.libraryView;
      tools.querySelectorAll('[data-library-view]').forEach(item=>item.classList.toggle('active',item===button));
      render();
    });
  });
  tools.querySelector('#librarySort').addEventListener('change',event=>{
    librarySort=event.target.value;
    render();
  });
}
function setFavorite(clip){
  const previous=Boolean(clip.favorite);
  clip.favorite=!previous;
  const tx=dbReq.result.transaction('clips','readwrite');
  tx.objectStore('clips').put(clip);
  tx.oncomplete=render;
  tx.onerror=()=>{clip.favorite=previous;alert('Não foi possível atualizar o favorito. Tente novamente.');render()};
}
function sortClips(items){
  const sorted=items.slice();
  if(librarySort==='oldest') sorted.sort((a,b)=>(a.added||0)-(b.added||0));
  else if(librarySort==='name') sorted.sort((a,b)=>(a.name||'').localeCompare(b.name||'', 'pt-BR',{sensitivity:'base'}));
  else if(librarySort==='size') sorted.sort((a,b)=>(b.size||0)-(a.size||0));
  else sorted.sort((a,b)=>(b.added||0)-(a.added||0));
  return sorted;
}
function refreshCategoryControls(){
  const filters=$('#filters'), select=$('#clipCategory');
  filters.innerHTML='';
  const all=document.createElement('button');all.className='chip';all.dataset.filter='all';all.textContent='Todos';filters.append(all);
  categories.forEach(name=>{const b=document.createElement('button');b.className='chip';b.dataset.filter=name;b.textContent=name;filters.append(b)});
  filters.querySelectorAll('.chip').forEach(b=>{b.classList.toggle('active',b.dataset.filter===activeFilter);b.onclick=()=>{activeFilter=b.dataset.filter;refreshCategoryControls();render()}});
  select.innerHTML='';
  categories.forEach(name=>{const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o)});
  if(!categories.includes(activeFilter)&&activeFilter!=='all')activeFilter='all';
}
function renderCategoryManager(){
  const list=$('#categoryList');list.innerHTML='';
  categories.forEach((name,index)=>{
    const row=document.createElement('div');row.className='category-row';
    const label=document.createElement('span');label.textContent=name;
    const actions=document.createElement('div');actions.className='category-row-actions';
    const rename=document.createElement('button');rename.className='ghost';rename.textContent='Renomear';rename.onclick=()=>{
      const next=prompt('Novo nome da categoria:',name);if(next===null)return;
      const clean=next.trim();if(!clean||categories.some((x,i)=>i!==index&&x.toLowerCase()===clean.toLowerCase())){alert('Nome vazio ou já utilizado.');return}
      categories[index]=clean;clips.forEach(c=>{if(c.category===name)c.category=clean});saveCategories();refreshCategoryControls();renderCategoryManager();render();
      const tx=dbReq.result.transaction('clips','readwrite');const store=tx.objectStore('clips');clips.forEach(c=>store.put(c));
    };
    const del=document.createElement('button');del.className='ghost danger';del.textContent='Excluir';del.onclick=()=>{
      if(!confirm(`Excluir “${name}”? Os vídeos não serão apagados; ficarão como “Sem categoria”.`))return;
      clips.forEach(c=>{if(c.category===name)c.category='Sem categoria'});
      const tx=dbReq.result.transaction('clips','readwrite');const store=tx.objectStore('clips');clips.forEach(c=>store.put(c));
      categories=categories.filter(x=>x!==name);if(activeFilter===name)activeFilter='all';saveCategories();refreshCategoryControls();renderCategoryManager();render();
    };
    actions.append(rename,del);row.append(label,actions);list.append(row);
  });
  if(!categories.length){const p=document.createElement('p');p.className='hint';p.textContent='Nenhuma categoria criada. Adicione uma acima.';list.append(p)}
}
const manageCategoriesButton = $('#manageCategoriesBtn');
if (manageCategoriesButton) {
  manageCategoriesButton.addEventListener('click', () => {
    renderCategoryManager();
    if (!categoriesDialog.open) categoriesDialog.showModal();
  });
}
function createCategory(){
  const field=$('#newCategoryName');
  const message=$('#categoryMessage');
  const name=field.value.trim();

  if(!name){
    message.textContent='Digite um nome para a categoria.';
    field.focus();
    return;
  }
  if(categories.some(x=>x.toLowerCase()===name.toLowerCase())){
    message.textContent='Essa categoria já existe.';
    field.focus();
    field.select();
    return;
  }

  categories.push(name);
  saveCategories();
  field.value='';
  message.textContent=`Categoria “${name}” criada com sucesso.`;
  refreshCategoryControls();
  renderCategoryManager();
  render();
  field.focus();
}

const createCategoryButton=$('#createCategoryBtn');
createCategoryButton.addEventListener('click', event=>{
  event.preventDefault();
  event.stopPropagation();
  createCategory();
});

$('#newCategoryName').addEventListener('keydown', event=>{
  if(event.key==='Enter'){
    event.preventDefault();
    createCategory();
  }
});
$('#addBtn').onclick=()=>input.click();
input.onchange=()=>{pendingFile=input.files[0];if(!pendingFile)return;$('#clipName').value=pendingFile.name.replace(/\.[^.]+$/,'');$('#fileName').textContent=`${pendingFile.name} · ${(pendingFile.size/1048576).toFixed(1)} MB`;dialog.showModal()};
$('#clipForm').onsubmit=e=>{if(e.submitter?.value==='cancel')return;e.preventDefault();if(!pendingFile)return;persist({name:$('#clipName').value,category:$('#clipCategory').value||'Sem categoria',tags:$('#clipTags').value.split(',').map(x=>x.trim()).filter(Boolean),type:pendingFile.type,size:pendingFile.size,blob:pendingFile,added:Date.now()});pendingFile=null;input.value='';dialog.close()};
$('#accountBtn').onclick=()=>$('#accountDialog').showModal();
$('#search').oninput=render;
function render(){
  if(!grid)return;
  const q=$('#search').value.toLowerCase();
  const filtered=clips.filter(c=>(activeFilter==='all'||c.category===activeFilter)&&(libraryView!=='favorites'||Boolean(c.favorite))&&(`${c.name} ${c.category} ${(c.tags||[]).join(' ')}`).toLowerCase().includes(q));
  const list=sortClips(filtered);
  const favoriteCount=clips.filter(c=>c.favorite).length;
  $('#count').textContent=`${list.length} clipe(s)${libraryView==='favorites'?' favoritos':''} · ${favoriteCount} favorito(s) no total`;
  clearPreviewUrls();
  grid.innerHTML='';
  if(!list.length){
    grid.innerHTML='<div class="empty"><div class="empty-icon">▣</div><h2>Nenhum clipe encontrado</h2><p>Adicione um vídeo ou mude sua pesquisa.</p></div>';
    return;
  }
  list.forEach(c=>{
    const el=document.createElement('article');
    el.className='card';
    el.dataset.clipId=String(c.id);
    const thumb=document.createElement('div');
    thumb.className='thumb';
    if(c.thumbnail){
      const image=document.createElement('img');
      image.className='clip-thumbnail';
      image.src=c.thumbnail;
      image.alt=`Frame de prévia: ${c.name}`;
      thumb.append(image);
    }else{
      const placeholder=document.createElement('span');
      placeholder.className='thumb-placeholder';
      placeholder.textContent='▣';
      thumb.append(placeholder);
      generateThumbnail(c);
    }
    const play=document.createElement('button');
    play.type='button';
    play.className='preview-play';
    play.textContent='▶';
    play.setAttribute('aria-label',`Reproduzir prévia de ${c.name}`);
    play.addEventListener('click',()=>playClipPreview(c));
    thumb.append(play);

    const body=document.createElement('div');
    body.className='card-body';
    const h=document.createElement('h3');
    h.textContent=c.name;
    const meta=document.createElement('div');
    meta.className='meta';
    meta.textContent=`${c.category||'Sem categoria'} · ${(c.size/1048576).toFixed(1)} MB`;
    const tags=document.createElement('div');
    tags.className='tags';
    (c.tags||[]).forEach(t=>{const s=document.createElement('span');s.className='tag';s.textContent=t;tags.append(s)});
    const actions=document.createElement('div');
    actions.className='card-actions';
    const favorite=document.createElement('button');
    favorite.type='button';
    favorite.className=`ghost favorite-button${c.favorite?' is-favorite':''}`;
    favorite.textContent=c.favorite?'★ Favorito':'☆ Favoritar';
    favorite.setAttribute('aria-pressed',String(Boolean(c.favorite)));
    favorite.onclick=()=>setFavorite(c);
    const dl=document.createElement('button');
    dl.className='primary';dl.textContent='Baixar';dl.onclick=()=>download(c);
    const del=document.createElement('button');
    del.className='ghost';del.textContent='Excluir';del.onclick=()=>remove(c.id);
    actions.append(favorite,dl,del);
    body.append(h,meta,tags,actions);
    el.append(thumb,body);
    grid.append(el);
  });
}
function download(c){const url=URL.createObjectURL(c.blob);const a=document.createElement('a');a.href=url;a.download=c.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function remove(id){const tx=dbReq.result.transaction('clips','readwrite');tx.objectStore('clips').delete(id);tx.oncomplete=()=>{clips=clips.filter(c=>c.id!==id);render()}}
createLibraryControls();
refreshCategoryControls();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// Navegação entre Biblioteca e Configurações.
document.querySelectorAll('.nav-item').forEach(button=>button.addEventListener('click',()=>{
  document.querySelectorAll('.nav-item').forEach(item=>item.classList.toggle('selected',item===button));
  document.querySelectorAll('.page').forEach(page=>{
    const active=page.id===button.dataset.page;
    page.hidden=!active;
    page.classList.toggle('active',active);
  });
  updateSettingsStats();
}));
function updateSettingsStats(){
  const count=document.querySelector('#settingsClipCount');
  if(count)count.textContent=String(clips.length);
}
const originalRender=render;
render=function(){originalRender();updateSettingsStats()};

// Backup exporta os vídeos como arquivos Base64 dentro de um JSON.
$('#exportBackupBtn')?.addEventListener('click',async()=>{
  const message=$('#backupMessage');
  message.textContent='Preparando backup…';
  try{
    const encoded=[];
    for(const clip of clips){
      const dataUrl=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(clip.blob);
      });
      encoded.push({name:clip.name,category:clip.category,tags:clip.tags||[],type:clip.type,size:clip.size,added:clip.added,favorite:Boolean(clip.favorite),dataUrl});
    }
    const payload={format:'clipvault-backup',version:1,categories,clips:encoded};
    const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`clipvault-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
    message.textContent=`Backup exportado com ${clips.length} clipe(s).`;
  }catch(error){console.error(error);message.textContent='Não foi possível criar o backup.'}
});
$('#importBackupInput')?.addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file)return;
  const message=$('#backupMessage');
  try{
    const data=JSON.parse(await file.text());
    if(data.format!=='clipvault-backup'||!Array.isArray(data.clips)||!Array.isArray(data.categories))throw new Error('Formato inválido');
    if(!confirm(`Importar ${data.clips.length} clipe(s)? Os clipes serão adicionados à biblioteca atual.`))return;
    const importedCategories=data.categories.filter(name=>typeof name==='string'&&name.trim());
    categories=[...new Set([...categories,...importedCategories])];saveCategories();refreshCategoryControls();
    for(const item of data.clips){
      if(typeof item.dataUrl!=='string'||!item.dataUrl.startsWith('data:'))continue;
      const response=await fetch(item.dataUrl);const blob=await response.blob();
      await new Promise((resolve,reject)=>{
        const tx=dbReq.result.transaction('clips','readwrite');
        tx.objectStore('clips').add({name:String(item.name||'Clipe importado'),category:String(item.category||'Sem categoria'),tags:Array.isArray(item.tags)?item.tags:[],type:item.type||blob.type,size:blob.size,blob,added:item.added||Date.now(),favorite:Boolean(item.favorite)});
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
      });
    }
    const tx=dbReq.result.transaction('clips','readonly');
    tx.objectStore('clips').getAll().onsuccess=e=>{clips=e.target.result;render();message.textContent='Backup importado com sucesso.'};
  }catch(error){console.error(error);message.textContent='Arquivo inválido ou não foi possível importar o backup.'}
  finally{event.target.value=''}
});
