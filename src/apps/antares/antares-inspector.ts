/** Use Marathon's actual stage, inspector, tabs, and resize contract. */
export function mountAntaresInspector(workspace:HTMLElement){
 const visuals=workspace.querySelector<HTMLElement>('.study-visuals')!,reading=workspace.querySelector<HTMLElement>('.study-reading')!,plots=workspace.querySelector<HTMLElement>('.study-plots')!;
 const main=workspace.closest('main')!;main.classList.add('antares-exhibit');document.body.classList.add('marathon-monograph','immersive');
 workspace.classList.add('marathon-workbench');visuals.classList.add('marathon-world');visuals.setAttribute('aria-label','Apparatus view');
 const inspector=document.createElement('aside');inspector.id='marathon-inspector';inspector.setAttribute('aria-label','Machine inspector');
 const tabs=document.createElement('div');tabs.id='marathon-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Inspector');inspector.append(tabs);
 const panels=new Map<string,HTMLElement>();
 const select=(key:string)=>{
  for(const button of tabs.querySelectorAll<HTMLButtonElement>('button')){const active=button.dataset.panel===key;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;}
  for(const [name,panel]of panels)panel.hidden=name!==key;
  inspector.dispatchEvent(new Event('mass-spinner:panel-visibility',{bubbles:true}));
 };
 for(const [key,label]of [['controls','Controls'],['plots','Plots'],['view','View'],['learn','Learn']]){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.panel=key;button.id=`antares-tab-${key}`;button.setAttribute('role','tab');button.setAttribute('aria-controls',`antares-panel-${key}`);
  button.addEventListener('click',()=>select(key));button.addEventListener('keydown',event=>{const choices=[...tabs.querySelectorAll<HTMLButtonElement>('button')],index=choices.indexOf(button);const next=event.key==='ArrowRight'?choices[(index+1)%choices.length]:event.key==='ArrowLeft'?choices[(index+choices.length-1)%choices.length]:event.key==='Home'?choices[0]:event.key==='End'?choices.at(-1):null;if(next){event.preventDefault();select(next.dataset.panel!);next.focus();}});tabs.append(button);
  const panel=document.createElement('section');panel.id=`antares-panel-${key}`;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-label',label);panel.setAttribute('aria-labelledby',button.id);panels.set(key,panel);inspector.append(panel);
 }
 const controls=panels.get('controls')!,view=panels.get('view')!;
 const move=(selector:string,parent:HTMLElement)=>{for(const node of workspace.querySelectorAll(selector))parent.append(node);};
 controls.append(...main.querySelectorAll(':scope>.intro,:scope>.antares-pages'));
 move('#component-lesson,.flow-lesson,#material-foundations',controls);
 const beamControls=reading.querySelector('fieldset:has(#beam-gradient)');if(beamControls)controls.append(beamControls);
 move('.study-model figcaption,.study-model .view-options,#graphics-status,#beam-graphics,#beam-part,#scale-note',view);
 move('label[for="beam-segment"],#beam-segment',view);
 panels.get('plots')!.append(plots);panels.get('learn')!.append(reading);
 const divider=document.createElement('div');divider.className='marathon-resizer';divider.tabIndex=0;divider.setAttribute('role','separator');divider.setAttribute('aria-label','Inspector width');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-controls',inspector.id);
 let width=380;
 const resize=(value:number)=>{const maximum=Math.max(280,Math.min(720,workspace.clientWidth-360));width=Math.max(280,Math.min(maximum,value));workspace.style.setProperty('--inspector-width',`${width}px`);divider.setAttribute('aria-valuemin','280');divider.setAttribute('aria-valuemax',String(maximum));divider.setAttribute('aria-valuenow',String(Math.round(width)));divider.setAttribute('aria-valuetext',`${Math.round(width)} pixels`);};
 divider.addEventListener('keydown',event=>{const value=event.key==='ArrowLeft'?width+20:event.key==='ArrowRight'?width-20:event.key==='Home'?280:event.key==='End'?720:null;if(value!==null){event.preventDefault();resize(value);}});
 divider.addEventListener('pointerdown',event=>{if(event.button!==0)return;divider.setPointerCapture(event.pointerId);event.preventDefault();});
 divider.addEventListener('pointermove',event=>{if(divider.hasPointerCapture(event.pointerId))resize(workspace.getBoundingClientRect().right-event.clientX);});
 divider.addEventListener('pointerup',event=>{if(divider.hasPointerCapture(event.pointerId))divider.releasePointerCapture(event.pointerId);});
 workspace.append(divider,inspector);new ResizeObserver(()=>resize(width)).observe(workspace);resize(width);
 const revealTarget=(target:HTMLElement)=>{for(const [key,panel]of panels)if(panel.contains(target)){select(key);for(let parent:HTMLElement|null=target;parent&&parent!==panel;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;target.scrollIntoView({block:'nearest'});break;}};
 const reveal=()=>{const target=document.getElementById(location.hash.slice(1));if(target)revealTarget(target);};
 workspace.addEventListener('antares-reveal',event=>revealTarget(event.target as HTMLElement));
 workspace.addEventListener('click',event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');if(link&&link.hash===location.hash){const target=document.getElementById(link.hash.slice(1));if(target)target.dispatchEvent(new Event('antares-reveal',{bubbles:true}));}});
 window.addEventListener('hashchange',reveal);select('controls');reveal();
}

/** Evidence actions must reveal a docked panel before moving keyboard focus into it. */
export function revealAntaresTarget(target:HTMLElement){
 target.dispatchEvent(new Event('antares-reveal',{bubbles:true}));
 target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
}
