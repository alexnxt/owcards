// Bundled reaction images supplied by the user.
(function(){
 const definitions=[['like','Me gusta'],['love','Me encanta'],['care','Me importa'],['haha','Me divierte'],['wow','Me asombra'],['sad','Me entristece'],['angry','Me enfada']];
 const builtins=definitions.map(([id,name])=>({id:'reaction-'+id,name,path:'assets/reactions/'+id+'.png'}));
 const raster=new Map(),prefsKey='owcards-sticker-prefs-v1';
 let prefs={favorites:[],recent:[],positions:{}},custom=[],database=null,tab='reactions',busy=false,addedInSession=0;
 try{const saved=JSON.parse(localStorage.getItem(prefsKey));if(saved) prefs={...prefs,...saved}}catch{}
 function savePrefs(){try{localStorage.setItem(prefsKey,JSON.stringify(prefs))}catch{}}
 function openStore(){return new Promise((resolve,reject)=>{
  if(!window.indexedDB)return reject(Error('Sin almacenamiento'));
  const request=indexedDB.open('owcards-stickers-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('stickers',{keyPath:'id'});
  request.onsuccess=()=>{database=request.result;resolve(database)};request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Almacenamiento ocupado'));
 })}
 function storeRequest(mode,operation){return new Promise((resolve,reject)=>{
  const tx=database.transaction('stickers',mode),request=operation(tx.objectStore('stickers'));let result;
  request.onsuccess=()=>{result=request.result};tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('Error de almacenamiento'));
 })}
 const loaded=openStore().then(()=>storeRequest('readonly',s=>s.getAll())).then(list=>{custom=list}).catch(()=>{});
 function source(item){
  if(item.src)return Promise.resolve(item.src);
  if(!raster.has(item.id))raster.set(item.id,(async()=>{
   const response=await fetch(item.path);if(!response.ok)throw Error('No se pudo cargar la reacción.');
   const blob=await response.blob();
   return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob)});
  })().catch(error=>{raster.delete(item.id);throw error}));
  return raster.get(item.id);
 }
 const launch=document.createElement('button');launch.type='button';launch.id='openStickerLibrary';
 launch.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12V7a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h5l7-7z M13 21v-5a3 3 0 0 1 3-3h4 M8 10h.01M15 10h.01M8 14q2 3 5 1"/></svg><span>Pegatinas</span>';
 $('photoInputRow').append(launch);
 const dialog=document.createElement('dialog');dialog.id='stickerLibraryDialog';dialog.setAttribute('aria-labelledby','stickerLibraryTitle');
 dialog.innerHTML='<div class="sticker-heading"><h2 id="stickerLibraryTitle">Pegatinas</h2><button type="button" id="closeStickerLibrary" aria-label="Cerrar">×</button></div><div class="sticker-tabs" role="group" aria-label="Biblioteca"><button type="button" data-sticker-tab="reactions">Reacciones</button><button type="button" data-sticker-tab="recent">Recientes</button><button type="button" data-sticker-tab="favorites">Favoritas</button><button type="button" data-sticker-tab="custom">Mis imágenes</button></div><div id="stickerLibraryGrid"></div><p id="stickerLibraryStatus" role="status"></p><div class="sticker-footer"><button type="button" id="importSticker">Importar imagen</button><input id="stickerFile" type="file" accept="image/png,image/jpeg,image/webp" hidden><button type="button" id="saveStickerPosition">Guardar posición actual</button></div><label class="sticker-all"><input id="stickerAllCards" type="checkbox"> Añadir a todas las tarjetas activas</label>';
 document.body.append(dialog);
 const find=id=>[...builtins,...custom].find(item=>item.id===id);
 function draw(){
  dialog.querySelectorAll('[data-sticker-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stickerTab===tab)));
  const items=tab==='reactions'?builtins:tab==='custom'?custom:(tab==='recent'?prefs.recent:prefs.favorites).map(find).filter(Boolean);
  const grid=$('stickerLibraryGrid');grid.replaceChildren();
  $('stickerLibraryStatus').textContent=items.length?'':tab==='recent'?'Aún no has usado pegatinas.':tab==='favorites'?'Marca una estrella para guardar una favorita.':'Importa una imagen para añadirla aquí.';
  for(const item of items){
   const card=document.createElement('div'),pick=document.createElement('button'),star=document.createElement('button');
   card.className='sticker-tile';pick.type='button';pick.className='sticker-pick';pick.title='Añadir '+item.name;
   const art=document.createElement('span');art.className='sticker-art';{const img=document.createElement('img');img.src=item.path||item.src;img.alt='';art.append(img)}
   const label=document.createElement('span');label.textContent=item.name;pick.append(art,label);
   pick.onclick=async()=>{
    if(busy)return;busy=true;$('stickerLibraryStatus').textContent='Añadiendo…';
    try{const src=await source(item),position=prefs.positions[item.id]||{x:82-(addedInSession%4)*6,y:82-Math.floor(addedInSession%12/4)*6,width:18};
     await window.owInsertSticker(src,{id:item.id,position,all:$('stickerAllCards').checked});
     addedInSession++;prefs.recent=[item.id,...prefs.recent.filter(id=>id!==item.id)].slice(0,20);savePrefs();
     $('stickerLibraryStatus').textContent='Pegatinas añadidas: '+addedInSession+'. Puedes elegir otra.';
    }catch(error){$('stickerLibraryStatus').textContent=error.message||'No se pudo añadir la pegatina.'}finally{busy=false}
   };
   const updateStar=()=>{const on=prefs.favorites.includes(item.id);star.textContent=on?'★':'☆';star.title=on?'Quitar de favoritas':'Guardar en favoritas';star.setAttribute('aria-label',star.title+' · '+item.name);star.setAttribute('aria-pressed',String(on))};
   star.type='button';star.className='sticker-star';updateStar();star.onclick=()=>{prefs.favorites=prefs.favorites.includes(item.id)?prefs.favorites.filter(id=>id!==item.id):[...prefs.favorites,item.id];savePrefs();if(tab==='favorites')draw();else updateStar()};
   card.append(pick,star);grid.append(card);
  }
  const layer=window.owSelectedOverlay?.()?.layer;
  $('saveStickerPosition').hidden=!layer?.stickerId;
 }
 launch.onclick=async()=>{await loaded;tab='reactions';addedInSession=0;$('stickerAllCards').checked=false;draw();if(!dialog.open)dialog.showModal()};
 $('closeStickerLibrary').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>refreshSelection());
 dialog.querySelectorAll('[data-sticker-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.stickerTab;draw()});
 $('saveStickerPosition').onclick=()=>{
  const l=window.owSelectedOverlay?.()?.layer;if(!l?.stickerId)return;
  prefs.positions[l.stickerId]={x:l.x,y:l.y,width:l.width,rotation:l.rotation||0,opacity:l.opacity};savePrefs();$('stickerLibraryStatus').textContent='Posición guardada para esta pegatina.';
 };
 $('importSticker').onclick=()=>$('stickerFile').click();
 $('stickerFile').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){$('stickerLibraryStatus').textContent='Usa PNG, JPG o WebP de menos de 20 MB.';return}
  if(custom.length>=24){$('stickerLibraryStatus').textContent='La biblioteca admite 24 imágenes propias.';return}
  try{
   const image=await createImageBitmap(file),scale=Math.min(1,384/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
   const item={id:'custom-'+crypto.randomUUID(),name:(file.name.replace(/\.[^.]+$/,'').slice(0,40)||'Mi pegatina'),src:canvas.toDataURL('image/png')};
   custom.push(item);try{if(!database)throw Error();await storeRequest('readwrite',s=>s.put(item))}catch{$('stickerLibraryStatus').textContent='Imagen disponible solo durante esta sesión.'}
   tab='custom';draw();
   if(!database)$('stickerLibraryStatus').textContent='Imagen disponible solo durante esta sesión.';
  }catch{$('stickerLibraryStatus').textContent='No se pudo abrir la imagen.'}
 };
})();
