// Gestures edit only the explicitly selected image. A completed gesture is one edit.
(function(){
 const pointers=new Map();let pinch=null,wheel=null,wheelTimer=null,swallow=false;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function available(){return !document.querySelector('dialog[open]')&&!document.body.classList.contains('inspector-writing')&&$('photoSwapPrompt').hidden&&!window.owClosingCards}
 function target(pt){
  if(!available()||selectedText||window.owSelectionCleared)return null;
  const page=state.pages[state.current],overlay=window.owSelectedOverlay?.();
  if(overlay){const layer=overlay.layer,r=imageLayerRect(layer,cv.width,cv.height);if(layer.locked||pt.x<r.x||pt.y<r.y||pt.x>r.x+r.w||pt.y>r.y+r.h)return null;return {page,layer,original:{width:layer.width,x:layer.x,y:layer.y}}}
  if(activePhoto?.page!==page)return null;const index=activePhoto.index,crop=page.crops[index];if(!crop||crop.locked||photoIndexAt(page,pt,cv.width,cv.height)!==index)return null;
  const src=sources(page)[index],im=picture(src);if(!im)return null;const photo=croppedPhoto(im,crop.region),m=page.margin;
  const box=usesCollage(page)?cells(sources(page).length,cv.width-2*m,cv.height-2*m,page.collageStyle,page.gap)[index].map((v,i)=>i<2?v+m:v):[0,0,cv.width,cv.height];
  const base=page.imageFit==='contain'?Math.min(box[2]/photo.width,box[3]/photo.height):Math.max(box[2]/photo.width,box[3]/photo.height);
  return {page,index,crop,src,box,pw:photo.width*base,ph:photo.height*base,original:{zoom:crop.zoom,x:crop.x,y:crop.y}};
 }
 function valid(g){return g&&g.page===state.pages[state.current]&&(g.layer?g.page.overlays.includes(g.layer)&&!g.layer.locked:g.page.crops[g.index]===g.crop&&sources(g.page)[g.index]===g.src&&!g.crop.locked)}
 function apply(g,factor,anchor,current){
  if(!valid(g))return false;const o=g.original;
  if(g.layer){const size=clamp(o.width*factor,OVERLAY_MIN_WIDTH,OVERLAY_MAX_WIDTH),ratio=size/o.width;g.layer.width=size;g.layer.x=clamp((current.x+(o.x/100*cv.width-anchor.x)*ratio)/cv.width*100,0,100);g.layer.y=clamp((current.y+(o.y/100*cv.height-anchor.y)*ratio)/cv.height*100,0,100)}
  else{const z=clamp(o.zoom*factor,.25,3),[x,y,w,h]=g.box,oldW=g.pw*o.zoom,oldH=g.ph*o.zoom,newW=g.pw*z,newH=g.ph*z;g.crop.zoom=z;
   for(const [axis,a,b,start,size,oldSize,newSize]of [['x',anchor.x,current.x,x,w,oldW,newW],['y',anchor.y,current.y,y,h,oldH,newH]]){const origin=start+(size-oldSize)*o[axis]/100,fraction=(a-origin)/oldSize,span=size-newSize;g.crop[axis]=Math.abs(span)<.001?o[axis]:clamp((b-fraction*newSize-start)/span*100,0,100)}
  }
  requestEditorPreview();return true;
 }
 function changed(g){const next=g.layer||g.crop;return Object.keys(g.original).some(k=>Math.abs(next[k]-g.original[k])>.000001)}
 function restore(g){if(g?.page===state.pages[state.current]&&(g.layer?g.page.overlays.includes(g.layer):g.page.crops[g.index]===g.crop))Object.assign(g.layer||g.crop,g.original)}
 function commit(g,cancel=false){if(!g)return;if(cancel||!valid(g))restore(g);else if(changed(g)){historyGroup=null;persist();historyGroup=null}window.owImageGestureActive=false;render(false);refreshSelection()}
 function finishWheel(){if(wheelTimer)clearTimeout(wheelTimer);wheelTimer=null;const g=wheel;wheel=null;commit(g)}
 function midpoint(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
 function logical(pt){const r=cv.getBoundingClientRect();return {x:(pt.x-r.left)*cv.width/r.width,y:(pt.y-r.top)*cv.height/r.height}}
 function distance(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 cv.addEventListener('pointerdown',event=>{
  if(event.pointerType!=='touch')return;
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(pointers.size===1){swallow=false;return}
  if(pointers.size!==2||!available())return;
  const center=logical(midpoint()),g=target(center);if(!g)return;
  finishWheel();
  const first=[...pointers.keys()][0];cv.onpointercancel?.({pointerId:first});
  // The first finger may have panned before the second arrived. Start from its restored state.
  Object.assign(g.original,g.layer?{width:g.layer.width,x:g.layer.x,y:g.layer.y}:{zoom:g.crop.zoom,x:g.crop.x,y:g.crop.y});
  pinch={...g,distance:Math.max(1,distance()),anchor:center};swallow=true;window.owImageGestureActive=true;drag=null;
  cv.setPointerCapture(event.pointerId);event.preventDefault();event.stopImmediatePropagation();
 },{capture:true,passive:false});
 cv.addEventListener('pointermove',event=>{
  if(pointers.has(event.pointerId))pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(!swallow)return;event.preventDefault();event.stopImmediatePropagation();if(pinch&&pointers.size===2)apply(pinch,distance()/pinch.distance,pinch.anchor,logical(midpoint()));
 },{capture:true,passive:false});
 function end(event,cancel){const tracked=pointers.has(event.pointerId);pointers.delete(event.pointerId);if(!swallow||!tracked)return;event.preventDefault();event.stopImmediatePropagation();if(pinch){const g=pinch;pinch=null;commit(g,cancel)}if(!pointers.size)swallow=false}
 cv.addEventListener('pointerup',e=>end(e,false),true);cv.addEventListener('pointercancel',e=>end(e,true),true);
 cv.addEventListener('wheel',event=>{
  if(pointers.size||pinch||drag)return;if(!event.altKey||event.ctrlKey||event.metaKey||!event.deltaY)return;const anchor=point(event);
  if(!wheel){const g=target(anchor);if(!g)return;wheel={...g,anchor,factor:1};historyGroup=null}
  if(!valid(wheel)){finishWheel();return}event.preventDefault();event.stopImmediatePropagation();window.owImageGestureActive=true;
  const amount=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);wheel.factor=clamp(wheel.factor*Math.exp(-clamp(amount,-500,500)*.0015),.05,20);apply(wheel,wheel.factor,wheel.anchor,wheel.anchor);clearTimeout(wheelTimer);wheelTimer=setTimeout(finishWheel,220);
 },{capture:true,passive:false});
 // Commit before another command can change the card or export its image.
 document.addEventListener('pointerdown',event=>{if(event.target!==cv){finishWheel();if(pinch)cancel()}},true);document.addEventListener('keydown',()=>{finishWheel();if(pinch)cancel()},true);
 function cancel(){finishWheel();if(pinch){const g=pinch;pinch=null;commit(g,true)}pointers.clear();swallow=false;window.owImageGestureActive=false}
 window.addEventListener('blur',cancel);window.addEventListener('resize',cancel);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
})();
