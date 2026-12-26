const MAX_COLLAGE_IMAGES=16;
const defaultCardTag='Noticias Overwatch';
const legacyCardTag='IDEAS QUE CONECTAN';
const $=id=>document.getElementById(id), fresh=()=>({tag:defaultCardTag,title:'Todo empieza\ncon una idea.',body:'Crea algo que merezca ser compartido.\nTu próxima historia empieza aquí.',brand:'@tumarca',bg:'#163f39',fg:'#f6f2df',accent:'#daf477',font:'sans',size:92,layout:'editorial',overlay:40,image:null,images:[],position:"auto",bodyBold:false,bodyItalic:false,collageStyle:"grid",gap:12,margin:0,crops:[]});
let state={project:'Mi tarjeta',mode:'single',format:'square',pages:[fresh()],current:0},imageCache=new Map(),timer;
const fields=['tag','title','body','brand','bg','fg','accent','imageFit','font','bodyFont','size','layout','overlay','position','collageStyle','gap','margin','grain','edgeFade','fadeEdges','sideBlur'];
var undoStack=[],redoStack=[],historyReady=false,lastHistory=null,historyGroup=null;
const historyAssets=new Map();let nextAsset=1;
const historyCardIds=new WeakMap();
let nextHistoryCardId=1;
function historyCardId(card){
  if(!historyCardIds.has(card))historyCardIds.set(card,nextHistoryCardId++);
  return historyCardIds.get(card);
}
function keepHistoryCardId(card,replacement){
  historyCardIds.set(replacement,historyCardId(card));
  return replacement;
}
function snapshot(){return JSON.stringify({...state,cardIds:state.pages.map(historyCardId)},(k,v)=>{if(typeof v==='string'&&v.startsWith('data:image/')){if(!historyAssets.has(v)){let id='asset:'+nextAsset++;historyAssets.set(v,id);historyAssets.set(id,v)}return historyAssets.get(v)}return v})}
function restoreSnapshot(value){
  const saved=JSON.parse(value,(key,item)=>typeof item==='string'&&item.startsWith('asset:')?historyAssets.get(item):item);
  const {cardIds,...project}=saved;
  project.pages.forEach((card,index)=>{if(cardIds?.[index])historyCardIds.set(card,cardIds[index])});
  return project;
}
function historyFields(before,after,ignored=[]){
  return [...new Set([...Object.keys(before),...Object.keys(after)])]
    .filter(key=>!ignored.includes(key)&&JSON.stringify(before[key])!==JSON.stringify(after[key]));
}
function describeHistory(before,after){
  const previous=new Map(before.cardIds.map((id,index)=>[id,before.pages[index]]));
  const next=new Map(after.cardIds.map((id,index)=>[id,after.pages[index]]));
  const fields=historyFields(before,after,['pages','current','cardIds']);
  const reordered=before.cardIds.join(',')!==after.cardIds.join(',');
  const cards=new Map();
  for(const id of new Set([...previous.keys(),...next.keys()])){
    const keys=historyFields(previous.get(id)||{},next.get(id)||{});
    if(keys.length)cards.set(id,keys);
  }
  return {fields,reordered,cards,cardId:!fields.length&&!reordered&&cards.size===1?cards.keys().next().value:null};
}
function historyIndex(back,projectOnly=false){
  const stack=back?undoStack:redoStack;
  const id=historyCardId(state.pages[state.current]);
  return stack.findLastIndex(entry=>entry.cardId===null||(!projectOnly&&entry.cardId===id));
}
function historyEntry(back,projectOnly=false){
  return (back?undoStack:redoStack)[historyIndex(back,projectOnly)];
}
function recordHistory(){
  if(!historyReady)return;
  const next=snapshot();
  if(next===lastHistory)return;
  const before=lastHistory, previous=JSON.parse(before), current=JSON.parse(next);
  const changes=describeHistory(previous,current);
  lastHistory=next;
  if(!changes.fields.length&&!changes.reordered&&!changes.cards.size){
    historyGroup=null;
    updateHistoryButtons();
    return;
  }
  const active=document.activeElement;
  const group=changes.cardId!==null?(window.owKeyboardHistoryGroup||(active&&['INPUT','TEXTAREA'].includes(active.tagName)?active:null)):null;
  const latest=undoStack.at(-1);
  if(group&&group===historyGroup&&latest?.cardId===changes.cardId){
    latest.after=next;
    const merged=describeHistory(JSON.parse(latest.before),current);
    latest.cards=merged.cards;
    if(!merged.cards.size)undoStack.pop();
  }else{
    undoStack.push({before,after:next,...changes});
    if(undoStack.length>80)undoStack.shift();
  }
  historyGroup=group;
  redoStack=changes.cardId===null?[]:redoStack.filter(entry=>entry.cardId!==changes.cardId&&
    (entry.cardId!==null||(!entry.reordered&&!entry.cards.has(changes.cardId))));
  updateHistoryButtons();
}
function updateHistoryButtons(){
  $('undo').disabled=!historyEntry(true);
  $('redo').disabled=!historyEntry(false);
}
function applyHistoryFields(target,source,fields){
  for(const key of fields){
    if(Object.hasOwn(source,key))target[key]=source[key];
    else delete target[key];
  }
}
function refreshChoices(){document.querySelectorAll('[data-select]').forEach(b=>setEditorAttribute(b,'aria-pressed',String($(b.dataset.select).value===b.dataset.value||
(b.dataset.select==='collageStyle'&&b.dataset.value==='grid'&&
 collageStyleUnavailable($('collageStyle').value,sources(state.pages[state.current]).length)))))}
function openCollageDesigns(page=state.pages[state.current]){
  if(page!==state.pages[state.current]||sources(page).length<2)return;
  activatePanel('photos');
  document.querySelector('[data-tool-section="collage"]')?.click();
}
function toast(s,action){$('toast').textContent=s;
if(action){
  const button=document.createElement('button');
  button.type='button';
  button.className='toast-action';
  button.textContent=action.label;
  button.onclick=()=>{$('toast').style.display='none';action.run()};
  $('toast').append(button);
}
$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',3500)}
const extraCollageLayouts={"centerStrip":[3,"Franja central"],"coverThree":[4,"Portada y tres"],"twoThree":[5,"Dos y tres"],"doubleHero":[6,"Doble protagonista"]};
Object.assign(extraCollageLayouts,{"grid24":[8,"2 col. × 4 filas",[2,2,2,2]],"grid42":[8,"4 col. × 2 filas",[4,4]],"grid33":[9,"3 × 3",[3,3,3]],"grid25":[10,"2 col. × 5 filas",[2,2,2,2,2]],"grid52":[10,"5 col. × 2 filas",[5,5]],"rows34":[7,"Tres y cuatro",[3,4]],"rows43":[7,"Cuatro y tres",[4,3]],"rows232":[7,"Dos · tres · dos",[2,3,2]],"rows323":[8,"Tres · dos · tres",[3,2,3]],"rows233":[8,"Dos · tres · tres",[2,3,3]],"rows234":[9,"Dos · tres · cuatro",[2,3,4]],"rows432":[9,"Cuatro · tres · dos",[4,3,2]],"rows343":[10,"Tres · cuatro · tres",[3,4,3]],"rows244":[10,"Dos · cuatro · cuatro",[2,4,4]],"rows442":[10,"Cuatro · cuatro · dos",[4,4,2]],"coverSeven":[7,"Portada y seis",[1,3,3],[0.5,0.25,0.25]],"coverTen":[10,"Portada y nueve",[1,3,3,3],[0.5,0.16666666666666666,0.16666666666666666,0.16666666666666666]]});
// Larger collages offer balanced rows, columns and a prominent cover.
const largeCollageRows={
  11:[[4,4,3],[3,4,4],[1,3,3,4]],
  12:[[4,4,4],[3,3,3,3],[1,3,4,4]],
  13:[[4,3,3,3],[3,3,3,4],[1,4,4,4]],
  14:[[4,4,3,3],[3,3,4,4],[1,4,4,5]],
  15:[[5,5,5],[4,4,4,3],[1,4,5,5]],
  16:[[4,4,4,4],[5,6,5],[1,5,5,5]]
};
const largeCollageKeys=[];
for(const [countString,[rows,alternate,cover]] of Object.entries(largeCollageRows)){
 const count=Number(countString),keys=['balanced'+count,'columns'+count,'coverLarge'+count];
 extraCollageLayouts[keys[0]]=[count,'Filas equilibradas · '+count,rows];
 extraCollageLayouts[keys[1]]=[count,'Columnas · '+count,alternate,undefined,true];
 const weights=[.42,...cover.slice(1).map(()=>.58/(cover.length-1))];
 extraCollageLayouts[keys[2]]=[count,'Portada y mosaico · '+count,cover,weights];
 largeCollageKeys.push(...keys);
}
function valid(s){return s&&(s.mode===undefined||['single','carousel'].includes(s.mode))&&typeof s.project==='string'&&['square','portrait','story','landscape'].includes(s.format)&&Array.isArray(s.pages)&&s.pages.length>0&&s.pages.length<=30&&s.pages.every(p=>p&&['tag','title','body','brand'].every(k=>typeof p[k]==='string'&&p[k].length<=1000)&&['bg','fg','accent'].every(k=>/^#[a-f\d]{6}$/i.test(p[k]))&&['sans','serif','montserrat','oswald','lora','mono','bebasneue','francoisone','kenyancoffee','heavitas','ddincondensedbold','roboto','anton','barlowcondensed','sairacondensed'].includes(p.font)&&(!p.bodyFont||['sans','serif','montserrat','oswald','lora','mono','bebasneue','francoisone','kenyancoffee','heavitas','ddincondensedbold','roboto','anton','barlowcondensed','sairacondensed'].includes(p.bodyFont))&&['editorial','center','photo','bottomCenter','collage','right','textLeft','textRight'].includes(p.layout)&&(!p.position||['auto','bottom'].includes(p.position))&&(!p.collageStyle||['grid','grid2x3','split','rows','hero','heroRight','heroTop','heroBottom','diagonal',...Object.keys(extraCollageLayouts)].includes(p.collageStyle))&&(!p.images||(Array.isArray(p.images)&&p.images.length<=MAX_COLLAGE_IMAGES&&p.images.every(src=>typeof src==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(src))))&&(p.gap===undefined||(Number.isFinite(p.gap)&&p.gap>=0&&p.gap<=48))&&(p.margin===undefined||(Number.isFinite(p.margin)&&p.margin>=0&&p.margin<=80))&&(!p.crops||(Array.isArray(p.crops)&&p.crops.length<=MAX_COLLAGE_IMAGES&&p.crops.every(c=>c&&['x','y','zoom'].every(k=>Number.isFinite(c[k]))&&c.x>=0&&c.x<=100&&c.y>=0&&c.y<=100&&c.zoom>=.25&&c.zoom<=3&&validCropRegion(c.region)&&validPhotoFilter(c.filter)&&(c.opacity===undefined||Number.isFinite(c.opacity)&&c.opacity>=0&&c.opacity<=100)&&(c.locked===undefined||typeof c.locked==='boolean'))))&&(p.grain===undefined||(Number.isFinite(p.grain)&&p.grain>=0&&p.grain<=100))&&(!p.textPositions||Object.entries(p.textPositions).every(([k,v])=>isTextKey(k)&&v&&['x','y','width'].every(a=>Number.isFinite(v[a]))&&v.x>=0&&v.x<=100&&v.y>=0&&v.y<=100&&v.width>=15&&v.width<=95))&&(p.fillMode===undefined||['auto','custom','card'].includes(p.fillMode))&&(p.fillColor===undefined||/^#[a-f\d]{6}$/i.test(p.fillColor))&&(!p.imageFit||['cover','contain'].includes(p.imageFit))&&(p.edgeFade===undefined||(Number.isFinite(p.edgeFade)&&p.edgeFade>=0&&p.edgeFade<=100))&&(!p.fadeEdges||['all','top','bottom','vertical','left','right','horizontal'].includes(p.fadeEdges))&&(p.sideBlur===undefined||(Number.isFinite(p.sideBlur)&&p.sideBlur>=0&&p.sideBlur<=40))&&(!p.textLocks||typeof p.textLocks==='object'&&!Array.isArray(p.textLocks)&&Object.entries(p.textLocks).every(([k,v])=>isTextKey(k)&&typeof v==='boolean'))&&(p.source===undefined||typeof p.source==='string'&&p.source.length<=1000)&&(p.seamBlend===undefined||Number.isFinite(p.seamBlend)&&p.seamBlend>=0&&p.seamBlend<=100)&&validCardFrame(p)&&validImageLayers(p)&&validFreeTexts(p)&&(typeof validFragmentColors!=='function'||validFragmentColors(p))&&validDeletedTexts(p)&&validTextStyles(p.textStyles)&&Number.isFinite(+p.size)&&+p.size>=44&&+p.size<=110&&Number.isFinite(+p.overlay)&&+p.overlay>=0&&+p.overlay<=85&&(!p.image||typeof p.image==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(p.image)))}
try{let saved=JSON.parse(localStorage.getItem('owcards-v1'));if(valid(saved))state=saved}catch{}state.current=Math.max(0,Math.min(state.pages.length-1,Number(state.current)||0));
function persist(){recordHistory();try{localStorage.setItem('owcards-v1',JSON.stringify(state));$('status').textContent='✓ Guardado en este navegador'}catch{$('status').textContent='Guarda una copia del diseño';toast('El almacenamiento está lleno. Usa Guardar diseño para conservar tus cambios.')}}
function picture(src){if(!src)return null;if(!imageCache.has(src)){let im=new Image();imageCache.set(src,im);im.onload=()=>{render(false);if(typeof schedulePhotoCacheTrim==='function')schedulePhotoCacheTrim()};im.onerror=()=>toast('No se pudo leer una imagen');im.src=src}let im=imageCache.get(src);imageCache.delete(src);imageCache.set(src,im);return im.complete&&im.naturalWidth?im:null}
function wrap(ctx,text,max){let result=[];for(let para of text.split('\n')){let line='';for(let word of para.split(' ')){if(ctx.measureText(line+word).width>max&&line){result.push(line.trim());line=''}if(ctx.measureText(word).width>max){for(let ch of word){if(ctx.measureText(line+ch).width>max){result.push(line);line=''}line+=ch}line+=' '}else line+=word+' '}result.push(line.trim())}return result}

function sources(p){return p.images?.length?p.images:p.image?[p.image]:[]}
function normalize(p){p.overlays??=[];p.source??='';p.fillMode??='auto';p.fillColor??=p.bg||'#25382f';p.freeTextKeys??=[];p.textLocks??={};p.sideBlur??=18;p.textStyles??={};p.fadeEdges??="all";p.edgeFade??=0;p.imageFit??="cover";p.bodyFont??="sans";p.bodyUpper??=false;if(p.layout==='right')p.layout=sources(p).length>1?'collage':'photo';p.textPositions??={};p.grain??=0;p.position??='auto';p.bodyBold??=false;p.bodyItalic??=false;p.collageStyle??='grid';p.images??=p.image?[p.image]:[];p.gap??=12;p.margin??=0;p.crops??=[];p.images.forEach((_,i)=>p.crops[i]??={x:50,y:50,zoom:1});if(p.images.length>1&&collageStyleUnavailable(p.collageStyle,p.images.length))p.collageStyle='grid'}


const edgeColorCache=new WeakMap();
function edgeColors(im){if(edgeColorCache.has(im))return edgeColorCache.get(im);let cv=document.createElement('canvas');cv.width=cv.height=32;let ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,32,32);let pixels=ctx.getImageData(0,0,32,32).data;function average(side){let sums=[0,0,0],total=0;for(let i=0;i<32;i++)for(let j=0;j<3;j++){let x=side==='left'?j:side==='right'?31-j:i,y=side==='top'?j:side==='bottom'?31-j:i,k=(y*32+x)*4,alpha=pixels[k+3]/255;total+=alpha;for(let c=0;c<3;c++)sums[c]+=pixels[k+c]*alpha}return total?'rgb('+sums.map(v=>Math.round(v/total)).join(',')+')':'#25382f'}let result={top:average('top'),bottom:average('bottom'),left:average('left'),right:average('right')};edgeColorCache.set(im,result);return result}

let featherCanvas;
function featherMasks(ix,iy,dw,dh,f,edges){let masks=[];if(['all','left','horizontal'].includes(edges))masks.push([ix,0,ix+f,0,0,1]);if(['all','right','horizontal'].includes(edges))masks.push([ix+dw-f,0,ix+dw,0,1,0]);if(['all','top','vertical'].includes(edges))masks.push([0,iy,0,iy+f,0,1]);if(['all','bottom','vertical'].includes(edges))masks.push([0,iy+dh-f,0,iy+dh,1,0]);return masks}
function drawFeathered(c,im,x,y,w,h,ix,iy,dw,dh,fade,edges='all'){featherCanvas??=document.createElement('canvas');let layer=featherCanvas;layer.width=Math.ceil(w);layer.height=Math.ceil(h);let ctx=layer.getContext('2d');ctx.drawImage(im,ix,iy,dw,dh);ctx.globalCompositeOperation='destination-in';let f=Math.min(dw,dh)*.25*fade/100;for(let [x0,y0,x1,y1,a,b] of featherMasks(ix,iy,dw,dh,f,edges)){let g=ctx.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(1,'rgba(0,0,0,'+b+')');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}ctx.globalCompositeOperation='source-over';c.drawImage(layer,x,y,w,h)}
function cover(c,im,x,y,w,h,crop={x:50,y:50,zoom:1},fit='cover',fade=0,edges='all',fill=null){im=window.owErasePhoto?.(im,crop.eraser,cardPreviewRendering?Math.min(2048,Math.max(960,Math.ceil(240/Math.min(crop.region?.width||1,crop.region?.height||1)))):0)||im;im=croppedPhoto(im,crop.region);const transparent=photoHasTransparency(im);im=filteredPhoto(im,crop.filter,typeof photoFilterPreviewActive!=='undefined'&&photoFilterPreviewActive&&c.canvas===$('canvas')); let whole=fit==='contain',scale=(whole?Math.min(w/im.width,h/im.height)*crop.zoom:Math.max(w/im.width,h/im.height)*crop.zoom),dw=im.width*scale,dh=im.height*scale;c.save();c.globalAlpha*=(crop.opacity??100)/100;c.beginPath();c.rect(x,y,w,h);c.clip();const uncovered=dw<w-.01||dh<h-.01;if(fill||!transparent&&(whole||fade>0||uncovered)){if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}else{let colors=edgeColors(im),vertical=h-dh>w-dw,gradient=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);gradient.addColorStop(0,colors[vertical?'top':'left']);gradient.addColorStop(1,colors[vertical?'bottom':'right']);c.fillStyle=gradient;c.fillRect(x,y,w,h)}}let ix=(w-dw)*crop.x/100,iy=(h-dh)*crop.y/100;if(fade>0){drawFeathered(c,im,x,y,w,h,ix,iy,dw,dh,fade,edges)}else c.drawImage(im,x+ix,y+iy,dw,dh);c.restore()}
function splitCollageRows(w,h,gap,topCount,bottomCount,topShare){
  const topHeight=(h-gap)*topShare;
  const bottomHeight=h-gap-topHeight;
  return [
    ...cells(topCount,w,topHeight,'split',gap),
    ...cells(bottomCount,w,bottomHeight,'split',gap)
      .map(([x,y,width,height])=>[x,y+topHeight+gap,width,height])
  ];
}
function layoutRows(rows,weights,w,h,gap){
 let y=0;return rows.flatMap((cols,row)=>{
  const rh=(h-gap*(rows.length-1))*(weights?.[row]??1/rows.length),cw=(w-gap*(cols-1))/cols;
  const result=Array.from({length:cols},(_,i)=>[i*(cw+gap),y,cw,rh]);y+=rh+gap;return result;
 });
}
function cells(n,w,h,style,gap=12){const custom=extraCollageLayouts[style];if(custom&&custom[0]!==n)style='grid';if(custom?.[2]&&custom[0]===n){if(custom[4])return layoutRows(custom[2],custom[3],h,w,gap).map(([x,y,cw,ch])=>[y,x,ch,cw]);const rows=custom[2],weights=custom[3]||rows.map(()=>1/rows.length);let y=0;return rows.flatMap((cols,row)=>{const rh=(h-gap*(rows.length-1))*weights[row],cw=(w-gap*(cols-1))/cols;const result=Array.from({length:cols},(_,i)=>[i*(cw+gap),y,cw,rh]);y+=rh+gap;return result})}if(style==='diagonal')return diagonalRegions(n,w,h,gap).map(r=>r.box);if(n===1)return [[0,0,w,h]];
if(style==='grid2x3'&&n===6){
  const width=(w-gap)/2, height=(h-2*gap)/3;
  return Array.from({length:6},(_,index)=>[
    (index%2)*(width+gap), Math.floor(index/2)*(height+gap), width, height
  ]);
}
if(style==='centerStrip'&&n===3){
  const outerWidth=(w-2*gap)*.25;
  const centerWidth=(w-2*gap)*.5;
  return [[0,0,outerWidth,h],[outerWidth+gap,0,centerWidth,h],[outerWidth+centerWidth+2*gap,0,outerWidth,h]];
}
if(style==='coverThree'&&n===4)return splitCollageRows(w,h,gap,1,3,.62);
if(style==='twoThree'&&n===5)return splitCollageRows(w,h,gap,2,3,.5);
if(style==='doubleHero'&&n===6)return splitCollageRows(w,h,gap,2,4,.62);
if(style==='rows')return Array.from({length:n},(_,i)=>[0,i*(h+gap)/n,w,(h-gap*(n-1))/n]);if(style==='split')return Array.from({length:n},(_,i)=>[i*(w+gap)/n,0,(w-gap*(n-1))/n,h]);if(['hero','heroRight','heroTop','heroBottom'].includes(style)){let horizontal=['heroTop','heroBottom'].includes(style),W=horizontal?h:w,H=horizontal?w:h,ratio=n===2?.65:.6;let r=[[0,0,W*ratio-gap/2,H],...Array.from({length:n-1},(_,i)=>[W*ratio+gap/2,i*(H+gap)/(n-1),W*(1-ratio)-gap/2,(H-gap*(n-2))/(n-1)])];if(['heroRight','heroBottom'].includes(style))r=r.map(([x,y,cw,ch])=>[W-x-cw,y,cw,ch]);return horizontal?r.map(([x,y,cw,ch])=>[y,x,ch,cw]):r}if(n===2)return cells(n,w,h,'split',gap);if(n===3)return [[0,0,(w-gap)/2,h],[(w+gap)/2,0,(w-gap)/2,(h-gap)/2],[(w+gap)/2,(h+gap)/2,(w-gap)/2,(h-gap)/2]];if(n>=11&&style==='grid'){const cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols),base=Math.floor(n/rows),remainder=n%rows;return layoutRows(Array.from({length:rows},(_,i)=>base+(i<remainder?1:0)),null,w,h,gap)}if(n>=5)return [3,n-3].flatMap((cols,row)=>Array.from({length:cols},(_,i)=>[i*(w+gap)/cols,row*(h+gap)/2,(w-gap*(cols-1))/cols,(h-gap)/2]));return [[0,0,(w-gap)/2,(h-gap)/2],[(w+gap)/2,0,(w-gap)/2,(h-gap)/2],[0,(h+gap)/2,(w-gap)/2,(h-gap)/2],[(w+gap)/2,(h+gap)/2,(w-gap)/2,(h-gap)/2]]}
let textBounds={},grainTile;
function applyGrain(c,rects,amount){if(!amount)return;if(!grainTile){grainTile=document.createElement('canvas');grainTile.width=256;grainTile.height=256;let tc=grainTile.getContext('2d'),data=tc.createImageData(256,256),seed=47291;for(let i=0;i<data.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let v=seed>>>24;data.data[i]=data.data[i+1]=data.data[i+2]=v;data.data[i+3]=255}tc.putImageData(data,0,0)}c.save();c.globalAlpha=amount/100*.48;c.globalCompositeOperation='soft-light';c.fillStyle=c.createPattern(grainTile,'repeat');for(let r of rects)c.fillRect(...r);c.restore()}
function fontFamily(key){return {sans:'Arial',serif:'Georgia',montserrat:'OWMontserrat',oswald:'OWOswald',lora:'OWLora',bebasneue:'OWBebasNeue',francoisone:'OWFrancoisOne',kenyancoffee:'OWKenyanCoffee',heavitas:'OWHeavitas',ddincondensedbold:'OWDDINCondensedBold',roboto:'OWRoboto',anton:'OWAnton',barlowcondensed:'OWBarlowCondensed',sairacondensed:'OWSairaCondensed',mono:'"Courier New"'}[key]||'Arial'}
function draw(canvas,p,index,format=state.format,maxEdge=0){normalize(p);let w=format==='landscape'?1920:1080,h={square:1080,portrait:1350,story:1920,landscape:1080}[format];let ratio=maxEdge?Math.min(1,maxEdge/Math.max(w,h)):1;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);let c=canvas.getContext('2d');if(ratio!==1)c.scale(ratio,ratio);c.fillStyle=p.bg;c.fillRect(0,0,w,h);let src=sources(p),hasImages=src.length>0,side=['textLeft','textRight'].includes(p.layout),right=p.layout==='right',panel=right?w*.48:0,pad=right?48:88,photoWidth=right?panel:w,collage=usesCollage(p),center=p.layout==='center',bottom=p.layout==='bottomCenter'||p.position==='bottom',x=side?(p.layout==='textLeft'?w*.055:w*.545):right?panel+pad:center?w/2:88,max=side?w*.40:right?w-panel-2*pad:w-176;let titleMetrics=richMetrics(c,p,'title',w,h,max),bodyMetrics=richMetrics(c,p,'body',w,h,max),size=+p.size;while(!p.textStyles.title?.size&&titleMetrics.height+bodyMetrics.height>h-390&&size>28){size-=2;titleMetrics=richMetrics(c,p,'title',w,h,max,{size})}let textHeight=titleMetrics.height+(p.body?36+bodyMetrics.height:0),y=side?h*.23:bottom?Math.max(190,h-180-textHeight):center?Math.max(200,(h-textHeight)/2):h*.31;
if(hasImages){let rects=collage?cells(src.length,photoWidth-2*p.margin,h-2*p.margin,p.collageStyle,p.gap).map(([x,y,cw,ch])=>[x+p.margin,y+p.margin,cw,ch]):[[0,0,photoWidth,h]];if(collage&&p.collageStyle==='diagonal')drawDiagonalCollage(c,src,p,photoWidth,h);else{rects.forEach((r,i)=>{let im=picture(src[i]);if(im)cover(c,im,...r,p.crops[i],p.imageFit,p.edgeFade,p.fadeEdges,p.fillMode==='card'?p.bg:p.fillMode==='custom'?p.fillColor:null)});rects.forEach((r,i)=>applyGrain(c,[r],p.grain*(p.crops[i]?.opacity??100)/100))}drawCollageSeams(c,p,photoWidth,h);if(side)drawLateralBackdrop(c,p,w,h);else if(!right&&bottom){let g=c.createLinearGradient(0,Math.max(0,y-100),0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.6,'rgba(0,0,0,'+(p.overlay/100)+')');g.addColorStop(1,'rgba(0,0,0,'+(p.overlay/100)+')');c.fillStyle=g;c.fillRect(0,0,w,h)}else if(!right){c.fillStyle='rgba(0,0,0,'+(+p.overlay/100)+')';c.fillRect(0,0,w,h)}}else{c.globalAlpha=.08;c.strokeStyle=p.accent;c.lineWidth=2;for(let r=210;r<650;r+=48){c.beginPath();c.arc(w-70,h*.45,r,0,Math.PI*2);c.stroke()}c.globalAlpha=1}
drawCardFrame(c,p,w,h);drawImageLayers(c,p,w,h);const headlineX=p.layout==='bottomCenter'?w/2:x;let bounds={};bounds.tag=richDraw(c,p,'tag',w,h,x,88,max);bounds.title=richDraw(c,p,'title',w,h,headlineX,y,max,{size});bounds.body=richDraw(c,p,'body',w,h,headlineX,bounds.title.y+bounds.title.h+36,max);bounds.brand=richDraw(c,p,'brand',w,h,side?x:center?w/2:88,h-83,side?max:p.collageStyle==='diagonal'?w-176:w-300);bounds.source=richDraw(c,p,'source',w,h,88,h-130,w-176);for(let key of p.freeTextKeys)bounds[key]=richDraw(c,p,key,w,h,center?w/2:w*.2,h*.5,w*.6);if(canvas===$('canvas'))textBounds=bounds;}
function imageList(){let p=state.pages[state.current];normalize(p);$('imageList').replaceChildren();sources(p).forEach((src,i)=>{let row=document.createElement('div');row.className='image-item';let im=document.createElement('img');im.src=src;im.alt='Imagen '+(i+1);let label=document.createElement('span');label.textContent='Imagen '+(i+1)+(p.crops[i].region?' · recortada':'');let up=document.createElement('button');up.textContent='←';up.disabled=i===0;up.setAttribute('aria-label','Mover imagen '+(i+1)+' antes');up.onclick=()=>{[p.images[i-1],p.images[i]]=[p.images[i],p.images[i-1]];[p.crops[i-1],p.crops[i]]=[p.crops[i],p.crops[i-1]];p.image=p.images[0]||null;render();persist()};let remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Quitar imagen '+(i+1));remove.onclick=()=>{p.images.splice(i,1);p.crops.splice(i,1);p.image=p.images[0]||null;render();persist()};let trim=document.createElement('button');trim.type='button';trim.textContent='Recortar';trim.title='Elegir qué parte de esta imagen conservar';trim.setAttribute('aria-label','Recortar imagen '+(i+1));trim.onclick=()=>openCropTool(p,i);row.append(im,label,trim,up,remove);let card=document.createElement('details');card.className='image-card';let summary=document.createElement('summary');summary.textContent='Ajustar encuadre · imagen '+(i+1);card.append(summary,row);for(let [key,name,min,max,step] of [['x','Encuadre horizontal',0,100,1],['y','Encuadre vertical',0,100,1],['zoom','Acercamiento',.25,3,.05]]){let l=document.createElement('label'),r=document.createElement('input');l.textContent=name;r.type='range';r.min=min;r.max=max;r.step=step;r.value=p.crops[i][key];r.setAttribute('aria-label',name+' de imagen '+(i+1));r.oninput=()=>{p.crops[i][key]=+r.value;requestEditorPreview();persist()};l.append(r);card.append(l)}let reset=document.createElement('button');reset.textContent='Centrar y restablecer';reset.onclick=()=>{p.crops[i]={...p.crops[i],x:50,y:50,zoom:1};render();persist()};card.append(reset);$('imageList').append(card)})}
function render(refreshImages=true){cancelEditorPreview();if(refreshImages)imageList();draw($('canvas'),state.pages[state.current],state.current);renderCardPreviews();$('count').textContent=state.pages.length;if($('pageLabel').textContent!==(state.current+1)+'/'+state.pages.length)$('pageLabel').textContent=(state.current+1)+'/'+state.pages.length;$('projectLabel').textContent=state.project;$('dimensions').textContent=$('canvas').width+' × '+$('canvas').height+' px';$('grainValue').textContent=state.pages[state.current].grain+'%';$('sizeValue').textContent=state.pages[state.current].size;refreshChoices();$('delete').disabled=state.pages.length===1;$('left').disabled=state.current===0;$('right').disabled=state.current===state.pages.length-1}
function sync(){let p=state.pages[state.current];normalize(p);['bodyBold','bodyItalic','bodyUpper'].forEach(k=>$(k).setAttribute('aria-pressed',String(p[k])));fields.forEach(k=>$(k).value=p[k]);$('project').value=state.project;$('format').value=state.format;render();syncTextControls()}
fields.forEach(k=>$(k).addEventListener('input',()=>{if(k==='layout'||k==='position'){let p=state.pages[state.current];const bottomCenter=k==='layout'&&$(k).value==='bottomCenter';
const keepPosition=key=>p.textLocks?.[key]||(bottomCenter&&key!=='title'&&key!=='body');
if(bottomCenter){
  for(const key of cardTextKeys(p)){
    if(!keepPosition(key))continue;
    if(textBounds[key]&&!p.textPositions[key])p.textPositions[key]=currentTextPosition(key);
    p.textStyles[key]??={};
    p.textStyles[key].align=richStyle(p,key).align;
  }
}
p.textPositions=Object.fromEntries(Object.entries(p.textPositions||{}).filter(([key])=>keepPosition(key)));
for(const [key,style] of Object.entries(p.textStyles||{}))if(!keepPosition(key))delete style.align;
if(k==='layout'){
  p.position=['photo','bottomCenter'].includes($(k).value)?'bottom':'auto';
  $('position').value=p.position;
}historyGroup=null;}state.pages[state.current][k]=['size','overlay','gap','margin','grain','edgeFade','sideBlur'].includes(k)?+$(k).value:$(k).value;if($(k).type==='range')requestEditorPreview();else render();persist()}));$('project').oninput=()=>{state.project=$('project').value;render();persist()};$('format').onchange=()=>{state.format=$('format').value;render();persist()};document.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{Object.assign(state.pages[state.current],{bg:b.dataset.bg,fg:b.dataset.fg,accent:b.dataset.ac});sync();persist()});
function add(copy){if(state.pages.length>=30)return toast('Puedes crear hasta 30 páginas por diseño.');state.mode='carousel';state.pages.splice(state.current+1,0,copy?structuredClone(state.pages[state.current]):{...structuredClone(state.pages[state.current]),tag:defaultCardTag,title:'Una nueva\nperspectiva.',body:'Continúa tu historia aquí.',image:null,images:[],crops:[]});state.current++;sync();persist()}
$('add').onclick=()=>add(false);$('duplicate').onclick=()=>add(true);$('delete').onclick=()=>{if(state.pages.length<=1)return;state.pages.splice(state.current,1);state.current=Math.min(state.current,state.pages.length-1);sync();persist()};function move(d){let a=state.current,b=a+d;if(b<0||b>=state.pages.length)return;[state.pages[a],state.pages[b]]=[state.pages[b],state.pages[a]];state.current=b;sync();persist()}$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);$('pagesTab').onclick=()=>$('pages').scrollIntoView({behavior:'smooth',block:'center'});$('editTab').onclick=()=>$('title').focus();

for(let k of ['bodyBold','bodyItalic','bodyUpper'])$(k).onclick=()=>{let p=state.pages[state.current];p[k]=!p[k];sync();persist()};
async function preparePhoto(file,onDimensions){
  const bitmap=await createImageBitmap(file);
  try{
    onDimensions?.(bitmap.width,bitmap.height);
    const longestSide=Math.max(bitmap.width,bitmap.height);
    if(longestSide<=1920){
      return await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    const scale=1920/longestSide, canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    context.imageSmoothingQuality='high';
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL(file.type,.94);
  }finally{bitmap.close()}
}
$('image').onchange=async e=>{let files=Array.from(e.target.files),target=state.pages[state.current];normalize(target);const previousCount=target.images.length;let room=MAX_COLLAGE_IMAGES-previousCount;if(!room){e.target.value='';return toast('Máximo 16 imágenes. Quita una para añadir otra.')}if(files.length>room)toast('Se añadirán las primeras '+room+' imágenes.');for(let file of files.slice(0,room)){if(target.images.length>=MAX_COLLAGE_IMAGES)break;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){toast('Usa PNG, JPG o WebP de menos de 20 MB.');continue}try{const src=await preparePhoto(file);if(state.pages.includes(target)&&target.images.length<MAX_COLLAGE_IMAGES)target.images.push(src)}catch{toast('No se pudo abrir una imagen.')}}target.image=target.images[0]||null;sync();persist();e.target.value='';
if(previousCount<2&&target.images.length>=2&&target===state.pages[state.current]){
  toast('Ya puedes crear un collage.',{label:'Ver diseños',run:()=>openCollageDesigns(target)});
}
};
$('removeImage').onclick=()=>{let p=state.pages[state.current];p.image=null;p.images=[];p.crops=[];render();persist()};
function download(blob,name){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}function filename(){return state.project.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60)||'OWCards'}
$('save').onclick=()=>{download(new Blob([JSON.stringify(state)],{type:'application/json'}),filename()+'.owcards');toast('Diseño guardado. Puedes volver a abrirlo en OWCards.')};$('open').onclick=()=>$('openFile').click();$('openFile').onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>200*1024*1024)throw Error();let s=JSON.parse(await f.text());if(!valid(s))throw Error();state=s;state.current=0;imageCache.clear();sync();persist();toast('Diseño abierto')}catch{toast('El archivo no es un diseño válido de OWCards.')}e.target.value=''};
$('export').onclick=async()=>{if(document.fonts)await document.fonts.ready;let p=state.pages[state.current];if(sources(p).length){let ready=sources(p).map(src=>picture(src)).every(Boolean);if(!ready){toast('Espera a que termine de cargar la imagen.');return}}draw($('canvas'),p,state.current);$('canvas').toBlob(blob=>{if(blob){download(blob,filename()+'-'+String(state.current+1).padStart(2,'0')+'.png');toast('Página exportada en PNG. Selecciona otra para descargarla.')}else toast('No se pudo exportar la página.')},'image/png')};sync();

function currentTextPosition(key){let p=state.pages[state.current],b=textBounds[key],cv=$('canvas');return p.textPositions[key]||{x:Math.max(0,Math.min(100,b.x/Math.max(1,cv.width-b.w)*100)),y:Math.max(0,Math.min(100,b.y/Math.max(1,cv.height-b.h)*100)),width:Math.max(15,Math.min(95,b.w/cv.width*100))}}
function syncTextControls(){syncTextTargets();refreshChoices();let v=currentTextPosition($('textTarget').value||'title');$('textX').value=v.x;$('textY').value=v.y;$('textWidth').value=v.width}
$('textTarget').onchange=syncTextControls;for(let [id,key] of [['textX','x'],['textY','y'],['textWidth','width']])$(id).oninput=()=>{let k=$('textTarget').value||'title',p=state.pages[state.current];p.textPositions[k]={...currentTextPosition(k),[key]:+$(id).value};requestEditorPreview();persist()};$('resetText').onclick=()=>{delete state.pages[state.current].textPositions[$('textTarget').value||'title'];render(false);syncTextControls();persist()};
let drag=null,cv=$('canvas');function point(e){let r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}}
cv.onpointerdown=e=>{let pt=point(e),key=textHitKeys(state.pages[state.current]).find(k=>{let b=textBounds[k];return state.pages[state.current][k]&&pt.x>=b.x&&pt.x<=b.x+b.w&&pt.y>=b.y&&pt.y<=b.y+b.h});if(!key)return;let b=textBounds[key];drag={key,dx:pt.x-b.x,dy:pt.y-b.y};$('textTarget').value=key;state.pages[state.current].textPositions[key]={...currentTextPosition(key)};cv.setPointerCapture(e.pointerId);e.preventDefault();syncTextControls()};cv.onpointermove=e=>{if(!drag)return;let pt=point(e),b=textBounds[drag.key],p=state.pages[state.current];p.textPositions[drag.key].x=Math.max(0,Math.min(100,(pt.x-drag.dx)/Math.max(1,cv.width-b.w)*100));p.textPositions[drag.key].y=Math.max(0,Math.min(100,(pt.y-drag.dy)/Math.max(1,cv.height-b.h)*100));if(typeof applyTextSnap==='function')applyTextSnap(drag.key,!!e.altKey);requestEditorPreview();syncTextControls()};cv.onpointerup=cv.onpointercancel=()=>{if(drag){drag=null;persist()}};syncTextControls();

function travelHistory(back,projectOnly=false){
  const from=back?undoStack:redoStack,to=back?redoStack:undoStack;
  const index=historyIndex(back,projectOnly);
  if(index<0)return;
  const entry=from.splice(index,1)[0];
  const target=restoreSnapshot(back?entry.before:entry.after);
  const selectedId=historyCardId(state.pages[state.current]);
  const live=new Map(state.pages.map(card=>[historyCardId(card),card]));
  const saved=new Map(target.pages.map(card=>[historyCardId(card),card]));
  for(const [id,fields] of entry.cards){
    if(live.has(id)&&saved.has(id))applyHistoryFields(live.get(id),saved.get(id),fields);
  }
  applyHistoryFields(state,target,entry.fields);
  if(entry.reordered)state.pages=target.pages.map(card=>live.get(historyCardId(card))||card);
  const selected=state.pages.findIndex(card=>historyCardId(card)===selectedId);
  state.current=selected>=0?selected:Math.min(target.current,state.pages.length-1);
  to.push(entry);
  historyReady=false;
  try{
    sync();
    persist();
    lastHistory=snapshot();
  }finally{
    historyReady=true;
    historyGroup=null;
    updateHistoryButtons();
  }
}
$('undo').onclick=()=>travelHistory(true);$('redo').onclick=()=>travelHistory(false);$('resetAll').onclick=()=>{if(!confirm('¿Empezar un diseño desde cero? Puedes recuperarlo con Deshacer.'))return;let p=fresh();p.tag='';p.title='';p.body='';p.brand='';state={project:'Nuevo diseño',format:'square',pages:[p],current:0};historyGroup=null;sync();persist();toast('Diseño nuevo. Puedes recuperar el anterior con Deshacer.')};
document.addEventListener?.('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;let k=e.key.toLowerCase();if(k==='z'||k==='y'){e.preventDefault();travelHistory(!(k==='y'||e.shiftKey))}});document.addEventListener?.('focusout',()=>historyGroup=null);document.addEventListener?.('change',()=>historyGroup=null);

function activatePanel(name){let ids={text:'editTab',images:'imagesTab',design:'designTab'};for(let key of Object.keys(ids)){let active=key===name;$(key+'Panel').hidden=!active;$(ids[key]).setAttribute('aria-selected',String(active));$(ids[key]).tabIndex=active?0:-1}}
$('editTab').onclick=()=>activatePanel('text');$('imagesTab').onclick=()=>activatePanel('images');$('designTab').onclick=()=>activatePanel('design');
for(let [id,name] of [['editTab','text'],['imagesTab','images'],['designTab','design']])$(id).onkeydown=e=>{let names=['text','images','design'],i=names.indexOf(name);if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();let next=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;activatePanel(names[next]);$(['editTab','imagesTab','designTab'][next]).focus()}};
const pointerSelect=cv.onpointerdown;cv.onpointerdown=e=>{pointerSelect(e);if(drag){selectedText=$('textTarget').value;activatePanel('text');refreshSelection()}};
// The accessible Project button is managed by header-actions.js.
function collageStyleUnavailable(style,count){
  const required=style==='grid2x3'?6:extraCollageLayouts[style]?.[0];
  return !!required&&required!==count;
}
for(const [key,item]of Object.entries(extraCollageLayouts)){if(![...$('collageStyle').options].some(o=>o.value===key))$('collageStyle').add(new Option(item[1],key));}
let collageChoicesPage=null,collageChoicesKey=null;
function rebuildCollageChoices(){
  if(!document.querySelector)return;
  const page=state.pages[state.current], count=Math.max(2,sources(page).length);
  const host=$('collageChoices');
  const format=state.format;
  const choicesKey=count+":"+format+":"+page.collageStyle;
  if(collageChoicesPage===page&&collageChoicesKey===choicesKey&&host.firstChild){refreshChoices();return}
  collageChoicesPage=page;collageChoicesKey=choicesKey;
  const width=format==='landscape'?80:format==='story'?45:format==='portrait'?64:80;
  const height=format==='landscape'?45:80;
  const groups=[
    ['Simétricas',['grid','grid2x3','split','rows','twoThree']],
    ['Foto protagonista',['centerStrip','coverThree','doubleHero','hero','heroRight','heroTop','heroBottom']],
    ['Mosaicos y cuadrículas',["grid24","grid42","grid33","grid25","grid52","rows34","rows43","rows232","rows323","rows233","rows234","rows432","rows343","rows244","rows442","coverSeven","coverTen",...largeCollageKeys]],
    ['Diagonales',['diagonal']]
  ];
  host.replaceChildren();
  for(const [heading,styles] of groups){
    const section=document.createElement('section'), title=document.createElement('h4'), grid=document.createElement('div');
    section.className='collage-choice-group';
    title.textContent=heading;
    grid.className='collage-choice-grid';
    section.append(title,grid);
    for(const style of styles){
      if(collageStyleUnavailable(style,count)||(style==='split'&&count===2&&page.collageStyle!=='split'))continue;
      const option=Array.from($('collageStyle').options).find(o=>o.value===style);
      const name=style==='grid'?(count===6?'3 col. × 2 filas':count===5?'Tres y dos':count===2?'Dos columnas':option.textContent):option.textContent;
      const button=document.createElement('button'), icon=document.createElement('span'), label=document.createElement('small');
      button.type='button';
      button.title=name;
      button.setAttribute('aria-label',name);
      button.dataset.select='collageStyle';
      button.dataset.value=style;
      icon.className='collage-icon';
      icon.style.width=width*.7+'px';
      icon.style.height=height*.7+'px';
      icon.setAttribute('aria-hidden','true');
      const diagonals=style==='diagonal'?diagonalRegions(count,width,height,3):null;
      for(const [index,[x,y,w,h]] of cells(count,width,height,style,3).entries()){
        const tile=document.createElement('i');
        Object.assign(tile.style,{left:x/width*100+'%',top:y/height*100+'%',width:w/width*100+'%',height:h/height*100+'%'});
        if(diagonals){
          const points=diagonals[index].polygon.map(([a,b])=>a/width*100+'% '+b/height*100+'%');
          Object.assign(tile.style,{left:0,top:0,width:'100%',height:'100%',clipPath:'polygon('+points.join(',')+')'});
        }
        icon.append(tile);
      }
      label.className='collage-grid-label';
      label.textContent=name;
      button.append(icon,label);
      button.onclick=()=>{
        historyGroup=null;
        page.collageStyle=style;
        sync();
        persist();
        host.querySelector('[data-value="'+style+'"]')?.focus({preventScroll:true});
      };
      grid.append(button);
    }
    if(grid.children.length)host.append(section);
  }
  refreshChoices();
}
const previousRender=render;render=function(refresh=true){previousRender(refresh);rebuildCollageChoices()};
$('collageStyle').hidden=true;activatePanel('text');historyReady=true;lastHistory=snapshot();updateHistoryButtons();render();if(document.fonts)document.fonts.ready.then(()=>render(false));
if(document.fonts)document.fonts.addEventListener('loadingdone',()=>render(false));

var selectedText=null;
function isMobileEditor(){return typeof matchMedia==='function'&&matchMedia('(max-width:850px)').matches}
function updateSheetSize(){if(!isMobileEditor()||$('mobileSheet').hidden)return;let keyboard=typeof window!=='undefined'&&window.visualViewport?Math.max(0,window.innerHeight-window.visualViewport.height-window.visualViewport.offsetTop):0;document.documentElement?.style.setProperty('--keyboard',keyboard+'px');document.documentElement?.style.setProperty('--sheet-height',$('mobileSheet').getBoundingClientRect().height+'px');refreshSelection()}
function refreshSelection(){let outline=$('selectionOutline');if(!selectedText||!document.querySelector){outline.hidden=true;return}let b=textBounds[selectedText],r=cv.getBoundingClientRect();if(!b||!state.pages[state.current][selectedText]){outline.hidden=true;return}outline.hidden=false;Object.assign(outline.style,{left:(r.left+b.x*r.width/cv.width)+'px',top:(r.top+b.y*r.height/cv.height)+'px',width:b.w*r.width/cv.width+'px',height:b.h*r.height/cv.height+'px'});if(!$('mobileSheet').hidden){let pos=currentTextPosition(selectedText);$('mobileX').value=pos.x;$('mobileY').value=pos.y;$('mobileWidth').value=pos.width}}
function openMobileSheet(){if(!isMobileEditor()||!selectedText)return;document.activeElement?.blur?.();$('mobileSheet').hidden=false;document.body.classList.add('mobile-adjust');$('mobileTextName').textContent={title:'Titular',body:'Texto de apoyo',tag:'Etiqueta',brand:'Marca / usuario'}[selectedText];$('mobileWriting').hidden=true;$('mobileSliders').hidden=false;if(typeof requestAnimationFrame==='function')requestAnimationFrame(updateSheetSize)}
function closeMobileSheet(){document.activeElement?.blur?.();$('mobileSheet').hidden=true;document.body.classList.remove('mobile-adjust');selectedText=null;$('selectionOutline').hidden=true;document.documentElement?.style.setProperty('--keyboard','0px')}
const endDrag=cv.onpointerup;cv.onpointerup=e=>{let wasDragging=!!drag;endDrag(e);if(wasDragging)openMobileSheet()};cv.onpointercancel=e=>{endDrag(e);refreshSelection()};
const beforeSelectionRender=render;render=function(refresh=true){beforeSelectionRender(refresh);refreshSelection()};
$('mobileDone').onclick=closeMobileSheet;$('mobileEdit').onclick=()=>{if(!selectedText)return;$('mobileWriting').hidden=false;$('mobileSliders').hidden=true;$('mobileTextInput').value=state.pages[state.current][selectedText];$('mobileTextInput').maxLength=textMaxLength(selectedText);$('mobileTextInput').focus({preventScroll:true});updateSheetSize()};$('mobileTextInput').oninput=()=>{if(!selectedText)return;state.pages[state.current][selectedText]=$('mobileTextInput').value;if($(selectedText))$(selectedText).value=$('mobileTextInput').value;render(false);persist()};$('mobileEndEdit').onclick=()=>{document.activeElement?.blur?.();$('mobileWriting').hidden=true;$('mobileSliders').hidden=false;updateSheetSize()};
for(let [id,key] of [['mobileX','x'],['mobileY','y'],['mobileWidth','width']])$(id).oninput=()=>{if(!selectedText)return;let p=state.pages[state.current];p.textPositions[selectedText]={...currentTextPosition(selectedText),[key]:+$(id).value};requestEditorPreview();syncTextControls();persist()};$('mobileReset').onclick=()=>{if(!selectedText)return;delete state.pages[state.current].textPositions[selectedText];render(false);syncTextControls();persist()};
if(typeof window!=='undefined'){window.addEventListener('resize',()=>{if(!isMobileEditor())closeMobileSheet();else updateSheetSize()});window.addEventListener('scroll',refreshSelection,{passive:true});window.visualViewport?.addEventListener('resize',updateSheetSize);window.visualViewport?.addEventListener('scroll',updateSheetSize)}if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateSheetSize).observe($('mobileSheet'));

var mobileTool=null,movedControls=[];
var photoToolMode='photos',designToolMode='ratio';
const toolDefinitions=[['photos','Fotos','M4 5h16v14H4z M4 15l5-5 5 5 3-3 3 3 M15 9h.01'],['text','Texto',editorIconPaths.font],['design','Diseño',editorIconPaths.design],['effects','Efectos',editorIconPaths.effects],['pages','Páginas',editorIconPaths.pages]];
function toolNodes(name){if(!document.querySelector)return [];if(name==='photos'&&photoToolMode==='collage')return toolNodes('collage');if(name==='design')return toolNodes(designToolMode);const label=id=>document.querySelector('label[for="'+id+'"]'),pairs=ids=>ids.flatMap(id=>[label(id),$(id)]).filter(Boolean);let panel=$('imagesPanel'),design=$('designPanel');if(name==='photos')return [document.querySelector('label.upload'),...pairs(['imageFit']),$('imageList')];if(name==='collage')return [...pairs(['collageStyle']),$('collageChoices'),...pairs(['gap','margin'])];if(name==='ratio')return pairs(['project','format','layout','position']);if(name==='text')return Array.from($('textPanel').children);if(name==='background'){let palette=document.querySelector('.palettes');return [palette.previousElementSibling,palette,design.querySelector('details')]}if(name==='effects')return pairs(['fadeEdges','edgeFade','grain','overlay','sideBlur']).concat($('removeImage'));if(name==='pages')return [document.querySelector('.filmstrip-head'),$('pages')];return []}
function restoreToolNodes(){for(let [node,marker] of movedControls){marker.replaceWith(node)}movedControls=[]}
function closeToolDrawer(){restoreToolNodes();$('toolDrawer').hidden=true;mobileTool=null;document.querySelectorAll('[data-mobile-tool]').forEach(b=>b.setAttribute('aria-pressed','false'));updateMobileLayout()}
function openTool(name){if(!isMobileEditor())return;if(mobileTool===name){closeToolDrawer();return}closeMobileSheet();restoreToolNodes();let nodes=toolNodes(name);for(let node of nodes){if(!node)continue;let marker=document.createComment('mobile-tool');node.before(marker);movedControls.push([node,marker]);$('toolDrawerContent').append(node)}mobileTool=name;$('toolDrawerName').textContent=toolDefinitions.find(t=>t[0]===name)[1];$('toolDrawer').hidden=false;$('toolDrawerContent').scrollTop=0;document.querySelectorAll('[data-mobile-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mobileTool===name)));updateMobileLayout();if(typeof requestAnimationFrame==='function')requestAnimationFrame(updateMobileLayout)}
function updateMobileLayout(){if(!document.querySelector||typeof window==='undefined')return;let mobile=isMobileEditor();document.body.classList.toggle('mobile-app',mobile);if(!mobile){if(!window.owUnifiedTools){restoreToolNodes();$('toolDrawer').hidden=true;mobileTool=null}return}let keyboard=window.visualViewport?Math.max(0,window.innerHeight-window.visualViewport.height-window.visualViewport.offsetTop):0;let style=document.documentElement.style;style.setProperty('--keyboard',keyboard+'px');style.setProperty('--app-header',document.querySelector('header').getBoundingClientRect().height+'px');style.setProperty('--app-nav',$('mobileToolbar').getBoundingClientRect().height+'px');style.setProperty('--app-drawer',$('toolDrawer').hidden?'0px':$('toolDrawer').getBoundingClientRect().height+'px');refreshSelection()}
if(document.querySelector){for(let [key,title,path] of toolDefinitions){let b=document.createElement('button');b.type='button';b.dataset.mobileTool=key;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',title);b.title=title;b.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg><span>'+title+'</span>';b.onclick=()=>{if(key==='photos'&&mobileTool!=='photos')photoToolMode='photos';if(key==='design'&&mobileTool!=='design')designToolMode='ratio';openTool(key)};$('mobileToolbar').append(b)}$('closeToolDrawer').onclick=closeToolDrawer;const openTextSheet=openMobileSheet;openMobileSheet=function(){if(isMobileEditor())closeToolDrawer();openTextSheet();updateMobileLayout()};const closeTextSheet=closeMobileSheet;closeMobileSheet=function(){closeTextSheet();updateMobileLayout()};const pagesClick=$('pagesTab').onclick;$('pagesTab').onclick=()=>isMobileEditor()?openTool('pages'):pagesClick();window.addEventListener('resize',updateMobileLayout);window.visualViewport?.addEventListener('resize',updateMobileLayout);window.visualViewport?.addEventListener('scroll',updateMobileLayout);if(typeof ResizeObserver!=='undefined'){let resize=new ResizeObserver(updateMobileLayout);resize.observe(document.querySelector('header'));resize.observe($('toolDrawer'));resize.observe($('mobileToolbar'))}document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){closeToolDrawer();closeMobileSheet()}});updateMobileLayout()}

if(document.querySelector)initCropTool();

