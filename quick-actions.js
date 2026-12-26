function openSelectedPhotoFilters(){
  const page=state.pages[state.current],index=activePhoto?.index;
  if(activePhoto?.page!==page||!sources(page)[index])return;
  activatePanel('photos');
  selectPhoto(page,index);
  document.querySelector('[data-tool-section="filters"]')?.click();
}
// One fixed, horizontally scrollable action row for the selected element.
(function(){
 let quick=null,pending=null,outside=null,lastTarget=null,textView='main',inspectorReturn=null;window.owSelectionCleared=false;
 const svg=path=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>',icons={lock:svg('M8 10V7a4 4 0 0 1 8 0v3M5 10h14v11H5z'),unlock:svg('M8 10V7a4 4 0 0 1 7.5-2M5 10h14v11H5z'),trash:svg('M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6'),add:svg('M3 5h12M9 5v15m-4 0h8M19 9v8m-4-4h8'),minus:svg('M5 12h14'),plus:svg('M5 12h14M12 5v14'),done:svg('m5 12 4 4L19 6'),left:svg('M19 12H5m6-6-6 6 6 6'),right:svg('M5 12h14m-6-6 6 6-6 6'),up:svg('M12 19V5m-6 6 6-6 6 6'),down:svg('M12 5v14m-6-6 6 6 6-6'),reset:svg('M4 10a8 8 0 1 1 1 8M4 4v6h6'),fit:svg('M3 5h18v14H3zM7 8v8m10-8v8M10 12h4')};
 const dock=document.createElement('section'),header=document.createElement('div'),name=document.createElement('strong'),hint=document.createElement('small'),strip=document.createElement('div');dock.id='contextActionDock';dock.hidden=true;dock.setAttribute('role','toolbar');header.className='context-dock-heading';name.id='contextDockName';hint.id='contextDockHint';hint.textContent='Desliza ↔';strip.id='contextDockActions';strip.setAttribute('aria-describedby',hint.id);header.append(name,hint);dock.append(header,strip);document.body.append(dock);
 const actions=[];
 const scrollRow=document.createElement('div'),scrollPrevious=document.createElement('button'),scrollNext=document.createElement('button');
 scrollRow.id='contextDockScroll';
 strip.replaceWith(scrollRow);
 for(const [button,id,label,path,direction] of [
  [scrollPrevious,'contextActionsPrevious','Ver acciones anteriores','m14 5-7 7 7 7',-1],
  [scrollNext,'contextActionsNext','Ver más acciones','m10 5 7 7-7 7',1]
 ]){
  button.id=id;
  button.type='button';
  button.hidden=true;
  button.className='context-scroll-arrow';
  button.title=label;
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-controls',strip.id);
  button.innerHTML=svg(path);
  button.onclick=()=>strip.scrollTo({
   left:direction>0?strip.scrollWidth:0,
   behavior:'auto'
  });
 }
 scrollRow.append(scrollPrevious,strip,scrollNext);
 let scrollArrowFrame=null;
 function scheduleScrollArrows(){
  if(scrollArrowFrame!==null)return;
  scrollArrowFrame=requestAnimationFrame(()=>{
   scrollArrowFrame=null;
   const enabled=isMobileEditor()&&!dock.hidden&&quick?.type==='text'&&textView==='main';
   const overflow=enabled&&strip.scrollWidth>scrollRow.clientWidth+1;
   const fits=!dock.hidden&&strip.scrollWidth<=scrollRow.clientWidth+1;
   strip.classList.toggle('dock-centered',fits);
   strip.classList.toggle('dock-roomy',enabled&&fits);
   const atStart=strip.scrollLeft<=2;
   const atEnd=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;
   scrollPrevious.hidden=!overflow||atStart;
   scrollNext.hidden=!overflow||atEnd;
   hint.hidden=enabled||strip.scrollWidth<=strip.clientWidth+1;
  });
 }
 strip.addEventListener('scroll',scheduleScrollArrows,{passive:true});
 if(typeof ResizeObserver==='function')new ResizeObserver(scheduleScrollArrows).observe(strip);
 function action(type,id,label,icon,run){let b=document.createElement('button');b.id=id;b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<span class="dock-action-icon">'+icon+'</span>'+(type==='text'?'<span class="dock-action-label">'+({quickTextEdit:'Editar',quickTextFormat:'Texto',quickTextStyle:'Fuente',quickTextPosition:'Posición',quickTextAdd:'Añadir',quickTextDuplicate:'Duplicar',quickTextDelete:'Eliminar',quickTextColor:'Color',quickTextEffects:'Efectos',quickTextSpacing:'Espaciado',quickTextBold:'Negrita',quickTextBlack:'Black',quickTextItalic:'Cursiva'})[id]+'</span>':'');b.onclick=run;b.dataset.contextType=type;strip.append(b);actions.push(b);return b}
 let done=document.createElement('button');done.id='contextDockDone';done.type='button';done.title='Listo';done.setAttribute('aria-label','Listo');done.innerHTML=icons.done;done.onclick=finishSelection;header.append(done);
 function dismiss(){quick=null;textView='main';update()}
 function finishSelection(){window.dispatchEvent(new Event('owcards-selection-clearing'));cancelPhotoGesture(pending);if(drag){drag=null;historyGroup=null;persist()}pending=null;outside=null;quick=null;textView='main';inspectorReturn=null;selectedText=null;activePhoto=null;window.owSelectionCleared=true;clearTextGuides();if(mobileTool&&isMobileEditor())closeToolDrawer();render(false);refreshSelection();update()}
 window.owFinishSelection=finishSelection;
 function chooseText(key){window.owSelectionCleared=false;selectedText=key;activePhoto=null;$('richTarget').value=key;$('richTarget').dispatchEvent(new Event('change',{bubbles:true}));syncTextControls()}
 function inspector(tab){let key=quick?.key||selectedText,source=quick?{page:quick.page,key,view:textView,tab}:null;dismiss();if(!key)return;chooseText(key);activatePanel('text');chooseText(key);$(({write:'textMode-write',font:'richTab-text',color:'richTab-color',effects:'richTab-effects',position:'textMode-position'})[tab]).click();inspectorReturn=source;update()}
 function size(direction){if(quick?.type!=='text')return;chooseText(quick.key);let el=$('rich-size'),value=Math.max(+el.min,Math.min(+el.max,richStyle(quick.page,quick.key).size+2*direction));if(value===richStyle(quick.page,quick.key).size)return;historyGroup=null;el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));update()}
 action('text','quickTextEdit','Editar texto',editorIcon('write'),()=>inspector('write'));
 const smaller=action('text','quickTextSmaller','Reducir tamaño del texto',icons.minus,()=>size(-1)),larger=action('text','quickTextLarger','Aumentar tamaño del texto',icons.plus,()=>size(1));
 action('text','quickTextStyle','Fuente',editorIcon('font'),()=>inspector('font'));action('text','quickTextColor','Color del texto',editorIcon('color'),()=>inspector('color'));action('text','quickTextEffects','Efectos del texto',editorIcon('effects'),()=>inspector('effects'));action('text','quickTextPosition','Posición del texto',editorIcon('position'),()=>inspector('position'));
 const bold=action('text','quickTextBold','Negrita',svg('M7 4h6a4 4 0 0 1 0 8H7V4Zm0 8h7a4 4 0 0 1 0 8H7v-8Z'),()=>{$('rich-bold').click();update()}),black=action('text','quickTextBlack','Grosor Black',svg('M6 4h7a4 4 0 0 1 0 8H6V4Zm0 8h8a4 4 0 0 1 0 8H6v-8Z'),()=>{$('rich-black').click();update()});black.className='dock-black';
 const add=action('text','quickTextAdd','Añadir texto libre',icons.add,()=>{dismiss();addFreeText()}),textLock=action('text','quickTextLock','Bloquear posición',icons.unlock,()=>{if(quick?.type!=='text')return;let {page:p,key}=quick;historyGroup=null;let locked=!!p.textLocks[key];p.textLocks[key]=!locked;if(!locked)p.textPositions[key]={...currentTextPosition(key)};render(false);persist()});
 const duplicate=action('text','quickTextDuplicate','Duplicar texto',svg('M8 3h13v13H8zM3 8v13h13'),()=>{
  if(quick?.type!=='text')return;
  const key=duplicateTextBlock(quick.key);
  if(!key)return;
  quick={...quick,key};
  refreshSelection();
  update();
  duplicate.focus({preventScroll:true});
 });
 action('text','quickTextDelete','Eliminar texto',icons.trash,()=>{dismiss();$('deleteSelectedText').click()});

 const format=action('text','quickTextFormat','Formato rápido: tamaño, negrita y cursiva','<span class="dock-format-icon"><b>B</b><i>I</i></span>',()=>{textView='format';strip.scrollLeft=0;update();back.focus({preventScroll:true})});
 const italic=action('text','quickTextItalic','Cursiva','<span class="dock-glyph dock-italic">I</span>',()=>{$('rich-italic').click();update()});
 action('text','quickTextSpacing','Espaciado e interlineado',svg('M4 7h16M4 17h16M8 10l-3 2 3 2m8-4 3 2-3 2M5 12h14'),()=>{inspector('position');window.openTextSpacing?.()});
 const primaryIds=['quickTextEdit','quickTextDuplicate','quickTextAdd','quickTextStyle','quickTextColor','quickTextPosition','quickTextEffects','quickTextDelete'];for(let b of actions)if(b.dataset.contextType==='text')b.dataset.dockView=primaryIds.includes(b.id)?'main':'format';format.dataset.dockView='header';format.querySelector('.dock-action-label').remove();header.insertBefore(format,done);textLock.dataset.dockView='header';textLock.querySelector('.dock-action-label')?.remove();header.insertBefore(textLock,done);
 const back=document.createElement('button');back.id='contextDockBack';back.type='button';back.title='Volver a las acciones del texto';back.setAttribute('aria-label',back.title);back.innerHTML=icons.left;back.onclick=()=>{textView='main';strip.scrollLeft=0;update();format.focus({preventScroll:true})};header.prepend(back);
 const sizeGroup=document.createElement('div'),sizeButtons=document.createElement('div'),sizeLabel=document.createElement('span');sizeGroup.id='contextDockSize';sizeButtons.className='dock-size-buttons';sizeLabel.textContent='Tamaño';sizeLabel.className='dock-action-label';smaller.querySelector('.dock-action-icon').innerHTML='<span class="dock-size-glyph">A−</span>';larger.querySelector('.dock-action-icon').innerHTML='<span class="dock-size-glyph">A+</span>';smaller.querySelector('.dock-action-label')?.remove();larger.querySelector('.dock-action-label')?.remove();sizeButtons.append(smaller,larger);sizeGroup.append(sizeButtons,sizeLabel);
 const primaryLabels=['Editar','Duplicar','+ Texto','Fuente','Color','Posición','Efectos','Eliminar'];
 for(const [index,id] of primaryIds.entries()){const button=$(id);button.querySelector('.dock-action-label').textContent=primaryLabels[index];strip.append(button)}strip.append(sizeGroup,bold,black,italic,$('quickTextSpacing'));$('quickTextStyle').querySelector('.dock-action-icon').innerHTML='<span class="dock-glyph">Aa</span>';bold.querySelector('.dock-action-icon').innerHTML='<span class="dock-glyph dock-bold">B</span>';black.querySelector('.dock-action-icon').innerHTML='<span class="dock-glyph dock-black-glyph">B+</span>';
 $('quickTextColor').querySelector('.dock-action-icon').innerHTML=editorIcon('color');
 const inspectorBack=document.createElement('button');inspectorBack.id='contextInspectorBack';inspectorBack.type='button';inspectorBack.title='Volver a la barra del texto';inspectorBack.setAttribute('aria-label',inspectorBack.title);inspectorBack.innerHTML=icons.left;inspectorBack.hidden=true;$('toolDrawer').querySelector('.drawer-heading').prepend(inspectorBack);function returnToTextActions(target){
  inspectorReturn=null;if(!target||target.page!==state.pages[state.current])return;if(mobileTool)closeToolDrawer();if(!target.page[target.key]){finishSelection();return}chooseText(target.key);quick={type:'text',page:target.page,key:target.key};lastTarget={page:target.page,id:'text:'+target.key};textView=target.view||'main';render(false);refreshSelection();update();(textView==='format'?back:$(target.tab==='write'?'quickTextEdit':target.tab==='position'?'quickTextPosition':target.tab==='color'?'quickTextColor':target.tab==='effects'?'quickTextEffects':'quickTextStyle')).focus({preventScroll:true})
 }
 inspectorBack.onclick=()=>{if(!window.owReturnControlShortcut?.())returnToTextActions(inspectorReturn)};
 // Direct shortcuts keep the same selection/gesture state as the quick dock.
 window.owQuickActions={
  current:()=>quick?{...quick,view:textView}:null,
  suspend(){inspectorReturn=null;dismiss()},
  restore(target){
   if(!target||target.page!==state.pages[state.current])return false;
   if(target.type==='text'&&!target.page[target.key]||target.type==='photo'&&!sources(target.page)[target.index])return false;
   inspectorReturn=null;
   if(mobileTool&&isMobileEditor())closeToolDrawer();
   if(target.type==='text')chooseText(target.key);
   else{selectedText=null;window.owSelectionCleared=false;selectPhoto(target.page,target.index)}
   quick={...target};lastTarget=null;textView=target.view||'main';
   render(false);refreshSelection();update();return true;
  }
 };
 const endWriting=$('finishTextWriting').onclick;$('finishTextWriting').onclick=e=>{let target=inspectorReturn||{page:state.pages[state.current],key:$('richTarget').value,view:'main',tab:'write'};endWriting(e);returnToTextActions(target)};
 function photoControl(key){if(quick?.type!=='photo')return null;let card=document.querySelector('[data-photo-index="'+quick.index+'"]');if(!card)return null;if(key==='minus'||key==='plus'){let input=card.querySelector('input[aria-label^="Acercamiento"]');return input?.closest('.precision-range')?.querySelector('[data-step-direction="'+(key==='minus'?-1:1)+'"]')}let label={left:'a la izquierda',right:'a la derecha',up:'hacia arriba',down:'hacia abajo'}[key];return card.querySelector('button[aria-label="Mover imagen '+label+'"]')}
 const photoSteps={};for(let [key,label]of [['minus','Alejar foto'],['plus','Acercar foto'],['left','Mover foto a la izquierda'],['right','Mover foto a la derecha'],['up','Mover foto hacia arriba'],['down','Mover foto hacia abajo']])photoSteps[key]=action('photo','quickPhoto-'+key,label,key==='minus'?editorIcon('zoomOut'):key==='plus'?editorIcon('zoomIn'):icons[key],()=>{photoControl(key)?.click();update()});
 const crop=action('photo','quickPhotoCrop','Recortar',editorIcon('crop'),()=>{let target=quick;dismiss();if(target)openCropTool(target.page,target.index)}),replace=action('photo','quickPhotoReplace','Reemplazar',editorIcon('replace'),()=>{let target=quick;dismiss();if(target)replacePhoto(target.page,target.index)});
 const fit=action('photo','quickPhotoFit','Cambiar encaje de las fotos',icons.fit,(event)=>{event?.preventDefault();event?.stopPropagation();$('toggleImageFit')?.click();update()});
 const photoLock=action('photo','quickPhotoLock','Bloquear encuadre',icons.unlock,()=>{if(quick?.type!=='photo')return;historyGroup=null;let c=quick.page.crops[quick.index];c.locked=!c.locked;render(false);persist()});
 header.insertBefore(photoLock,done);
 const reset=action('photo','quickPhotoReset','Restablecer encuadre',editorIcon('resetFrame'),()=>{document.querySelector('[data-photo-index="'+quick.index+'"] .photo-frame > button')?.click();update()});
 action('photo','quickPhotoEffects','Efectos de las fotos',editorIcon('effects'),()=>{dismiss();activatePanel('effects')});
 const collage=action('photo','quickPhotoCollage','Collage',editorIcon('collage'),()=>{let target=quick;dismiss();if(target){openCollageDesigns(target.page);selectPhoto(target.page,target.index)}});
 const remove=action('photo','quickPhotoDelete','Eliminar foto',icons.trash,()=>{
  dismiss();
  removeSelectedCollagePhoto();
 });
 remove.setAttribute('aria-keyshortcuts','Delete');
 const exchange=action('photo','quickPhotoSwap','Intercambiar fotos',svg('M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4'),()=>startPhotoSwap());
 const filters=action('photo','quickPhotoFilters','Filtros de la foto',editorIcon('filters'),()=>{
  dismiss();
  openSelectedPhotoFilters();
 });
 strip.prepend(filters,collage,exchange,remove);

 let swap=null;
 const swapPrompt=document.createElement('div');
 swapPrompt.id='photoSwapPrompt';
 swapPrompt.hidden=true;
 swapPrompt.innerHTML='<span role="status">Toca otra foto para intercambiar</span><button type="button">Cancelar</button>';
 document.body.append(swapPrompt);
 const destinations=document.createElementNS('http://www.w3.org/2000/svg','svg');
 destinations.id='photoSwapDestinations';
 destinations.setAttribute('aria-hidden','true');
 destinations.style.display='none';
 document.body.append(destinations);

 function cancelPhotoSwap(){
  swap=null;
  swapPrompt.hidden=true;
  destinations.style.display='none';
 }
 swapPrompt.querySelector('button').onclick=cancelPhotoSwap;
 function exchangePhotos(page,from,to){
  historyGroup=null;
  [page.images[from],page.images[to]]=[page.images[to],page.images[from]];
  [page.crops[from],page.crops[to]]=[page.crops[to],page.crops[from]];
  page.image=page.images[0];
  const opened=photoFramesOpen.get(page);
  if(opened)photoFramesOpen.set(page,new Set([...opened].map(i=>i===from?to:i===to?from:i)));
  if(quick?.page===page&&quick.type==='photo')quick.index=to;
  selectPhoto(page,to);
  sync();
  persist();
  toast('Fotos intercambiadas. Puedes deshacerlo.');
 }
 window.startPhotoSwap=()=>{
  const page=state.pages[state.current], count=sources(page).length;
  if(activePhoto?.page!==page||activePhoto.index>=count||count<2)return;
  const from=activePhoto.index;
  if(count===2){exchangePhotos(page,from,1-from);return}
  swap={page,from,crops:page.crops.slice(),pointer:null};
  updatePhotoSwap();
  swapPrompt.querySelector('button').focus({preventScroll:true});
 };
 function updatePhotoSwap(){
  if(!swap)return;
  const {page,from,crops}=swap;
  if(page!==state.pages[state.current]||page.crops.length!==crops.length||
     crops.some((crop,index)=>page.crops[index]!==crop)||document.querySelector('dialog[open]')){
   cancelPhotoSwap();
   return;
  }
  const rect=cv.getBoundingClientRect();
  destinations.setAttribute('viewBox','0 0 '+cv.width+' '+cv.height);
  Object.assign(destinations.style,{display:'block',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
  destinations.replaceChildren();
  for(let index=0;index<crops.length;index++){
   if(index===from)continue;
   const shape=document.createElementNS(destinations.namespaceURI,'polygon');
   shape.setAttribute('points',photoShape(page,index).map(p=>p.join(',')).join(' '));
   shape.setAttribute('vector-effect','non-scaling-stroke');
   destinations.append(shape);
  }
  swapPrompt.hidden=false;
 }
 function stopSwapPointer(event){
  event.preventDefault();
  event.stopImmediatePropagation();
 }
 cv.addEventListener('pointerdown',event=>{
  if(!swap||event.button!==0||!event.isPrimary)return;
  stopSwapPointer(event);
  swap.pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
 },true);
 cv.addEventListener('pointerup',event=>{
  if(!swap)return;
  stopSwapPointer(event);
  const {pointer,page,from}=swap;
  swap.pointer=null;
  if(!pointer||pointer.id!==event.pointerId||Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>10)return;
  const to=photoIndexAt(page,point(event),cv.width,cv.height);
  if(to<0||to===from)return;
  cancelPhotoSwap();
  exchangePhotos(page,from,to);
 },true);
 cv.addEventListener('pointercancel',()=>{if(swap)swap.pointer=null});
 document.addEventListener('pointerdown',event=>{
  if(swap&&event.target!==cv&&!swapPrompt.contains(event.target))cancelPhotoSwap();
 },true);
 document.addEventListener('keydown',event=>{
  if(!swap||!['Escape','Delete'].includes(event.key))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(event.key==='Escape')cancelPhotoSwap();
 },true);
 function lockLabel(button,locked,scope){let label=(locked?'Desbloquear ':'Bloquear ')+scope;if(button.getAttribute('aria-label')!==label||button.dataset.locked!==String(locked)){button.innerHTML='<span class="dock-action-icon">'+(locked?icons.lock:icons.unlock)+'</span>';button.setAttribute('aria-label',label);button.title=label;button.dataset.locked=String(locked)}button.setAttribute('aria-pressed',String(locked))}
 function update(){const order=isMobileEditor()?['quickPhotoCrop','quickPhotoReplace','quickPhotoSwap','quickPhoto-plus','quickPhotoFilters']:['quickPhotoCrop','quickPhotoFilters','quickPhotoCollage','quickPhotoSwap','quickPhotoDelete'];order.push(...(window.owPhotoControlShortcutOrder||[]));if(order.some((id,i)=>strip.children[i]!==$(id)))for(const id of [...order].reverse())strip.prepend($(id));updatePhotoSwap();let p=state.pages[state.current],valid=quick&&quick.page===p&&!document.body.classList.contains('inspector-writing')&&!document.querySelector('dialog[open]');if(valid&&quick.type==='text')valid=selectedText===quick.key&&!!p[quick.key];if(valid&&quick.type==='photo')valid=quick.index<sources(p).length&&activePhoto?.page===p&&activePhoto.index===quick.index;let show=!!valid&&!drag&&!pending?.moved,reserve=!!valid||!!pending&&document.body.classList.contains('context-action-mode');dock.hidden=!show;let changed=document.body.classList.contains('context-action-mode')!==reserve;document.body.classList.toggle('context-action-mode',reserve);document.body.classList.remove('quick-photo-mode');if(changed)requestAnimationFrame(()=>refreshSelection());if(inspectorReturn?.page!==p)inspectorReturn=null;inspectorBack.hidden=(!window.owHasControlShortcut?.()&&(!inspectorReturn||mobileTool!=='text'))||document.body.classList.contains('inspector-writing');if(!valid){lastTarget=null;scheduleScrollArrows();return}
  duplicate.disabled=p.freeTextKeys.length>=12;
  let target=quick.type+':'+(quick.key??quick.index),newTarget=lastTarget?.page!==p||lastTarget?.id!==target;lastTarget={page:p,id:target};if(newTarget)textView='main';for(let b of actions)b.hidden=b.dataset.contextType!==quick.type||(quick.type==='text'&&b.dataset.dockView!=='header'&&b.dataset.dockView!==textView);back.hidden=quick.type!=='text'||textView==='main';sizeGroup.hidden=quick.type!=='text'||textView!=='format';strip.classList.toggle('dock-primary',quick.type==='text'&&textView==='main');dock.dataset.textView=quick.type==='text'?textView:'';dock.setAttribute('aria-label',quick.type==='text'?'Acciones del texto seleccionado':'Acciones de la foto seleccionada');let label=quick.type==='text'?(textView==='format'?'Texto':textName(quick.key)):'Foto '+(quick.index+1);if(name.textContent!==label)name.textContent=label;
  if(quick.type==='text'){let s=richStyle(p,quick.key);smaller.disabled=s.size<=12;larger.disabled=s.size>=180;bold.setAttribute('aria-pressed',String(s.bold&&!s.black));black.setAttribute('aria-pressed',String(s.black));italic.setAttribute('aria-pressed',String(s.italic));add.disabled=false;lockLabel(textLock,!!p.textLocks[quick.key],'posición')}
  else{let c=p.crops[quick.index];for(let [key,b]of Object.entries(photoSteps))b.disabled=!!c.locked||!photoControl(key)||photoControl(key).disabled;crop.disabled=replace.disabled=reset.disabled=!!c.locked;fit.disabled=p.crops.some(c=>c.locked);fit.setAttribute('aria-pressed',String(p.imageFit==='contain'));exchange.hidden=remove.hidden=collage.hidden=sources(p).length<2;lockLabel(photoLock,!!c.locked,'encuadre')}
  dock.style.left=isMobileEditor()?'8px':(document.querySelector('main').getBoundingClientRect().left+12)+'px';if(show){let height=Math.ceil(dock.getBoundingClientRect().height)+12;document.documentElement.style.setProperty('--context-dock-height',height+'px')}if(newTarget)strip.scrollLeft=0;hint.hidden=strip.scrollWidth<=strip.clientWidth+1;scheduleScrollArrows();
 }
 strip.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;let buttons=Array.from(strip.querySelectorAll('button')).filter(b=>!b.hidden&&!b.disabled&&b.getClientRects().length),i=buttons.indexOf(document.activeElement);if(i<0)return;e.preventDefault();let next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length;buttons[next].focus({preventScroll:true});buttons[next].scrollIntoView({block:'nearest',inline:'nearest'})});
 strip.addEventListener('wheel',e=>{if(strip.scrollWidth>strip.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){strip.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});

 // The first tap selects; a subsequent drag pans the selected photo in its cell.
 function photoDragFrame(p,index){
  let source=sources(p)[index],im=picture(source),crop=p.crops[index];if(!im||crop.locked)return null;
  let w=cv.width,h=cv.height;if(usesCollage(p)){let cell=cells(sources(p).length,w-2*p.margin,h-2*p.margin,p.collageStyle,p.gap)[index];w=cell[2];h=cell[3]}
  let photo=croppedPhoto(im,crop.region),scale=(p.imageFit==='contain'?Math.min(w/photo.width,h/photo.height):Math.max(w/photo.width,h/photo.height))*crop.zoom,r=cv.getBoundingClientRect();
  return {source,crop,x:crop.x,y:crop.y,spanX:w-photo.width*scale,spanY:h-photo.height*scale,scaleX:cv.width/r.width,scaleY:cv.height/r.height}
 }
 function validPhotoGesture(hit){let g=hit?.photoDrag;return g&&hit.page===state.pages[state.current]&&hit.page.crops[hit.index]===g.crop&&sources(hit.page)[hit.index]===g.source}
 function syncPhotoGesture(hit){let card=document.querySelector('[data-photo-index="'+hit.index+'"]');for(let [axis,label] of [['x','Horizontal'],['y','Vertical']]){let input=card?.querySelector('input[type="range"][aria-label^="'+label+'"]');if(input)input.value=hit.page.crops[hit.index][axis]}}
 function cancelPhotoGesture(hit){if(!validPhotoGesture(hit))return;Object.assign(hit.photoDrag.crop,{x:hit.photoDrag.x,y:hit.photoDrag.y});syncPhotoGesture(hit)}
 const move=cv.onpointermove;
 cv.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||pending&&pending.id!==e.pointerId)return;
  let p=state.pages[state.current],pt=point(e),key=textHitKeys(p).find(k=>{let b=textBounds[k];return p[k]&&b&&pt.x>=b.x&&pt.x<=b.x+b.w&&pt.y>=b.y&&pt.y<=b.y+b.h}),previousPhoto=!selectedText&&!window.owSelectionCleared&&activePhoto?.page===p?activePhoto.index:-1;
  inspectorReturn=null;window.owSelectionCleared=false;pending={time:performance.now(),id:e.pointerId,page:p,x:e.clientX,y:e.clientY,moved:false,key,original:key?structuredClone(p.textPositions[key]):null};drag=null;
  if(key){chooseText(key);let b=textBounds[key];pending.dx=pt.x-b.x;pending.dy=pt.y-b.y}else{let index=photoIndexAt(p,pt,cv.width,cv.height);pending.index=index;if(index>=0){if(index===previousPhoto)pending.photoDrag=photoDragFrame(p,index);selectPhoto(p,index)}else{selectedText=null;activePhoto=null;quick=null}}
  cv.setPointerCapture(e.pointerId);e.preventDefault();refreshSelection();update()
 };
 cv.onpointermove=e=>{
  if(!pending||e.pointerId!==pending.id||pending.page!==state.pages[state.current])return;if(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<7&&!pending.moved)return;pending.moved=true;
  if(validPhotoGesture(pending)){
   let g=pending.photoDrag;if(g.crop.locked)return;e.preventDefault();for(let [axis,span,scale,delta] of [['x',g.spanX,g.scaleX,e.clientX-pending.x],['y',g.spanY,g.scaleY,e.clientY-pending.y]])g.crop[axis]=Math.abs(span)<.5?g[axis]:Math.max(0,Math.min(100,g[axis]+delta*scale/span*100));
   syncPhotoGesture(pending);requestEditorPreview();return
  }
  if(!pending.key||pending.page.textLocks[pending.key])return;if(!drag){pending.page.textPositions[pending.key]={...currentTextPosition(pending.key)};drag={key:pending.key,dx:pending.dx,dy:pending.dy}}move(e);update()
 };
 cv.onpointerup=e=>{
  if(!pending||pending.id!==e.pointerId)return;let hit=pending,wasDragging=!!drag,wasPhotoDragging=!!hit.photoDrag&&hit.moved;pending=null;drag=null;clearTextGuides();if(hit.page!==state.pages[state.current])return;
  if(!wasDragging&&!wasPhotoDragging&&(hit.moved||performance.now()-hit.time>600)){finishSelection();return}
  let changedPhoto=validPhotoGesture(hit)&&(Math.abs(hit.photoDrag.crop.x-hit.photoDrag.x)>.000001||Math.abs(hit.photoDrag.crop.y-hit.photoDrag.y)>.000001);if(wasDragging||changedPhoto){historyGroup=null;persist();historyGroup=null}
  if(mobileTool)closeToolDrawer();if(hit.key){chooseText(hit.key);quick={type:'text',page:hit.page,key:hit.key}}else if(hit.index>=0){selectPhoto(hit.page,hit.index);quick={type:'photo',page:hit.page,index:hit.index}}else{finishSelection();return}
  refreshSelection();update();requestAnimationFrame(()=>{refreshSelection();update()})
 };
 cv.onpointercancel=e=>{if(!pending||pending.id!==e.pointerId)return;let hit=pending;pending=null;cancelPhotoGesture(hit);if(drag){if(hit.original)hit.page.textPositions[hit.key]=hit.original;else delete hit.page.textPositions[hit.key]}drag=null;clearTextGuides();render(false)};
 cv.addEventListener('lostpointercapture',e=>{if(pending?.id===e.pointerId)cv.onpointercancel(e)});
 window.addEventListener('resize',()=>{if(pending?.photoDrag)cv.onpointercancel({pointerId:pending.id})});
 document.addEventListener('pointerdown',e=>{outside=null;if(e.target===cv||e.target.closest('#contextActionDock'))return;if(e.target.closest('.stage,main,.workspace')&&!e.target.closest('button,a,input,select,textarea,label,summary,dialog,aside,#toolDrawer,nav,header'))outside={id:e.pointerId,x:e.clientX,y:e.clientY};else if(quick)dismiss()},{capture:true});
 document.addEventListener('pointerup',e=>{let hit=outside;outside=null;if(hit&&hit.id===e.pointerId&&Math.hypot(e.clientX-hit.x,e.clientY-hit.y)<8)finishSelection()});document.addEventListener('pointercancel',()=>outside=null);
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;if(quick||selectedText||activePhoto||window.owSelectedOverlay?.()||!$('toolDrawer').hidden){e.preventDefault();finishSelection()}});
 const closePanel=$('closeToolDrawer').onclick;$('closeToolDrawer').onclick=e=>{closePanel(e);finishSelection()};
 // Keep deletion next to the selection lock; typography lives in Fuente.
 const headerDelete=$('quickTextDelete');headerDelete.dataset.dockView='header';
 headerDelete.querySelector('.dock-action-label')?.remove();
 header.insertBefore(headerDelete,textLock);
 format.classList.add('retired-format-action');
 $('quickTextStyle').querySelector('.dock-action-icon').innerHTML=editorIcon('font');
 $('richTarget').addEventListener('change',()=>{if(inspectorReturn&&$('richTarget').value!==inspectorReturn.key)inspectorReturn=null;update()});
 const selection=refreshSelection;refreshSelection=function(){selection();update()};const before=render;render=function(refresh=true){before(refresh);update()};window.addEventListener('resize',update);window.addEventListener('scroll',update,{passive:true});window.visualViewport?.addEventListener('resize',update);update();
})();
