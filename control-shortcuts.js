// Shortcuts navigate to shared controls. They never copy values or record history.
(function(){
 const drawer=$('toolDrawer'),content=$('toolDrawerContent'),dock=$('contextActionDock'),strip=$('contextDockActions');
 const buttons=[],desktop=document.createElement('div');
 desktop.id='selectionControlShortcuts';desktop.hidden=true;desktop.setAttribute('role','group');desktop.setAttribute('aria-label','Ajustes rápidos de la selección');content.before(desktop);
 let returning=null,highlight=null,highlightTimer=null,revealFrame=null,busy=false;
 const paths={
  shortcutOpacity:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0v18M12 6h4m-4 4h7m-7 4h7m-7 4h4',
  shortcutOverlay:'M3 3h12v12H3zM9 18v3h12V9h-3M9 6v6m-3-3h6',
  shortcutSize:'M3 19 9 5l6 14M5 14h8M19 6v13m-2-11 2-2 2 2m-4 9 2 2 2-2',
  shortcutFill:'m5 10 7-7 8 8-7 7-8-8ZM4 11h15M8 2l5 5M20 16s-2 2-2 3a2 2 0 0 0 4 0c0-1-2-3-2-3',
  shortcutBackground:'M4 4h16v16H4zM8 16l4-8 4 8m-6-3h4',
  shortcutBorder:'M4 20 12 3l8 17M8 13h8M8 20l4-9 4 9',
  shortcutShadow:'M7 17 12 5l5 12M9 13h6M11 21l4-10 5 12',
  shortcutSpacing:'M5 5v14M19 5v14M8 12h8m-6-3-3 3 3 3m4-6 3 3-3 3'
 };
 Object.assign(editorIconPaths,paths);
 const definitions={
  photo:[['fit','Encaje','fitContain'],['overlay','Superponer','shortcutOverlay'],['opacity','Opacidad','shortcutOpacity'],['fill','Relleno','shortcutFill']],
  text:[['size','Tamaño','shortcutSize'],['background','Fondo','shortcutBackground'],['border','Contorno','shortcutBorder'],['shadow','Sombra','shortcutShadow'],['spacing','Espaciado','shortcutSpacing']]
 };
 function selected(){
  const page=state.pages[state.current],overlay=window.owSelectedOverlay?.();
  if(overlay)return {type:'overlay',page,id:overlay.layer.id};
  if(window.owSelectionCleared)return null;
  if(selectedText&&page[selectedText])return {type:'text',page,key:selectedText};
  if(activePhoto?.page===page&&sources(page)[activePhoto.index])return {type:'photo',page,index:activePhoto.index};
  return null;
 }
 function valid(target){
  if(!target||target.page!==state.pages[state.current])return false;
  if(target.type==='text')return selectedText===target.key&&!!target.page[target.key];
  if(target.type==='overlay')return window.owSelectedOverlay?.()?.layer.id===target.id;
  return activePhoto?.page===target.page&&activePhoto.index===target.index&&!!sources(target.page)[target.index];
 }
 function clearHighlight(){if(revealFrame!==null)cancelAnimationFrame(revealFrame);revealFrame=null;clearTimeout(highlightTimer);highlight?.classList.remove('shortcut-control-highlight');highlight=null}
 function cancel(){if(returning)$('contextInspectorBack').hidden=true;returning=null;clearHighlight()}
 function reveal(node,target){
  clearHighlight();
  if(!node)return;
  for(let parent=node.closest('details');parent;parent=parent.parentElement?.closest('details'))parent.open=true;
  revealFrame=requestAnimationFrame(()=>{
   revealFrame=null;if(!valid(target)||drawer.hidden||node.hidden||!content.contains(node))return;
   const rect=node.getBoundingClientRect(),bounds=content.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   content.scrollTop=Math.max(0,content.scrollTop+rect.top-bounds.top-10);
   highlight=node;node.classList.add('shortcut-control-highlight');
   highlightTimer=setTimeout(()=>{node.classList.remove('shortcut-control-highlight');if(highlight===node)highlight=null},1600);
  });
 }
 function prepare(target){
  window.owQuickActions.suspend();
  if(target.type==='text'){
   selectedText=target.key;activePhoto=null;window.owSelectionCleared=false;
   $('richTarget').value=target.key;$('richTarget').dispatchEvent(new Event('change',{bubbles:true}));
   activatePanel('text');
  }else{
   activatePanel('photos');
   if(target.type==='photo'){selectedText=null;window.owSelectionCleared=false;selectPhoto(target.page,target.index)}
  }
 }
 function textControl(action){
  const tab=action==='size'?'text':action==='spacing'?'layout':'effects';
  $(tab==='layout'?'textMode-position':'richTab-'+tab).click();
  if(action==='spacing'){
   $('textFineControls').open=true;$('textSpacingControls').open=true;
   return $('textSpacingControls');
  }
  if(action==='size')return $('rich-size').closest('.safe-range')||$('rich-size');
  return $('richPane-'+action).closest('.text-effect-section');
 }
 function navigate(action,source){
  const target=source||window.owQuickActions.current()||selected();
  if(!valid(target)||document.querySelector('dialog[open]'))return;
  if(action==='fit'){ $('toggleImageFit')?.click(); return; }
  // The image picker must open inside the original user gesture.
  if(action==='overlay'&&target.page.overlays.length>=12){$('addOverlayImage').click();return}
  cancel();prepare(target);
  let node;
  if(target.type==='text')node=textControl(action);
  else if(action==='fit')node=$('photoInputRow');
  else if(action==='opacity')node=target.type==='overlay'?$('layer-opacity').closest('.layer-range'):$('photoOpacityControl');
  else if(action==='fill')node=$('fillControls');
  else if(action==='overlay'){
   node=$('addOverlayImage');
  }
  returning={...target,action};
  update();reveal(node,target);
  if(action==='overlay')$('addOverlayImage').click();
 }
 function create(host,type,action,label,icon,prefix){
  const button=document.createElement('button');button.type='button';button.id=prefix+action[0].toUpperCase()+action.slice(1);
  button.className='control-shortcut';button.dataset.shortcutType=type;button.dataset.shortcutAction=action;
  button.title=label;button.setAttribute('aria-label',label+(type==='text'?' del texto':''));
  button.innerHTML='<span class="dock-action-icon">'+editorIcon(icon)+'</span><span class="dock-action-label">'+label+'</span>';
  button.onclick=()=>navigate(action);host.append(button);buttons.push(button);return button;
 }
 for(const [type,entries]of Object.entries(definitions))for(const [action,label,icon]of entries){
  create(strip,type,action,label,icon,type==='photo'?'quickPhotoControl':'quickTextControl');
  create(desktop,type,action,label,icon,type==='photo'?'inspectorPhotoControl':'inspectorTextControl');
 }
 window.owPhotoControlShortcutOrder=['quickPhotoControlFit','quickPhotoControlOverlay','quickPhotoControlOpacity','quickPhotoControlFill'];
 // Use the same preset list and editing path as the text inspector.
 const tagQuick=document.createElement('div'),tagSelect=document.createElement('select');
 tagQuick.id='quickTagPresets';tagQuick.hidden=true;tagSelect.setAttribute('aria-label','Elegir etiqueta predefinida');tagSelect.title='Elegir etiqueta predefinida';
 tagSelect.append(new Option('Etiquetas',''));
 for(const option of $('tagPresetPicker').options)if(option.value)tagSelect.add(new Option(option.textContent,option.value));
 const tagVisual=document.createElement('span');tagVisual.className='quick-tag-visual';tagVisual.setAttribute('aria-hidden','true');tagVisual.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h9l9 9-8 8-9-9V4Z"/><circle cx="8" cy="8" r="1"/></svg><span>Etiquetas</span>';tagQuick.append(tagVisual,tagSelect);$('quickTextAdd').after(tagQuick);document.addEventListener('DOMContentLoaded',()=>{const anchor=$('quickTextAdd').closest('.split-add-text');if(anchor)anchor.after(tagQuick)});
 tagSelect.onchange=()=>{const value=tagSelect.value;tagSelect.value='';const selection=window.owQuickActions.current();if(!value||selection?.type!=='text'||selection.key!=='tag')return;const picker=$('tagPresetPicker');$('richTarget').value='tag';picker.value=value;picker.dispatchEvent(new Event('change',{bubbles:true}));};
 const photoActions=$('photoInputRow'),uploadAction=photoActions?.querySelector('.upload');
 if(uploadAction){
  for(const node of [...uploadAction.childNodes])if(node.nodeType===3)node.remove();
  const visual=document.createElement('span');visual.className='photo-action-visual';
  visual.innerHTML=editorIcon('replace')+'<span>Añadir</span>';uploadAction.append(visual);
  uploadAction.title='Añadir fotos';
 }
 const overlayAction=$('addOverlayImage');
 if(overlayAction){overlayAction.innerHTML=editorIcon('shortcutOverlay')+'<span>Superponer</span>';overlayAction.title='Superponer imagen';}
 // Reuse the existing back button and the dock's own selection restoration.
 window.owHasControlShortcut=()=>!!returning&&valid(returning)&&!drawer.hidden;
 window.owReturnControlShortcut=()=>{
  if(!window.owHasControlShortcut()){returning=null;return false}
  const target=returning;returning=null;back.hidden=true;clearHighlight();
  if(target.type==='overlay'){
   const layer=window.owSelectedOverlay?.();
   if(layer)window.owChooseOverlay?.(target.id);
  }else if(isMobileEditor())window.owQuickActions.restore(target);
  else{
   if(target.type==='text')$('richTab-text').click();
   content.scrollTop=0;
  }
  update();
  const prefix=isMobileEditor()&&target.type!=='overlay'?'quick':'inspector',type=target.type==='text'?'Text':'Photo';
  $(prefix+type+'Control'+target.action[0].toUpperCase()+target.action.slice(1))?.focus({preventScroll:true});
  return true;
 };
 const back=$('contextInspectorBack'),backLabel=document.createElement('span');backLabel.textContent='Volver a la barra';back.append(backLabel);
 back.title='Volver a la barra';back.setAttribute('aria-label',back.title);
 const nativeFinish=window.owFinishSelection;
 window.owFinishSelection=function(){cancel();nativeFinish();update()};
 function update(){
  if(busy)return;busy=true;
  try{
   if(returning&&(!valid(returning)||drawer.hidden))cancel();
   const target=selected(),quick=window.owQuickActions.current(),writing=document.body.classList.contains('inspector-writing');
   const kind=target?.type==='text'?'text':'photo';
   tagQuick.hidden=!(quick?.type==='text'&&quick.key==='tag'&&!dock.hidden&&dock.dataset.textView==='main');
   desktop.hidden=isMobileEditor()&&target?.type!=='overlay'||drawer.hidden||!target||writing||mobileTool!==(kind==='text'?'text':'photos');
   desktop.dataset.selectionType=target?.type||'';
   for(const button of buttons){
    const inDock=button.parentElement===strip,selection=inDock?quick:target;
    let show=!!selection&&button.dataset.shortcutType===(selection.type==='text'?'text':'photo');
    if(inDock)show=show&&!dock.hidden&&(selection.type!=='text'||dock.dataset.textView==='main');
    if(button.dataset.shortcutAction==='fill')show=show&&selection?.type==='photo'&&!$('fillControls').hidden;
    if(selection?.type==='overlay'&&button.dataset.shortcutAction==='fit')show=false;
    button.hidden=!show;
    const active=!!returning&&valid(returning)&&returning.action===button.dataset.shortcutAction;
    setEditorAttribute(button,'aria-pressed',String(active));
   }
   const photoRow=$('photoInputRow');
   if(photoRow){
    const upload=photoRow.querySelector('.upload');
    if(upload&&photoRow.firstElementChild!==upload)photoRow.prepend(upload);
    const fitBox=photoRow.querySelector('.photo-fit-control');
    if(upload&&fitBox&&upload.nextElementSibling!==fitBox)upload.after(fitBox);
    const opacity=$('inspectorPhotoControlOpacity');
    if(opacity&&opacity.parentElement!==photoRow)photoRow.append(opacity);
    if(opacity)opacity.hidden=false;
   }
   const seam=$('collageSeamControls');
   if(seam)seam.hidden=!(mobileTool==='photos'&&photoToolMode==='collage'&&usesCollage(state.pages[state.current]));
   const minus=$('quickPhoto-minus'),plus=$('quickPhoto-plus');
   if(minus&&plus){const filters=$('quickPhotoFilters');if(plus.parentElement!==strip)filters.before(plus);if(plus.previousElementSibling!==minus)plus.before(minus);}
   const field=$('richContent');
   if(field&&field.getClientRects().length){field.style.height='auto';field.style.height=Math.min(160,Math.max(48,field.scrollHeight))+'px';}
   if(window.owHasControlShortcut()&&!writing)back.hidden=false;
   back.classList.toggle('control-shortcut-back',window.owHasControlShortcut());
  }finally{busy=false}
 }
 // An uploaded overlay becomes the new target, through the existing layer selector.
 window.addEventListener('owcards-overlay-added',event=>{
  const {page,layer}=event.detail;
  if(page!==state.pages[state.current]||window.owSelectedOverlay?.()?.layer.id!==layer.id)return;
  returning={type:'overlay',page,id:layer.id,action:'overlay'};
  update();reveal($('imageLayerControls'),returning);
 });
 const before=render;render=function(refresh=true){before(refresh);update()};
 const refresh=refreshSelection;refreshSelection=function(){refresh();update()};
 document.addEventListener('click',()=>queueMicrotask(update));
 document.addEventListener('input',()=>queueMicrotask(update));
 window.addEventListener('resize',()=>{clearHighlight();update()});
 update();
 // Every action in the scrollable row has a visible name, including photo actions.
 const photoLabels={quickPhotoCrop:'Recortar',quickPhotoReplace:'Reemplazar',quickPhotoSwap:'Intercambiar','quickPhoto-plus':'Acercar','quickPhoto-minus':'Alejar','quickPhoto-left':'Izquierda','quickPhoto-right':'Derecha','quickPhoto-up':'Arriba','quickPhoto-down':'Abajo',quickPhotoFilters:'Filtros',quickPhotoCollage:'Collage',quickPhotoDelete:'Eliminar'};
 for(const [id,label]of Object.entries(photoLabels)){
  const button=$(id);if(!button||button.querySelector('.dock-action-label'))continue;
  const caption=document.createElement('span');caption.className='dock-action-label';caption.textContent=label;button.append(caption);
 }
 document.addEventListener('DOMContentLoaded',()=>{
  const arrow=$('quickTextAddTypes');if(!arrow)return;
  const caption=document.createElement('span');caption.className='dock-action-label';caption.textContent='Tipos';arrow.append(caption);
 });
})();
