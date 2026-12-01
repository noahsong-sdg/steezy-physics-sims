export const STUDY_MACHINES=[
 {id:'centrifuge',name:'Marathon centrifuge',href:'/?level=2'},
 {id:'source',name:'Marathon beam reactor',href:'/?level=2&machine=source'},
 {id:'blanket',name:'Fusion power reference',href:'/?level=2&machine=blanket'},
 {id:'antares',name:'Antares reactor (WIP)',href:'/antares.html'},
 {id:'laurelin',name:'Laurelin reactor (WIP)',href:'/laurelin.html'},
 {id:'smes',name:'SMES storage (WIP)',href:'/smes.html'},
 {id:'1',name:'Mass filter',href:'/?level=1'},
 {id:'3',name:'Separation models',href:'/?level=3'},
 {id:'4',name:'Research records',href:'/?level=4'},
] as const;
export type StudyMachine=typeof STUDY_MACHINES[number]['id'];
/** Each destination keeps its simulation and reading in the same workspace. */
export function mountMachineNavigation(host:HTMLElement,current:StudyMachine|'',onSelect?:(id:StudyMachine)=>void){
 const doc=host.ownerDocument,label=doc.createElement('label'),select=doc.createElement('select');
 if(!current){const option=doc.createElement('option');option.value='';option.textContent='Select a machine';option.disabled=true;select.append(option);}
 label.textContent='Machine ';select.setAttribute('aria-label','Select a machine');select.className='machine-selector';
 for(const machine of STUDY_MACHINES){const option=doc.createElement('option');option.value=machine.id;option.textContent=machine.name;select.append(option);}
 select.value=current;label.append(select);host.append(label);
 select.addEventListener('change',()=>{
  const machine=STUDY_MACHINES.find(item=>item.id===select.value)!;
  if(onSelect)onSelect(machine.id);else doc.defaultView!.location.assign(machine.href);
 });
 return {select(id:StudyMachine){select.value=id;}};
}
