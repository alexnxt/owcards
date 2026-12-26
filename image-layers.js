(function(){
 editorIconPaths.layerLocked='M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3';
 editorIconPaths.layerUnlocked='M5 10h14v11H5zM8 10V7a4 4 0 0 1 7.5-2';
 let active=null,gesture=null,lastListPage=null,lastLayers=[];
 const selected=()=>active?.page===state.pages[state.current]?active.page.overlays.find(layer=>layer.id===active.id)||null:null;
 window.owSelectedOverlay=()=>{const layer=selected();return layer?{page:active.page,layer}:null};
 window.owChooseOverlay=id=>{const layer=state.pages[state.current].overlays.find(layer=>layer.id===id);if(layer)choose(layer)};
 const add=document.createElement('button'),file=document.createElement('input'),panel=document.createElement('div'),photoOpacity=document.createElement('div'),outline=document.createElement('div');
 add.id='addOverlayImage';add.type='button';add.innerHTML=editorIcon('photos')+'<span>Superponer imagen</span>';
 file.type='file';file.hidden=true;file.accept='image/png,image/jpeg,image/webp';file.id='overlayImageFile';
 panel.id='imageLayersPanel';panel.innerHTML='<h3>Imágenes superpuestas</h3><div id="imageLayerChoices" role="group" aria-label="Seleccionar imagen superpuesta"></div><div id="imageLayerControls" hidden><div class="layer-heading"><strong id="imageLayerName"></strong><button type="button" id="lockImageLayer" aria-label="Bloquear posición"></button></div><div id="imageLayerRanges"></div><button type="button" id="resetImageLayerSize">Tamaño original</button><div class="layer-order"><button type="button" id="lowerImageLayer">'+editorIcon('pages')+'<span>Atrás</span></button><button type="button" id="raiseImageLayer">'+editorIcon('pages')+'<span>Adelante</span></button><button type="button" id="deleteImageLayer" aria-label="Eliminar imagen superpuesta">'+editorIcon('trash')+'</button></div></div>';
 photoOpacity.id='photoOpacityControl';
 const strokePanel=document.createElement('section');
 strokePanel.id='overlayStrokeControls';
 strokePanel.innerHTML='<label class="overlay-stroke-toggle"><input id="overlayStrokeEnabled" type="checkbox"> Contorno</label><div id="overlayStrokeOptions" hidden><label class="overlay-stroke-color">Color <input id="overlayStrokeColor" type="color" value="#ffffff"></label><label for="overlayStrokeWidth">Grosor <output id="overlayStrokeWidthValue"></output></label><input id="overlayStrokeWidth" type="range" min="0" max="40" step="1" aria-label="Grosor del contorno"><label for="overlayStrokeOpacity">Opacidad <output id="overlayStrokeOpacityValue"></output></label><input id="overlayStrokeOpacity" type="range" min="0" max="100" step="1" aria-label="Opacidad del contorno"></div>';
 panel.querySelector('#resetImageLayerSize').after(strokePanel);
 const defaultStroke=()=>({enabled:false,color:'#ffffff',width:4,opacity:100});
 function changeStroke(key,value){
  const layer=selected();if(!layer)return;
  layer.stroke={...defaultStroke(),...layer.stroke,[key]:value};
  requestEditorPreview();persist();updateStroke(layer);
 }
 function updateStroke(layer){
  const stroke={...defaultStroke(),...layer?.stroke};
  $('overlayStrokeEnabled').checked=stroke.enabled;
  $('overlayStrokeOptions').hidden=!stroke.enabled;
  for(const [id,value] of [['overlayStrokeColor',stroke.color],['overlayStrokeWidth',stroke.width],['overlayStrokeOpacity',stroke.opacity]]){
   if(document.activeElement!==$(id))$(id).value=value;
  }
  setEditorText($('overlayStrokeWidthValue'),stroke.width+' px');
  setEditorText($('overlayStrokeOpacityValue'),stroke.opacity+' %');
 }
 strokePanel.querySelector('#overlayStrokeEnabled').onchange=e=>{historyGroup=null;changeStroke('enabled',e.target.checked);historyGroup=null};
 strokePanel.querySelector('#overlayStrokeColor').oninput=e=>changeStroke('color',e.target.value);
 strokePanel.querySelector('#overlayStrokeWidth').oninput=e=>changeStroke('width',+e.target.value);
 strokePanel.querySelector('#overlayStrokeOpacity').oninput=e=>changeStroke('opacity',+e.target.value);
 outline.id='imageLayerOutline';outline.hidden=true;outline.setAttribute('aria-hidden','true');
 outline.innerHTML='<span>Imagen superpuesta</span>';
 document.body.append(file,outline);$('imagesPanel').append(add,panel,photoOpacity);
 const ranges={};
 function range(host,key,label,min,max,step,change){
  const row=document.createElement('div'),heading=document.createElement('label'),output=document.createElement('output'),input=document.createElement('input');
  row.className='layer-range';heading.htmlFor='layer-'+key;heading.append(document.createTextNode(label),output);input.id='layer-'+key;input.type='range';input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',label);
  input.oninput=()=>change(+input.value);
  row.append(heading,input);host.append(row);ranges[key]={input,output};return input;
 }
 function edit(key,value){const layer=selected();if(!layer||layer.locked&&key!=='opacity')return;layer[key]=value;requestEditorPreview();persist()}
 range($('imageLayerRanges'),'width','Tamaño',1,400,1,value=>{
  const layer=selected(),image=layer&&picture(layer.src);if(!image)return;
  edit('width',Math.max(OVERLAY_MIN_WIDTH,Math.min(OVERLAY_MAX_WIDTH,overlayNaturalWidth(image,cv.width,layer.nativeWidth)*value/100)));
 });
 range($('imageLayerRanges'),'x','Horizontal',0,100,1,value=>edit('x',value));
 range($('imageLayerRanges'),'y','Vertical',0,100,1,value=>edit('y',value));
 range($('imageLayerRanges'),'opacity','Opacidad',0,100,1,value=>edit('opacity',value));
 range($('imageLayerRanges'),'rotation','Rotación',-180,180,1,value=>edit('rotation',value));
 range(photoOpacity,'photoOpacity','Opacidad de la foto',0,100,1,value=>{const p=state.pages[state.current];if(activePhoto?.page!==p||!p.crops[activePhoto.index])return;p.crops[activePhoto.index].opacity=value;requestEditorPreview();persist()});
 const beforeNodes=toolNodes;toolNodes=function(name){let nodes=beforeNodes(name);if(name==='photos'&&photoToolMode==='photos'){const row=$('photoInputRow');if(row&&!row.contains(add))row.insertBefore(add,row.firstChild);const index=nodes.indexOf(row);nodes.splice(index<0?0:index+1,0,panel);nodes.push(photoOpacity)}return nodes};
 const photoInputRow=$('photoInputRow');if(photoInputRow&&!photoInputRow.contains(add))photoInputRow.insertBefore(add,photoInputRow.firstChild);
 function drawOutline(){
  const layer=selected(),rect=cv.getBoundingClientRect();
  outline.hidden=!layer||!rect.width||!!document.querySelector('dialog[open]');
  if(outline.hidden)return;
  const box=imageLayerRect(layer,cv.width,cv.height);
  Object.assign(outline.style,{left:rect.left+box.x*rect.width/cv.width+'px',top:rect.top+box.y*rect.height/cv.height+'px',width:box.w*rect.width/cv.width+'px',height:box.h*rect.height/cv.height+'px',transform:'rotate('+(layer.rotation||0)+'deg)'});
  outline.classList.toggle('is-locked',layer.locked);
 }
 function choose(layer){
  window.owFinishSelection();
  active={page:state.pages[state.current],id:layer.id};
  window.owSelectionCleared=false;selectedText=null;activePhoto=null;
  if(mobileTool!=='photos'||$('toolDrawer').hidden){photoToolMode='photos';activatePanel('photos')}
  update();refreshSelection();
 }
 add.onclick=()=>{if(state.pages[state.current].overlays.length>=12)return toast('Puedes superponer hasta 12 imágenes por tarjeta.');file.click()};
 file.onchange=async()=>{
  const chosen=file.files[0],page=state.pages[state.current];file.value='';
  if(!chosen)return;
  if(!['image/png','image/jpeg','image/webp'].includes(chosen.type)||chosen.size>20*1024*1024)return toast('Usa PNG, JPG o WebP de menos de 20 MB.');
  add.disabled=true;
  const revision=owProjectStorage.revision;
  try{
   let nativeWidth;const src=await preparePhoto(chosen,width=>nativeWidth=width),image=new Image();image.src=src;await image.decode();
   if(page!==state.pages[state.current]||revision!==owProjectStorage.revision)return toast('La tarjeta cambió. Vuelve a añadir la imagen.');
   if(page.overlays.length>=12)return;
   imageCache.set(src,image);
   const layer={id:crypto.randomUUID(),src,x:50,y:50,width:overlayNaturalWidth(image,cv.width,nativeWidth),nativeWidth,ratio:image.naturalWidth/image.naturalHeight,opacity:100,locked:false};
   layer.width=Math.max(OVERLAY_MIN_WIDTH,layer.width);
   historyGroup=null;page.overlays.push(layer);choose(layer);sync();persist();historyGroup=null;
   window.dispatchEvent(new CustomEvent('owcards-overlay-added',{detail:{page,layer}}));
  }catch{toast('No se pudo abrir la imagen superpuesta.')}
  finally{add.disabled=false}
 };
 function update(){
  const page=state.pages[state.current],layer=selected();if(active&&!layer)active=null;
  panel.hidden=!page.overlays.length;
  if(mobileTool==='photos'&&photoToolMode==='photos')$('removeImage').hidden=!imageAssets(page).length;
  const changed=lastListPage!==page||lastLayers.length!==page.overlays.length||page.overlays.some((layer,i)=>layer.id!==lastLayers[i]?.id||layer.src!==lastLayers[i]?.src);
  if(changed){
   lastListPage=page;lastLayers=page.overlays.map(({id,src})=>({id,src}));const list=$('imageLayerChoices');list.replaceChildren();
   page.overlays.forEach((layer,index)=>{const button=document.createElement('button'),image=document.createElement('img'),label=document.createElement('span');button.type='button';button.dataset.layerId=layer.id;image.src=layer.src;image.alt='';label.textContent='Imagen '+(index+1);button.append(image,label);button.onclick=()=>{if(selected()===layer)window.owFinishSelection();else choose(layer)};list.append(button)});
  }
  panel.querySelectorAll('[data-layer-id]').forEach(button=>setEditorAttribute(button,'aria-pressed',String(button.dataset.layerId===layer?.id)));
  $('imageLayerControls').hidden=!layer;
  if(layer){
   updateStroke(layer);
   setEditorText($('imageLayerName'),'Imagen superpuesta '+(page.overlays.indexOf(layer)+1));
   for(const key of ['width','x','y','opacity','rotation']){
    const {input,output}=ranges[key];let value=layer[key]??0;
    if(key==='width'){
     const image=picture(layer.src),native=image&&overlayNaturalWidth(image,cv.width,layer.nativeWidth);
     value=native?100*layer.width/native:100;
     input.min=String(native?Math.min(1,100*OVERLAY_MIN_WIDTH/native):1);
     input.max=String(native?Math.min(100*OVERLAY_MAX_WIDTH/native,Math.max(400,Math.ceil(value/100)*100)):400);
     input.step='any';
    }
    if(document.activeElement!==input)input.value=value;
    setEditorText(output,(key==='width'?Number(value.toFixed(2)):Math.round(value))+(key==='rotation'?'°':' %'));
    setEditorProperty(input,'disabled',layer.locked&&key!=='opacity');
   }
   const lock=$('lockImageLayer'),label=layer.locked?'Desbloquear posición':'Bloquear posición';
   setEditorAttribute(lock,'aria-label',label);setEditorAttribute(lock,'title',label);setEditorAttribute(lock,'aria-pressed',String(layer.locked));
   if(lock.dataset.locked!==String(layer.locked)){lock.dataset.locked=String(layer.locked);lock.innerHTML=editorIcon(layer.locked?'layerLocked':'layerUnlocked')}
   $('resetImageLayerSize').disabled=layer.locked||!picture(layer.src);
   $('lowerImageLayer').disabled=page.overlays.indexOf(layer)===0;
   $('raiseImageLayer').disabled=page.overlays.indexOf(layer)===page.overlays.length-1;
  }
  const photo=activePhoto?.page===page&&sources(page)[activePhoto.index];
  photoOpacity.hidden=!photo||!!layer;
  if(photo){const value=page.crops[activePhoto.index].opacity??100;if(document.activeElement!==ranges.photoOpacity.input)ranges.photoOpacity.input.value=value;setEditorText(ranges.photoOpacity.output,Math.round(value)+' %')}
  window.refreshPrecisionControls?.();
  drawOutline();
 }
 $('resetImageLayerSize').onclick=()=>{const layer=selected(),image=layer&&picture(layer.src);if(!layer||layer.locked||!image)return;historyGroup=null;layer.width=overlayNaturalWidth(image,cv.width,layer.nativeWidth);render(false);persist();historyGroup=null};
 $('lockImageLayer').onclick=()=>{const layer=selected();if(!layer)return;historyGroup=null;layer.locked=!layer.locked;render(false);persist()};
 function reorder(delta){const page=state.pages[state.current],layer=selected(),index=page.overlays.indexOf(layer);if(index<0||index+delta<0||index+delta>=page.overlays.length)return;historyGroup=null;[page.overlays[index],page.overlays[index+delta]]=[page.overlays[index+delta],page.overlays[index]];render(false);persist()}
 $('lowerImageLayer').onclick=()=>reorder(-1);$('raiseImageLayer').onclick=()=>reorder(1);
 window.owRemoveOverlay=()=>{const page=state.pages[state.current],layer=selected();if(!layer)return;historyGroup=null;page.overlays.splice(page.overlays.indexOf(layer),1);active=null;window.owFinishSelection();sync();persist();historyGroup=null;toast('Imagen superpuesta eliminada. Deshacer la recupera.')};
 $('deleteImageLayer').onclick=window.owRemoveOverlay;
 const duplicate=document.createElement('button');duplicate.type='button';duplicate.id='duplicateImageLayer';duplicate.textContent='Duplicar';
 $('resetImageLayerSize').after(duplicate);
 duplicate.onclick=()=>{
  const page=state.pages[state.current],layer=selected();if(!layer)return;
  if(page.overlays.length>=12)return toast('Puedes superponer hasta 12 imágenes por tarjeta.');
  historyGroup=null;const copy={...structuredClone(layer),id:crypto.randomUUID(),x:Math.min(100,layer.x+3),y:Math.min(100,layer.y+3),locked:false};
  page.overlays.push(copy);choose(copy);sync();persist();historyGroup=null;
 };
 // Stickers are ordinary image layers, so all existing editing tools apply.
 window.owInsertSticker=async(src,options={})=>{
  const current=state.pages[state.current],image=new Image();image.src=src;await image.decode();
  if(current!==state.pages[state.current])throw Error('La tarjeta cambió.');
  const pages=options.all?state.pages:[current];
  if(pages.some(p=>(p.overlays||[]).length>=12))throw Error('Alguna tarjeta ya tiene 12 imágenes superpuestas.');
  historyGroup=null;let chosen;
  for(const page of pages){
   page.overlays??=[];
   const pos=options.position||{},layer={id:crypto.randomUUID(),src,x:pos.x??50,y:pos.y??50,width:pos.width??18,ratio:image.naturalWidth/image.naturalHeight,nativeWidth:options.nativeWidth||image.naturalWidth,opacity:pos.opacity??100,rotation:pos.rotation??0,locked:false,stickerId:options.id};
   if(!layer.stickerId)delete layer.stickerId;
   page.overlays.push(layer);if(page===current)chosen=layer;
  }
  imageCache.set(src,image);if(chosen)choose(chosen);sync();persist();historyGroup=null;
  if(chosen)window.dispatchEvent(new CustomEvent('owcards-overlay-added',{detail:{page:current,layer:chosen}}));
  return chosen;
 };
 window.owNudgeOverlay=(layer,axis,direction,step)=>{if(layer.locked)return false;const next=Math.max(0,Math.min(100,layer[axis]+direction*step/(axis==='x'?cv.width:cv.height)*100));if(next===layer[axis])return false;layer[axis]=next;return true};
 function hit(event){const page=state.pages[state.current],pt=point(event);if(textHitKeys(page).some(key=>page[key]&&textBounds[key]&&pt.x>=textBounds[key].x&&pt.x<=textBounds[key].x+textBounds[key].w&&pt.y>=textBounds[key].y&&pt.y<=textBounds[key].y+textBounds[key].h))return null;return [...page.overlays].reverse().find(layer=>{return imageLayerContains(layer,pt,cv.width,cv.height)})}
 const down=cv.onpointerdown,move=cv.onpointermove,up=cv.onpointerup,cancel=cv.onpointercancel;
 cv.onpointerdown=event=>{
  const layer=hit(event);if(!layer||event.button!==0){active=null;drawOutline();return down(event)}
  if(!selected())window.owFinishSelection();active={page:state.pages[state.current],id:layer.id};window.owSelectionCleared=false;
  gesture={layer,page:active.page,id:event.pointerId,x:event.clientX,y:event.clientY,originalX:layer.x,originalY:layer.y,rect:cv.getBoundingClientRect(),changed:false};
  cv.setPointerCapture(event.pointerId);event.preventDefault();update();
 };
 cv.onpointermove=event=>{if(!gesture)return move(event);if(gesture.id!==event.pointerId||gesture.page!==state.pages[state.current]||gesture.layer.locked)return;
  const g=gesture,dx=event.clientX-g.x,dy=event.clientY-g.y;if(Math.hypot(dx,dy)<5&&!g.changed)return;
  g.layer.x=Math.max(0,Math.min(100,g.originalX+dx/g.rect.width*100));g.layer.y=Math.max(0,Math.min(100,g.originalY+dy/g.rect.height*100));g.changed=true;event.preventDefault();requestEditorPreview();
 };
 cv.onpointerup=event=>{if(!gesture)return up(event);if(gesture.id!==event.pointerId)return;const g=gesture;gesture=null;event.preventDefault();if(g.page!==state.pages[state.current])return;if(g.changed){historyGroup=null;render(false);persist();historyGroup=null}if(mobileTool!=='photos'||$('toolDrawer').hidden){photoToolMode='photos';activatePanel('photos')}update()};
 cv.onpointercancel=event=>{if(!gesture)return cancel(event);if(gesture.id!==event.pointerId)return;const g=gesture;gesture=null;g.layer.x=g.originalX;g.layer.y=g.originalY;render(false)};
 cv.addEventListener('lostpointercapture',event=>{if(gesture?.id===event.pointerId)cv.onpointercancel(event)});
 // Every selection exit, including clicks outside the card and Escape, clears the overlay.
 window.addEventListener('owcards-selection-clearing',()=>{
  if(gesture){gesture.layer.x=gesture.originalX;gesture.layer.y=gesture.originalY;gesture=null}
  active=null;drawOutline();
 });
 const removeAll=$('removeImage').onclick;$('removeImage').onclick=()=>{active=null;state.pages[state.current].overlays=[];removeAll()};
 const select=selectPhoto;selectPhoto=function(...args){active=null;select(...args);update()};
 const activate=activatePanel;activatePanel=function(name){if(name!=='photos')active=null;activate(name);update()};
 $('richTarget').addEventListener('change',()=>{active=null;drawOutline()});
 const refresh=refreshSelection;refreshSelection=function(){refresh();drawOutline()};
 const before=render;render=function(value=true){before(value);update()};
 window.addEventListener('resize',()=>{if(gesture)cv.onpointercancel({pointerId:gesture.id});drawOutline()});window.addEventListener('scroll',drawOutline,{passive:true});
 window.visualViewport?.addEventListener('resize',drawOutline);
 update();
})();
