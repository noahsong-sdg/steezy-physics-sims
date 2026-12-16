const inspectorTabs=[['controls','Controls'],['plots','Plots'],['view','View'],['learn','Learn']] as const;

/** Shared docked inspector behavior; each machine owns its panel contents. */
export function mountInspectorTabs(inspector:HTMLElement,tabs:HTMLElement,options:{
 idPrefix?:string;
 homeEndKeys?:boolean;
 onSelect?:(key:string)=>void;
}={}){
 const panels=new Map<string,HTMLElement>();
 const select=(key:string)=>{
  options.onSelect?.(key);
  for(const button of tabs.querySelectorAll<HTMLButtonElement>('button')){
   const active=button.dataset.panel===key;
   button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  }
  for(const [name,panel]of panels)panel.hidden=name!==key;
  inspector.dispatchEvent(new Event('mass-spinner:panel-visibility',{bubbles:true}));
 };
 for(const [key,label]of inspectorTabs){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.panel=key;button.setAttribute('role','tab');
  const panel=document.createElement('section');panel.setAttribute('role','tabpanel');panel.setAttribute('aria-label',label);
  if(options.idPrefix){
   button.id=`${options.idPrefix}-tab-${key}`;panel.id=`${options.idPrefix}-panel-${key}`;
   button.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',button.id);
  }
  button.addEventListener('click',()=>select(key));
  button.addEventListener('keydown',event=>{
   const choices=[...tabs.querySelectorAll<HTMLButtonElement>('button')],index=choices.indexOf(button);
   const next=event.key==='ArrowRight'?choices[(index+1)%choices.length]
    :event.key==='ArrowLeft'?choices[(index+choices.length-1)%choices.length]
    :options.homeEndKeys&&event.key==='Home'?choices[0]
    :options.homeEndKeys&&event.key==='End'?choices.at(-1):null;
   if(next){event.preventDefault();select(next.dataset.panel!);next.focus();}
  });
  tabs.append(button);panels.set(key,panel);inspector.append(panel);
 }
 return {panels,select};
}

/** Keep enough apparatus room while allowing wider plots and long labels. */
export function mountInspectorResizer(workspace:HTMLElement,inspector:HTMLElement){
 const divider=document.createElement('div');divider.className='marathon-resizer';divider.tabIndex=0;
 divider.setAttribute('role','separator');divider.setAttribute('aria-label','Inspector width');divider.setAttribute('aria-orientation','vertical');divider.setAttribute('aria-controls',inspector.id);
 const initialWidth=Number.parseFloat(getComputedStyle(workspace).getPropertyValue('--inspector-width'));
 let width=Number.isFinite(initialWidth)&&initialWidth>0?initialWidth:380;
 const resize=(value:number)=>{
  const maximum=Math.max(280,Math.min(720,workspace.clientWidth-360));
  width=Math.max(280,Math.min(maximum,value));workspace.style.setProperty('--inspector-width',`${width}px`);
  divider.setAttribute('aria-valuemin','280');divider.setAttribute('aria-valuemax',String(maximum));divider.setAttribute('aria-valuenow',String(Math.round(width)));divider.setAttribute('aria-valuetext',`${Math.round(width)} pixels`);
 };
 divider.addEventListener('keydown',event=>{
  const value=event.key==='ArrowLeft'?width+20:event.key==='ArrowRight'?width-20:event.key==='Home'?280:event.key==='End'?720:null;
  if(value!==null){event.preventDefault();resize(value);}
 });
 divider.addEventListener('pointerdown',event=>{if(event.button!==0)return;divider.setPointerCapture(event.pointerId);event.preventDefault();});
 divider.addEventListener('pointermove',event=>{if(divider.hasPointerCapture(event.pointerId))resize(workspace.getBoundingClientRect().right-event.clientX);});
 divider.addEventListener('pointerup',event=>{if(divider.hasPointerCapture(event.pointerId))divider.releasePointerCapture(event.pointerId);});
 inspector.before(divider);new ResizeObserver(()=>resize(width)).observe(workspace);resize(width);
}
