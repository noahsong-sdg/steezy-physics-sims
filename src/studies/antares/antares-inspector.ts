import {mountInspectorTabs,mountInspectorResizer} from '../../platform/workspace/inspector.js';

/** Use Marathon's actual stage, inspector, tabs, and resize contract. */
export function mountAntaresInspector(workspace:HTMLElement){
 const visuals=workspace.querySelector<HTMLElement>('.study-visuals')!,reading=workspace.querySelector<HTMLElement>('.study-reading')!,plots=workspace.querySelector<HTMLElement>('.study-plots')!;
 const main=workspace.closest('main')!;main.classList.add('antares-exhibit');document.body.classList.add('marathon-monograph','immersive');
 workspace.classList.add('marathon-workbench');visuals.classList.add('marathon-world');visuals.setAttribute('aria-label','Apparatus view');
 const inspector=document.createElement('aside');inspector.id='marathon-inspector';inspector.setAttribute('aria-label','Machine inspector');
 const tabs=document.createElement('div');tabs.id='marathon-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Inspector');inspector.append(tabs);
 const {panels,select}=mountInspectorTabs(inspector,tabs,{idPrefix:'antares',homeEndKeys:true});
 const controls=panels.get('controls')!,view=panels.get('view')!;
 const move=(selector:string,parent:HTMLElement)=>{for(const node of workspace.querySelectorAll(selector))parent.append(node);};
 controls.append(...main.querySelectorAll(':scope>.intro,:scope>.antares-pages'));
 move('#component-lesson,.flow-lesson,#material-foundations',controls);
 const beamControls=reading.querySelector('fieldset:has(#beam-gradient)');if(beamControls)controls.append(beamControls);
 move('.study-model figcaption,.study-model .view-options,#graphics-status,#beam-graphics,#beam-part,#scale-note',view);
 move('label[for="beam-segment"],#beam-segment',view);
 panels.get('plots')!.append(plots);panels.get('learn')!.append(reading);
 workspace.append(inspector);mountInspectorResizer(workspace,inspector);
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
