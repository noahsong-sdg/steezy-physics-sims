/** One live apparatus beside its calculations and reading; never clone a canvas. */
export function mountAntaresInspector(workspace:HTMLElement){
 const visuals=workspace.querySelector<HTMLElement>('.study-visuals')!,reading=workspace.querySelector<HTMLElement>('.study-reading')!,plots=workspace.querySelector<HTMLElement>('.study-plots');
 const inspector=document.createElement('aside');inspector.className='study-inspector';inspector.setAttribute('aria-label','Study inspector');
 reading.id||='inspector-reading';inspector.append(reading);
 if(plots){const navigation=document.createElement('nav');navigation.setAttribute('aria-label','Inspector sections');navigation.className='inspector-sections';navigation.innerHTML=`<a href="#${reading.id}">Reading</a><a href="#inspector-plots">Plots</a>`;inspector.prepend(navigation);const figures=document.createElement('details');figures.className='inspector-figures';figures.id='inspector-plots';figures.open=true;const summary=document.createElement('summary');summary.textContent='Plots and equations';figures.append(summary,plots);inspector.append(figures);}
 const divider=document.createElement('div');divider.className='inspector-divider';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-label','Resize study inspector');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-valuemin','30');divider.setAttribute('aria-valuemax','55');
 let width=38;
 const resize=(value:number)=>{width=Math.max(30,Math.min(55,value));workspace.style.setProperty('--inspector-width',`${width}%`);divider.setAttribute('aria-valuenow',String(Math.round(width)));};
 divider.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();resize(event.key==='Home'?30:event.key==='End'?55:width+(event.key==='ArrowLeft'?2:-2));});
 divider.addEventListener('pointerdown',event=>{divider.setPointerCapture(event.pointerId);divider.focus();});
 divider.addEventListener('pointermove',event=>{if(!divider.hasPointerCapture(event.pointerId))return;const box=workspace.getBoundingClientRect();resize((box.right-event.clientX)/box.width*100);});
 divider.addEventListener('pointerup',event=>{if(divider.hasPointerCapture(event.pointerId))divider.releasePointerCapture(event.pointerId);});
 resize(width);workspace.append(divider,inspector);workspace.classList.add('render-workspace');visuals.setAttribute('aria-label','Apparatus view');
 inspector.querySelector('.inspector-sections')?.addEventListener('click',event=>{
  const link=(event.target as Element).closest('a');if(!link)return;
  if(matchMedia('(max-width:800px)').matches){const inline=link.hash==='#inspector-plots'?reading.querySelector('.material-chapter[open] .material-figures'):null;if(inline){event.preventDefault();inline.scrollIntoView({block:'start'});}return;}
  event.preventDefault();const target=document.getElementById(link.hash.slice(1))!;inspector.scrollTo({top:inspector.scrollTop+target.getBoundingClientRect().top-inspector.getBoundingClientRect().top-56});history.replaceState(null,'',link.hash);
 });
 const reveal=()=>{const target=document.getElementById(location.hash.slice(1));if(target&&plots?.contains(target))(plots.closest('details') as HTMLDetailsElement).open=true;};
 window.addEventListener('hashchange',reveal);reveal();
}
