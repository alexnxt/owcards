(function(){
 const section=document.createElement('section');section.id='cardFrameControls';
 section.innerHTML='<div class="card-frame-heading"><h3>Marco</h3><button type="button" id="toggleCardFrame" aria-pressed="false" aria-controls="cardFrameSettings">Activar</button></div><div id="cardFrameSettings" hidden><div class="card-frame-color"><label for="cardFrameColor">Color</label><input id="cardFrameColor" type="color" aria-label="Color del marco"></div><label for="cardFrameWidth">Grosor</label><input id="cardFrameWidth" data-unit="px" type="range" min="1" max="16" step="1" aria-label="Grosor del marco"><label for="cardFrameInset">Separación del borde</label><input id="cardFrameInset" data-unit="%" type="range" min="0" max="20" step="0.5" aria-label="Separación del marco"></div>';
 $('designSection-background').append(section);
 function update(){const f=state.pages[state.current].cardFrame||defaultCardFrame();setEditorAttribute($('toggleCardFrame'),'aria-pressed',String(f.enabled));setEditorText($('toggleCardFrame'),f.enabled?'Activado':'Activar');setEditorProperty($('cardFrameSettings'),'hidden',!f.enabled);for(const [id,key] of [['cardFrameColor','color'],['cardFrameWidth','width'],['cardFrameInset','inset']])setEditorProperty($(id),'value',String(f[key]));}
 $('toggleCardFrame').onclick=()=>{historyGroup=null;const p=state.pages[state.current];p.cardFrame={...(p.cardFrame||defaultCardFrame()),enabled:!p.cardFrame?.enabled};render(false);persist()};
 for(const [id,key] of [['cardFrameColor','color'],['cardFrameWidth','width'],['cardFrameInset','inset']]){
  const input=$(id);
  input.oninput=()=>{const p=state.pages[state.current];p.cardFrame={...(p.cardFrame||defaultCardFrame()),[key]:key==='color'?input.value:+input.value};requestEditorPreview();persist()};
  input.onchange=()=>{flushEditorPreview();historyGroup=null};
 }
 const before=render;render=function(refresh=true){before(refresh);update()};update();
})();
