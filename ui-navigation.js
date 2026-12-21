var activePhoto=null,replacementPhoto=null;const photoFramesOpen=new WeakMap();
function selectPhoto(p,index){activePhoto={page:p,index};document.querySelectorAll('[data-photo-index]').forEach(el=>el.setAttribute('aria-current',String(el.dataset.photoIndex==index&&p===state.pages[state.current])))}
function removePhoto(page,index){
  if(page!==state.pages[state.current]||!Number.isInteger(index)||index<0||index>=sources(page).length)return;
  historyGroup=null;
  page.images.splice(index,1);
  page.crops.splice(index,1);
  page.image=page.images[0]||null;
  const opened=photoFramesOpen.get(page);
  if(opened)photoFramesOpen.set(page,new Set([...opened].filter(i=>i!==index).map(i=>i>index?i-1:i)));
  activePhoto=null;
  window.owSelectionCleared=true;
  sync();
  persist();
  const deletion=historyEntry(true);
  toast('Foto eliminada.',{label:'Deshacer',run:()=>{
    if(deletion&&historyEntry(true)===deletion)travelHistory(true);
    else toast('Usa Deshacer en la barra para retroceder desde el último cambio.');
  }});
}
function removeSelectedCollagePhoto(){
  if(!window.owSelectionCleared&&activePhoto&&sources(state.pages[state.current]).length>=2)removePhoto(activePhoto.page,activePhoto.index);
}
document.addEventListener('keydown',event=>{
  if(window.owEditorKeyboardEnabled||event.key!=='Delete'||event.repeat||event.defaultPrevented||event.isComposing||
    event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||drag||
    document.querySelector('dialog[open]')||event.target.isContentEditable||
    event.target.closest?.('input,textarea,select,[role="textbox"]'))return;
  const page=state.pages[state.current];
  if(window.owSelectionCleared||activePhoto?.page!==page||sources(page).length<2)return;
  event.preventDefault();
  removeSelectedCollagePhoto();
});
function replacePhoto(p,index){replacementPhoto={page:p,index,src:sources(p)[index]};$('replaceImageFile').click()}
function imageList(){let p=state.pages[state.current];normalize(p);if(activePhoto?.page!==p||activePhoto.index>=sources(p).length)activePhoto=null;$('imageList').replaceChildren();sources(p).forEach((src,i)=>{let card=document.createElement('article');card.className='image-card photo-card';card.dataset.photoIndex=i;card.setAttribute('aria-current',String(activePhoto?.page===p&&activePhoto.index===i));let heading=document.createElement('button');heading.type='button';heading.className='photo-heading';heading.title='Seleccionar imagen '+(i+1);heading.setAttribute('aria-label','Seleccionar imagen '+(i+1));let im=document.createElement('img');im.src=src;im.alt='';let name=document.createElement('span');name.textContent='Foto '+(i+1)+(p.crops[i].region?' · recortada':'');heading.append(im,name);heading.onclick=()=>selectPhoto(p,i);card.append(heading);let opened=photoFramesOpen.get(p);if(!opened){opened=new Set();photoFramesOpen.set(p,opened)}let actions=document.createElement('div');actions.className='photo-actions';for(let [label,help,run] of [['Recortar','Elegir qué parte de la foto conservar',()=>openCropTool(p,i)],['Encuadre','Mover y acercar la foto',()=>{frame.hidden=!frame.hidden;if(frame.hidden)opened.delete(i);else opened.add(i)}],['Reemplazar','Elegir otra imagen para este espacio',()=>replacePhoto(p,i)]]){let b=document.createElement('button');b.type='button';b.innerHTML=editorIcon(({Recortar:'crop',Encuadre:'frame',Reemplazar:'replace'})[label])+'<span class="photo-action-label">'+label+'</span>';b.title=label+' · '+help;b.setAttribute('aria-label',label+' imagen '+(i+1));if(label==='Encuadre'){b.setAttribute('aria-controls','photoFrame-'+i);b.setAttribute('aria-expanded',String(opened.has(i)))}b.onclick=()=>{selectPhoto(p,i);run();if(label==='Encuadre')b.setAttribute('aria-expanded',String(!frame.hidden))};actions.append(b)}let row=document.createElement('div');row.className='photo-main-row';row.append(heading,actions);card.append(row);let frame=document.createElement('div');frame.className='photo-frame';frame.id='photoFrame-'+i;frame.hidden=!opened.has(i);for(let [key,label,min,max,step] of [['zoom','Acercamiento',.25,3,.05],['x','Horizontal',0,100,1],['y','Vertical',0,100,1]]){let l=document.createElement('label'),r=document.createElement('input');l.textContent=label;r.type='range';r.min=min;r.max=max;r.step=step;r.value=p.crops[i][key];r.setAttribute('aria-label',label+' de imagen '+(i+1));r.oninput=()=>{if(key==='zoom'&&window.owApplyPhotoZoom?.(p,i,+r.value,r))return;if(p.crops[i].locked)return;selectPhoto(p,i);p.crops[i][key]=+r.value;requestEditorPreview();persist()};l.append(r);frame.append(l)}let center=document.createElement('button');center.type='button';center.textContent='Restablecer encuadre';center.onclick=()=>{if(p.crops[i].locked)return;selectPhoto(p,i);p.crops[i]={...p.crops[i],x:50,y:50,zoom:1};render();persist()};frame.append(center);card.append(frame);let more=document.createElement('details'),summary=document.createElement('summary');more.className='photo-organize';summary.textContent='Organizar foto';more.append(summary);for(let [text,run,disabled] of [['Mover antes',()=>{[p.images[i-1],p.images[i]]=[p.images[i],p.images[i-1]];[p.crops[i-1],p.crops[i]]=[p.crops[i],p.crops[i-1]];activePhoto={page:p,index:i-1}},i===0],['Eliminar',()=>removePhoto(p,i),false]]){let b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=text==='Eliminar'?run:()=>{run();p.image=p.images[0]||null;render();persist()};more.append(b)}card.append(more);$('imageList').append(card)})}
(function(){if(!document.querySelector)return;
$('replaceImageFile').onchange=async e=>{let pending=replacementPhoto,file=e.target.files[0];if(!file||!pending)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){e.target.value='';return toast('Usa PNG, JPG o WebP de menos de 20 MB.')}try{const src=await preparePhoto(file);if(replacementPhoto!==pending||!state.pages.includes(pending.page))return;if(sources(pending.page)[pending.index]!==pending.src)return toast('La imagen cambió. Selecciona la foto de nuevo.');pending.page.images[pending.index]=src;pending.page.crops[pending.index]={x:50,y:50,zoom:1};pending.page.image=pending.page.images[0]||null;activePhoto={page:pending.page,index:pending.index};render();persist()}catch{toast('No se pudo abrir esa imagen.')}finally{e.target.value='';if(replacementPhoto===pending)replacementPhoto=null}};
function subnav(){let holder=$('toolSubnav');holder.replaceChildren();holder.hidden=!['photos','design'].includes(mobileTool)||$('toolDrawer').hidden;if(holder.hidden)return;let photo=mobileTool==='photos',items=photo?[['photos','Fotos'],['collage','Collage']]:[['ratio','Formato'],['background','Fondo']];for(let [value,label] of items){let b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.toolSection=value;b.setAttribute('aria-pressed',String(value===(photo?photoToolMode:designToolMode)));b.onclick=()=>{let main=mobileTool;closeToolDrawer();if(photo)photoToolMode=value;else designToolMode=value;openTool(main)};holder.append(b)}}const oldOpen=openTool;openTool=function(name){oldOpen(name);subnav()};const oldClose=closeToolDrawer;closeToolDrawer=function(){oldClose();$('toolSubnav').replaceChildren();$('toolSubnav').hidden=true};
// Keep editing explicit while exposing the main text actions in a single row.
const editor=$('richEditor'),tabs=editor.querySelector('.rich-tabs');let color=document.createElement('div');color.id='richPane-color';color.dataset.richPane='color';color.hidden=true;color.setAttribute('role','tabpanel');color.setAttribute('aria-labelledby','richTab-color');color.append(editor.querySelector('.rich-colors'));let opacity=$('rich-opacity');color.append(editor.querySelector('label[for="rich-opacity"]'),opacity);editor.insertBefore(color,$('richReset'));let effects=document.createElement('div');effects.id='richPane-effects';effects.dataset.richPane='effects';effects.hidden=true;effects.setAttribute('role','tabpanel');effects.setAttribute('aria-labelledby','richTab-effects');for(let [id,title] of [['background','Fondo del texto'],['border','Contorno de letras'],['shadow','Sombra']]){let pane=$('richPane-'+id),details=document.createElement('details'),summary=document.createElement('summary');details.className='text-effect-section';summary.textContent=title;pane.removeAttribute('data-rich-pane');pane.removeAttribute('role');pane.removeAttribute('aria-labelledby');pane.hidden=false;details.append(summary,pane);effects.append(details)}const legibility=document.createElement('button');
legibility.type='button';
legibility.id='improveTextLegibility';
legibility.textContent='Mejorar legibilidad';
legibility.onclick=()=>{
  const card=state.pages[state.current],key=$('richTarget').value;
  if(!cardTextKeys(card).includes(key))return;
  const style=richStyle(card,key);
  historyGroup=null;
  card.textStyles[key]={
    ...card.textStyles[key],
    background:'#141414',
    backgroundOpacity:Math.max(65,style.backgroundOpacity),
    padding:Math.max(12,style.padding)
  };
  $('richPane-background').closest('details').open=true;
  render(false);
  persist();
};
effects.prepend(legibility);
editor.insertBefore(effects,$('richReset'));let fontButton=$('richTab-text'),colorButton=$('richTab-background'),alignButton=$('richTab-layout'),effectsButton=$('richTab-border');fontButton.textContent='Fuente';colorButton.textContent='Color';colorButton.dataset.richTab='color';colorButton.id='richTab-color';colorButton.setAttribute('aria-controls','richPane-color');alignButton.textContent='Alinear';effectsButton.textContent='Efectos';effectsButton.dataset.richTab='effects';effectsButton.id='richTab-effects';effectsButton.setAttribute('aria-controls','richPane-effects');$('richTab-shadow').remove();tabs.append(fontButton,colorButton,alignButton,effectsButton);let content=editor.querySelector('.rich-content-group'),summary=content.querySelector('summary');summary.textContent='✎ Editar texto';summary.onclick=()=>requestAnimationFrame(()=>{if(content.open)$('richContent').focus({preventScroll:true})});
// A photo tap opens the same visible actions as the Photos toolbar.
let pendingTap=null;const down=cv.onpointerdown,up=cv.onpointerup,cancel=cv.onpointercancel;cv.onpointerdown=e=>{pendingTap=null;down(e);if(drag)return;let p=state.pages[state.current],n=sources(p).length;if(!n)return;let pt=point(e),index=photoIndexAt(p,pt,cv.width,cv.height);if(index>=0){pendingTap={page:p,index,x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)}};cv.onpointerup=e=>{let hit=pendingTap;pendingTap=null;up(e);if(!hit||Math.hypot(e.clientX-hit.x,e.clientY-hit.y)>12)return;selectPhoto(hit.page,hit.index);if(isMobileEditor()){if(mobileTool!=='photos'||photoToolMode!=='photos'){closeToolDrawer();photoToolMode='photos';openTool('photos')}}else activatePanel('images');if(isMobileEditor())requestAnimationFrame(()=>{let card=document.querySelector('[data-photo-index="'+hit.index+'"]'),content=$('toolDrawerContent');if(card&&mobileTool==='photos')content.scrollTop+=card.getBoundingClientRect().top-content.getBoundingClientRect().top})};cv.onpointercancel=e=>{pendingTap=null;cancel(e)};render();})();
