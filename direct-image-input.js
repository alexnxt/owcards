(function(){
 let queue=Promise.resolve(),dragging=false;
 const types=new Set(['image/png','image/jpeg','image/webp']);
 function enqueue(files,options={}){const page=options.page||state.pages[state.current],list=[...files];const task=queue.then(()=>importPhotos(list,page,options));queue=task.catch(()=>{});return task}
 async function importPhotos(files,page,options){
  if(page!==state.pages[state.current])return toast('La tarjeta cambió. Vuelve a añadir la foto.');normalize(page);
  const replacing=Number.isInteger(options.index),limit=replacing?1:MAX_COLLAGE_IMAGES-sources(page).length;
  if(!limit)return toast('Máximo 16 imágenes. Quita una para añadir otra.');
  const chosen=files.filter(file=>types.has(file.type)&&file.size<=20*1024*1024).slice(0,limit);
  if(chosen.length<files.length)toast(replacing?'Se usará una imagen para reemplazar la foto.':'Usa PNG, JPG o WebP de menos de 20 MB. Máximo 16 fotos por tarjeta.');
  if(!chosen.length)return;
  if(replacing&&(page.crops[options.index]?.locked||sources(page)[options.index]!==options.source))return toast('La foto cambió o está bloqueada. Selecciónala de nuevo.');
  const prepared=[];for(const file of chosen){try{prepared.push(await preparePhoto(file))}catch{toast('No se pudo abrir '+file.name)}}if(!prepared.length)return;
  if(page!==state.pages[state.current])return toast('La tarjeta cambió. Vuelve a añadir la foto.');
  if(replacing&&(page.crops[options.index]?.locked||sources(page)[options.index]!==options.source))return toast('La foto cambió o está bloqueada. Selecciónala de nuevo.');
  const previousCount=sources(page).length,room=MAX_COLLAGE_IMAGES-previousCount;if(!replacing&&!room)return toast('La tarjeta ya tiene 16 fotos.');
  historyGroup=null;let index;
  if(replacing){index=options.index;page.images[index]=prepared[0];page.crops[index]={x:50,y:50,zoom:1}}
  else{const incoming=prepared.slice(0,room);index=previousCount+incoming.length-1;page.images.push(...incoming);for(let i=previousCount;i<page.images.length;i++)page.crops[i]={x:50,y:50,zoom:1};photoToolMode='photos'}
  page.image=page.images[0]||null;selectedText=null;selectPhoto(page,index);sync();activatePanel('photos');selectPhoto(page,index);persist();historyGroup=null;
  toast(replacing?'Foto reemplazada. Puedes deshacerlo.':prepared.length===1?'Foto añadida. Puedes deshacerlo.':'Fotos añadidas. Puedes deshacerlo.');
  return true;
 }
 window.owImportPhotoFiles=enqueue;
 $('image').onchange=async event=>{const files=[...event.target.files];event.target.value='';if(files.length)await enqueue(files)};
 $('replaceImageFile').onchange=async event=>{const pending=replacementPhoto,files=[...event.target.files];event.target.value='';try{if(pending&&files.length)await enqueue(files,{page:pending.page,index:pending.index,source:pending.src})}finally{if(replacementPhoto===pending)replacementPhoto=null}};
 const typing=target=>target?.isContentEditable||!!target?.closest?.('input,textarea,select,[role=textbox]');
 function free(){return ![...document.querySelectorAll('[role=menu]')].some(menu=>!menu.hidden&&menu.getClientRects().length)&&!document.querySelector('dialog[open]')&&!window.owPreviewHeld&&!window.owClosingCards}
 document.addEventListener('paste',event=>{if(typing(event.target)||!free())return;const files=[...event.clipboardData?.files||[]].filter(file=>types.has(file.type));if(!files.length)return;event.preventDefault();enqueue(files)});
 const hint=document.createElement('div'),outline=document.createElementNS('http://www.w3.org/2000/svg','svg'),polygon=document.createElementNS(outline.namespaceURI,'polygon');hint.id='photoDropHint';hint.hidden=true;hint.setAttribute('role','status');outline.id='photoDropOutline';outline.style.display='none';outline.setAttribute('aria-hidden','true');polygon.setAttribute('vector-effect','non-scaling-stroke');outline.append(polygon);document.body.append(hint,outline);
 function hasFiles(event){return [...event.dataTransfer?.types||[]].includes('Files')}
 function destination(event){if(!free()||typing(event.target)||!event.target.closest?.('.stage'))return null;const page=state.pages[state.current];let index=-1;const rect=cv.getBoundingClientRect();if(event.clientX>=rect.left&&event.clientX<=rect.right&&event.clientY>=rect.top&&event.clientY<=rect.bottom&&activePhoto?.page===page&&!selectedText&&!window.owSelectedOverlay?.()){const at=photoIndexAt(page,point(event),cv.width,cv.height);if(at===activePhoto.index)index=at}return {page,index,source:index>=0?sources(page)[index]:null,locked:index>=0&&!!page.crops[index].locked}}
 function clear(){dragging=false;hint.hidden=true;outline.style.display='none';document.body.classList.remove('file-dragging')}
 document.addEventListener('dragover',event=>{if(!hasFiles(event))return;event.preventDefault();const dest=destination(event);if(!dest){event.dataTransfer.dropEffect='none';clear();return}dragging=true;document.body.classList.add('file-dragging');event.dataTransfer.dropEffect=dest.locked?'none':'copy';const rect=cv.getBoundingClientRect(),shape=dest.index>=0?photoShape(dest.page,dest.index):[[0,0],[cv.width,0],[cv.width,cv.height],[0,cv.height]];hint.textContent=dest.locked?'Desbloquea la foto para reemplazarla':dest.index>=0?'Reemplazar Foto '+(dest.index+1):'Añadir fotos a esta tarjeta';hint.hidden=false;Object.assign(hint.style,{left:Math.max(8,Math.min(innerWidth-260,rect.left))+'px',top:Math.max(8,rect.top-38)+'px'});outline.setAttribute('viewBox','0 0 '+cv.width+' '+cv.height);polygon.setAttribute('points',shape.map(p=>p.join(',')).join(' '));Object.assign(outline.style,{display:'block',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'})});
 document.addEventListener('drop',event=>{if(!hasFiles(event))return;event.preventDefault();const dest=destination(event),files=[...event.dataTransfer.files];clear();if(!dest||dest.locked)return;if(dest.index>=0)enqueue(files,{page:dest.page,index:dest.index,source:dest.source});else enqueue(files,{page:dest.page})});
 document.addEventListener('dragleave',event=>{if(!event.relatedTarget)clear()});document.addEventListener('dragend',clear);window.addEventListener('blur',clear);window.addEventListener('resize',()=>{if(dragging)clear()});
})();
