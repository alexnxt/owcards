const OVERLAY_MIN_WIDTH=0.01,OVERLAY_MAX_WIDTH=10000;
// Independent image layers share the same renderer in previews and exports.
function imageAssets(page){return [...sources(page),...(page.overlays||[]).map(layer=>layer.src)]}
function validImageLayers(page){
 if(page.overlays===undefined)return true;
 return Array.isArray(page.overlays)&&page.overlays.length<=12&&new Set(page.overlays.map(layer=>layer?.id)).size===page.overlays.length&&page.overlays.every(layer=>layer&&typeof layer.id==='string'&&layer.id.length<=100&&typeof layer.src==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(layer.src)&&['x','y','width','ratio','opacity'].every(key=>Number.isFinite(layer[key]))&&layer.x>=0&&layer.x<=100&&layer.y>=0&&layer.y<=100&&layer.width>=OVERLAY_MIN_WIDTH&&layer.width<=OVERLAY_MAX_WIDTH&&layer.ratio>0&&layer.ratio<=10000&&layer.opacity>=0&&layer.opacity<=100&&(layer.nativeWidth===undefined||Number.isFinite(layer.nativeWidth)&&layer.nativeWidth>=1&&layer.nativeWidth<=100000)&&(layer.rotation===undefined||Number.isFinite(layer.rotation)&&layer.rotation>=-180&&layer.rotation<=180)&&(layer.stickerId===undefined||typeof layer.stickerId==='string'&&layer.stickerId.length<=100)&&validOverlayStroke(layer.stroke)&&typeof layer.locked==='boolean');
}
function validOverlayStroke(stroke){return stroke===undefined||!!stroke&&typeof stroke.enabled==='boolean'&&/^#[a-f\d]{6}$/i.test(stroke.color)&&Number.isFinite(stroke.width)&&stroke.width>=0&&stroke.width<=40&&Number.isFinite(stroke.opacity)&&stroke.opacity>=0&&stroke.opacity<=100}
function overlayNaturalWidth(image,cardWidth,nativeWidth){
 return Math.max(OVERLAY_MIN_WIDTH,Math.min(OVERLAY_MAX_WIDTH,100*(nativeWidth||image.naturalWidth||image.width)/cardWidth));
}
function imageLayerRect(layer,width,height){const w=width*layer.width/100,h=w/layer.ratio;return {x:width*layer.x/100-w/2,y:height*layer.y/100-h/2,w,h}}
function imageLayerContains(layer,point,width,height){
 const r=imageLayerRect(layer,width,height),cx=r.x+r.w/2,cy=r.y+r.h/2,a=-(layer.rotation||0)*Math.PI/180,dx=point.x-cx,dy=point.y-cy;
 const x=cx+dx*Math.cos(a)-dy*Math.sin(a),y=cy+dx*Math.sin(a)+dy*Math.cos(a);
 return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
}
// Distance to the image's visible pixels, sampled at a bounded resolution.
// The field is reused while changing the stroke color, width or opacity.
const overlayStrokeCache=[];
function overlayDistanceLine(input,output,n,sites,limits){
 let k=0;sites[0]=0;limits[0]=-Infinity;limits[1]=Infinity;
 for(let q=1;q<n;q++){
  let s;
  do{s=((input[q]+q*q)-(input[sites[k]]+sites[k]*sites[k]))/(2*(q-sites[k]));if(s<=limits[k])k--;else break}while(k>=0);
  k++;sites[k]=q;limits[k]=s;limits[k+1]=Infinity;
 }
 k=0;for(let q=0;q<n;q++){while(limits[k+1]<q)k++;const d=q-sites[k];output[q]=d*d+input[sites[k]]}
}
function overlayStrokeSurface(image,rect,stroke){
 const scale=Math.min(1,1280/Math.max(rect.w,rect.h)),iw=Math.max(1,Math.round(rect.w*scale)),ih=Math.max(1,Math.round(rect.h*scale)),pad=Math.ceil(40*scale)+2,W=iw+2*pad,H=ih+2*pad;
 let entry=overlayStrokeCache.find(e=>e.image===image&&e.iw===iw&&e.ih===ih&&e.pad===pad);
 if(!entry){
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,pad,pad,iw,ih);
  const pixels=ctx.getImageData(0,0,W,H).data,alpha=new Uint8Array(W*H),dist=new Float32Array(W*H);
  for(let i=0;i<alpha.length;i++){alpha[i]=pixels[i*4+3];dist[i]=alpha[i]>8?0:1e12}
  const n=Math.max(W,H),a=new Float64Array(n),b=new Float64Array(n),sites=new Int32Array(n),limits=new Float64Array(n+1);
  for(let x=0;x<W;x++){for(let y=0;y<H;y++)a[y]=dist[y*W+x];overlayDistanceLine(a,b,H,sites,limits);for(let y=0;y<H;y++)dist[y*W+x]=b[y]}
  for(let y=0;y<H;y++){for(let x=0;x<W;x++)a[x]=dist[y*W+x];overlayDistanceLine(a,b,W,sites,limits);for(let x=0;x<W;x++)dist[y*W+x]=b[x]}
  entry={image,iw,ih,pad,W,H,alpha,dist,canvas,key:''};
 }else overlayStrokeCache.splice(overlayStrokeCache.indexOf(entry),1);
 overlayStrokeCache.push(entry);
 // Bound retained pixel buffers when many layers are present.
 let bytes=overlayStrokeCache.reduce((sum,e)=>sum+e.W*e.H*9,0);
 while(bytes>32*1024*1024&&overlayStrokeCache.length>1){const old=overlayStrokeCache.shift();bytes-=old.W*old.H*9}
 const key=stroke.color+'|'+stroke.width+'|'+scale;
 if(entry.key!==key){
  const ctx=entry.canvas.getContext('2d'),out=ctx.createImageData(W,H),data=out.data,rgb=[1,3,5].map(i=>parseInt(stroke.color.slice(i,i+2),16)),radius=stroke.width*scale;
  for(let i=0;i<entry.alpha.length;i++){
   const distance=Math.sqrt(entry.dist[i]),coverage=Math.max(0,Math.min(1,radius+.5-distance))*(1-entry.alpha[i]/255);
   const j=i*4;data[j]=rgb[0];data[j+1]=rgb[1];data[j+2]=rgb[2];data[j+3]=Math.round(255*coverage);
  }
  ctx.putImageData(out,0,0);entry.key=key;
 }
 return {canvas:entry.canvas,x:rect.x-pad*rect.w/iw,y:rect.y-pad*rect.h/ih,w:W*rect.w/iw,h:H*rect.h/ih};
}
function drawImageLayers(context,page,width,height){
 for(const layer of page.overlays||[]){
  if(!layer.opacity)continue;
  const image=picture(layer.src);if(!image)continue;
  const rect=imageLayerRect(layer,width,height);
  context.save();context.globalAlpha*=layer.opacity/100;
  if(layer.rotation){context.translate(rect.x+rect.w/2,rect.y+rect.h/2);context.rotate(layer.rotation*Math.PI/180);context.translate(-rect.x-rect.w/2,-rect.y-rect.h/2)}
  const stroke=layer.stroke;
  if(stroke?.enabled&&stroke.width>0&&stroke.opacity>0){
   const surface=overlayStrokeSurface(image,rect,stroke);
   context.save();context.globalAlpha*=stroke.opacity/100;
   context.drawImage(surface.canvas,surface.x,surface.y,surface.w,surface.h);context.restore();
  }
  context.drawImage(image,rect.x,rect.y,rect.w,rect.h);context.restore();
 }
}
