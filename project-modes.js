// A single card is the default. Switching modes never discards carousel pages.
(function(){const menu=$('projectMenu'),media=matchMedia('(max-width:850px)');let busy=false;function normalizeMode(){state.mode='single'}normalizeMode();
let group=document.createElement('div');group.id='projectModeOptions';group.setAttribute('role','group');group.setAttribute('aria-label','Tipo de proyecto');let label=document.createElement('div');label.className='project-mode-label';label.textContent='Tipo de proyecto';group.append(label);for(let [mode,name] of [['single','Tarjeta individual'],['carousel','Carrusel']]){let b=document.createElement('button');b.type='button';b.dataset.projectMode=mode;b.setAttribute('role','menuitemradio');b.textContent=name;b.onclick=()=>{if(state.mode===mode)return;historyGroup=null;state.mode=mode;selectedText=null;sync();persist();toast(mode==='single'?'Modo individual. Las demás páginas se conservan.':'Modo carrusel: tu diseño se conserva.')};group.append(b)}
menu.prepend(group);
let create=document.createElement('button');create.id='newSingleCard';create.type='button';create.setAttribute('aria-label','Nueva tarjeta');create.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg><span>Nueva</span>';
function isEmptyDraft(page){
  if(page.overlays?.length||page.source?.trim()||sources(page).length||page.freeTextKeys?.some(key=>page[key]?.trim()))return false;
  const brand=page.brand.trim();
  if(brand&&brand!==fresh().brand&&brand!==page.initialSignature)return false;
  const defaults=fresh();
  const examples=[defaults,{...defaults,tag:legacyCardTag},...Object.values(cardDesignExamples)];
  return examples.some(example=>['tag','title','body'].every(key=>{
    const value=page[key].trim();
    return !value||value===example[key].trim();
  }));
}
create.onclick=()=>{
  let index=state.pages.findLastIndex(isEmptyDraft);
  const reusing=index!==-1;
  if(!reusing){
    if(state.pages.length>=30)return toast('Puedes mantener hasta 30 tarjetas activas. Cierra alguna para crear otra.');
    const next=applyCardDesign(fresh(),captureCardDesign(state.pages[state.current]));
    next.textPositions={};next.textLocks={};
    window.owSignatures?.applyNew(next);
    next.initialSignature=next.brand.trim();
    state.pages.push(next);
    index=state.pages.length-1;
  }else if(state.pages[index].tag.trim()===legacyCardTag){
    state.pages[index].tag=defaultCardTag;
  }
  state.current=index;
  historyGroup=null;
  selectedText=null;
  activePhoto=null;
  document.activeElement?.blur?.();
  if(isMobileEditor()&&mobileTool)closeToolDrawer();
  sync();
  persist();
  toast(reusing?'Abriste un borrador vacío de Activas.':'Tarjeta añadida a Activas. Puedes deshacerlo.');
};
function placeAction(){if(media.matches){document.body.append(create);create.removeAttribute('role');create.querySelector('span').textContent='Nueva'}else{$('desktopTools').after(create);create.removeAttribute('role');create.querySelector('span').textContent='Nueva tarjeta'}}placeAction();media.addEventListener('change',()=>{placeAction();updateModeUI()});
let save=$('export');save.textContent='';save.removeAttribute('title');save.setAttribute('aria-label','Guardar imagen PNG');save.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h12l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2Z"/><path d="M7 3v6h10V3M7 21v-8h10v8M14 5v2"/></svg>';
function updateModeUI(){if(busy)return;busy=true;try{normalizeMode();let single=state.mode==='single';document.body.classList.toggle('project-single',single);document.body.classList.toggle('project-carousel',!single);document.querySelectorAll('[data-mobile-tool=pages],[data-desktop-tool=pages]').forEach(b=>b.hidden=single);$('exportZip').hidden=single;$('applyStyleAll').hidden=state.pages.length<2||document.body.classList.contains('inspector-writing');create.hidden=!single;group.querySelectorAll('[data-project-mode]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.projectMode===state.mode)));if(single&&mobileTool==='pages'){if(isMobileEditor())closeToolDrawer();else activatePanel('text')}updateMobileLayout()}finally{busy=false}}
let before=render;render=function(refresh=true){normalizeMode();before(refresh);updateModeUI()};updateModeUI();if(historyReady&&!undoStack.length&&!redoStack.length)lastHistory=snapshot();
})();
