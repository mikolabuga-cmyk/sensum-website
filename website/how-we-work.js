/* A single selected step; hover, focus and tap share the same state. */
(() => {
 const section=document.querySelector('.how-we-work');
 if(!section)return;
 const steps=[...section.querySelectorAll('.work-step')];
 const compact=matchMedia('(max-width: 900px)');
 const mobile=matchMedia('(max-width: 760px)');
 let selected=-1;
 // Flex distributes the remaining space after each item's padding and borders.
 // Measure only the rail, never the animated item width, to keep wrapping stable.
 const rail=section.querySelector('.how-we-work__steps');
 function sizeDescriptions(){
  if(compact.matches)return;
  const boxes=steps.map(step=>{
   const style=getComputedStyle(step);
   const padding=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
   const border=parseFloat(style.borderLeftWidth)+parseFloat(style.borderRightWidth);
   return {padding,border};
  });
  const free=rail.clientWidth-boxes.reduce((sum,box)=>sum+box.padding+box.border,0);
  boxes.forEach((box,i)=>{
   const finalWidth=free*2.7/(steps.length-1+2.7)+box.padding;
   steps[i].style.setProperty('--work-step-detail-width',Math.max(0,finalWidth*.55-24)+'px');
  });
 }
 const resizeObserver=new ResizeObserver(sizeDescriptions);
 resizeObserver.observe(rail);
 function setExpanded(step, open){
  step.querySelector('button').setAttribute('aria-expanded',String(open));
  const detail=step.querySelector('.work-step__detail');
  detail.setAttribute('aria-hidden',String(!open));
  detail.toggleAttribute('data-expanded',open);
 }
 function select(index){
  selected=index;
  steps.forEach((step,i)=>{
   const open=compact.matches||i===selected;
   step.toggleAttribute('data-active',i===selected);
   setExpanded(step,open);
  });
 }
 steps.forEach((step,i)=>{
  step.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'&&!compact.matches)select(i)});
  step.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&!compact.matches)select(-1)});
  const button=step.querySelector('button');
  button.addEventListener('focus',()=>{if(!mobile.matches)select(i)});
  button.addEventListener('blur',()=>{if(!mobile.matches&&selected===i)select(-1)});
  button.addEventListener('click',()=>{
   if(mobile.matches)setExpanded(step,button.getAttribute('aria-expanded')!=='true');
   else select(i);
  });
  step.querySelector('button').addEventListener('keydown',event=>{
   const next=event.key==='ArrowRight'?Math.min(i+1,steps.length-1):event.key==='ArrowLeft'?Math.max(i-1,0):event.key==='Home'?0:event.key==='End'?steps.length-1:null;
   if(next!==null){event.preventDefault();steps[next].querySelector('button').focus()}
  });
 });
 function syncLayout(){
  sizeDescriptions();
  if(mobile.matches)steps.forEach((step,i)=>setExpanded(step,i===0));
  else select(selected);
 }
 compact.addEventListener('change',()=>{if(!mobile.matches)syncLayout()});
 mobile.addEventListener('change',syncLayout);
 section.setAttribute('data-enhanced','');
 syncLayout();
})();
