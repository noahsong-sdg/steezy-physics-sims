/** Keep each argument, its controls, and its evidence together without cloning live views. */
export function mountMaterialChapters(workspace:HTMLElement,reading:HTMLElement,plots:HTMLElement){
 const chapters=[
  ['material-coatings','Understand the coatings',['material-introduction','material-foundations','material-atoms-reading','atomic-panel']],
  ['material-heat-flow','Derive and measure heat flow',['material-transport-reading','transport-lesson']],
  ['material-uncertainty','Quantify the uncertainty',['material-uncertainty-reading']],
  ['material-decision','Choose which resistance to improve',['material-engineering-reading','thermal-host','triso-thermal']],
 ] as const;
 const contents=document.createElement('nav');contents.className='material-contents';contents.setAttribute('aria-label','Materials chapters');
 const sections=chapters.map(([id,title,ids],index)=>{
  const section=document.createElement('details');section.className='material-chapter';section.setAttribute('aria-label',title);section.id=id;section.open=index===0;
  const summary=document.createElement('summary');summary.textContent=title;section.append(summary);
  for(const nodeId of ids){const node=document.getElementById(nodeId);if(node)section.append(node);}
  reading.insertBefore(section,reading.querySelector('#material-vacancy-appendix'));
  const link=document.createElement('a');link.href=`#${id}`;link.textContent=title;contents.append(link);
  return section;
 });
 reading.prepend(contents);
 const transport=document.createElement('div'),atomic=document.createElement('div'),thermal=document.createElement('div');
 const atomicStart=document.getElementById('atomic-temperature-equation')!;
 // Everything before the atomic equation belongs to the conductivity measurement.
 for(const node of [...plots.children]){if(node===atomicStart)break;transport.append(node);}
 for(const node of [...plots.children]){if(node.id==='triso-temperature-figure')thermal.append(node);else atomic.append(node);}
 const snapshot=atomic.querySelector('#atomic-plot')!,atomicNodes=[...atomic.children];
 const unavailable=document.createElement('p');unavailable.setAttribute('role','status');unavailable.setAttribute('aria-label','Atomic temperature availability');unavailable.textContent='No atomic temperature trace is currently available. In the heat-flow chapter, choose a record with snapshots, then inspect its atoms to connect motion with temperature.';atomic.append(unavailable);
 const snapshotState=()=>{const available=snapshot.childElementCount>0;for(const node of atomicNodes)(node as HTMLElement).hidden=!available;unavailable.hidden=available;};
 new MutationObserver(snapshotState).observe(snapshot,{childList:true});snapshotState();
 for(const bundle of [atomic,transport,thermal]){bundle.className='material-figures';bundle.setAttribute('role','region');bundle.setAttribute('aria-label','Chapter plots');}
 plots.append(atomic,transport,thermal);
 const bundles=[atomic,transport,transport,thermal];
 const mobile=matchMedia('(max-width:800px)');
 let active=0;
 const show=()=>{
  for(const bundle of [atomic,transport,thermal]){bundle.hidden=bundle!==bundles[active];plots.append(bundle);}
  if(mobile.matches)sections[active].append(bundles[active]);
  for(const [index,link] of [...contents.children].entries())if(index===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
 };
 const activate=(index:number)=>{active=index;for(const [i,section] of sections.entries())section.open=i===index;show();};
 sections.forEach((section,index)=>section.addEventListener('toggle',()=>{if(section.open)activate(index);}));
 contents.addEventListener('click',event=>{const link=(event.target as Element).closest('a');if(!link)return;const index=chapters.findIndex(([id])=>link.hash===`#${id}`);if(index>=0)activate(index);});
 const reveal=()=>{const target=document.getElementById(location.hash.slice(1));if(!target)return;let index=sections.findIndex(section=>section===target||section.contains(target));if(index<0){const bundle=bundles.find(item=>item===target||item.contains(target));if(bundle)index=bundle===bundles[active]?active:bundles.indexOf(bundle);}if(index>=0)activate(index);};
 for(const id of ['open-atoms','transport-reference-atoms','transport-vacancy-atoms'])document.getElementById(id)?.addEventListener('click',()=>{const button=document.getElementById(id) as HTMLButtonElement;if(!button.disabled)activate(0);});
 window.addEventListener('hashchange',reveal);mobile.addEventListener('change',show);show();reveal();workspace.classList.add('material-workspace');
}
