// Optional card decoration, rendered in the shared preview/export pipeline.
function defaultCardFrame(){return {enabled:false,color:'#b59760',width:2,inset:4.5}}
function validCardFrame(p){const f=p.cardFrame;return f===undefined||!!f&&typeof f==='object'&&!Array.isArray(f)&&typeof f.enabled==='boolean'&&/^#[a-f\d]{6}$/i.test(f.color)&&Number.isFinite(f.width)&&f.width>=1&&f.width<=16&&Number.isFinite(f.inset)&&f.inset>=0&&f.inset<=20&&(f.corners===undefined||['straight','rounded','open'].includes(f.corners))&&(f.stroke===undefined||['solid','dashed','dotted','double'].includes(f.stroke))&&(f.radius===undefined||Number.isFinite(f.radius)&&f.radius>=0&&f.radius<=120)}
function drawCardFrame(c,p,w,h){
 const f=p.cardFrame;if(!f?.enabled)return;
 const unit=Math.min(w,h)/1080,line=f.width*unit,twice=f.stroke==='double',reserve=twice?line*3:line/2,inset=Math.max(reserve,f.inset*Math.min(w,h)/100);
 c.save();c.globalAlpha=1;c.globalCompositeOperation='source-over';c.shadowBlur=0;c.shadowColor='transparent';c.strokeStyle=f.color;c.lineWidth=line;c.lineCap=f.stroke==='dotted'?'round':'butt';c.setLineDash(f.stroke==='dashed'?[line*5,line*3]:f.stroke==='dotted'?[0,line*3]:[]);
 function path(offset){const x=inset+offset,y=x,a=w-2*x,b=h-2*y;if(a<=0||b<=0)return;c.beginPath();if(f.corners==='open'){const cut=Math.min(45*unit,a*.15,b*.15);c.moveTo(x+cut,y);c.lineTo(x+a-cut,y);c.moveTo(x+a,y+cut);c.lineTo(x+a,y+b-cut);c.moveTo(x+a-cut,y+b);c.lineTo(x+cut,y+b);c.moveTo(x,y+b-cut);c.lineTo(x,y+cut)}else if(f.corners==='rounded')c.roundRect(x,y,a,b,Math.max(0,Math.min((f.radius??36)*unit-offset,a/2,b/2)));else c.rect(x,y,a,b);c.stroke()}
 path(0);if(twice)path(line*3);c.restore();
}
