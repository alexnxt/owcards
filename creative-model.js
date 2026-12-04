// Monochrome brand marks are vector paths, independent of the device's emoji font.
const brandSymbolPaths={sparkle:'M12 0L15 9 24 12 15 15 12 24 9 15 0 12 9 9Z M22 0L23 3 26 4 23 5 22 8 21 5 18 4 21 3Z',bolt:'M14 0L3 14H11L8 26 24 9H15L19 0Z',maple:'M13 0L16 7 19 4 19 10 25 8 23 14 26 16 17 20 17 23 14 22 14 27 12 27 12 22 9 23 9 20 0 16 3 14 1 8 7 10 7 4 10 7Z'};
function validBrandSymbol(s){return !!s&&typeof s==='object'&&!Array.isArray(s)&&['none',...Object.keys(brandSymbolPaths)].includes(s.kind)&&['#ffffff','#000000'].includes(s.color)}
function brandSymbolSpace(key,s,text){return key==='brand'&&text&&s.symbol&&s.symbol.kind!=='none'?s.size*1.35:0}
function paintBrandSymbol(c,s,x,y){c.save();c.fillStyle=s.symbol.color;c.shadowColor='transparent';c.translate(x,y);c.scale(s.size/27,s.size/27);c.fill(new Path2D(brandSymbolPaths[s.symbol.kind]));c.restore()}

// One bounded working surface; no new full-resolution image copies are retained.
let seamSurface=null,seamMask=null,seamBlur=null;
function drawCollageSeams(c,p,w,h){
 if(!p.seamBlend||!usesCollage(p)||p.gap>0)return;
 const scale=Math.min(1,800/Math.max(w,h),c.canvas.width/w,c.canvas.height/h),W=Math.ceil(w*scale),H=Math.ceil(h*scale),band=(4+p.seamBlend*.7)*scale;
 seamSurface??=document.createElement('canvas');seamMask??=document.createElement('canvas');seamBlur??=document.createElement('canvas');
 for(const canvas of [seamSurface,seamMask,seamBlur]){canvas.width=W;canvas.height=H}
 const source=seamSurface.getContext('2d'),mask=seamMask.getContext('2d'),blur=seamBlur.getContext('2d');source.drawImage(c.canvas,0,0,W,H);
 const shapes=p.collageStyle==='diagonal'?diagonalRegions(sources(p).length,w-2*p.margin,h-2*p.margin,0).map(r=>r.polygon.map(([x,y])=>[x+p.margin,y+p.margin])):cells(sources(p).length,w-2*p.margin,h-2*p.margin,p.collageStyle,0).map(([x,y,a,b])=>[[x+p.margin,y+p.margin],[x+a+p.margin,y+p.margin],[x+a+p.margin,y+b+p.margin],[x+p.margin,y+b+p.margin]]);
 const seen=new Set();for(const polygon of shapes)for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],m=p.margin;if(a[0]===m&&b[0]===m||a[0]===w-m&&b[0]===w-m||a[1]===m&&b[1]===m||a[1]===h-m&&b[1]===h-m)continue;
  const key=[a.join(),b.join()].sort().join('|');if(seen.has(key))continue;seen.add(key);
  const x=a[0]*scale,y=a[1]*scale,dx=(b[0]-a[0])*scale,dy=(b[1]-a[1])*scale,len=Math.hypot(dx,dy);if(!len)continue;
  mask.save();mask.translate(x,y);mask.rotate(Math.atan2(dy,dx));const g=mask.createLinearGradient(0,-band,0,band);g.addColorStop(0,'transparent');g.addColorStop(.5,'#000');g.addColorStop(1,'transparent');mask.fillStyle=g;mask.fillRect(0,-band,len,band*2);mask.restore();
 }
 blur.filter='blur('+Math.max(.5,p.seamBlend*.18*scale)+'px)';blur.drawImage(seamSurface,0,0);blur.filter='none';blur.globalCompositeOperation='destination-in';blur.drawImage(seamMask,0,0);blur.globalCompositeOperation='source-over';c.drawImage(seamBlur,0,0,w,h);
}
