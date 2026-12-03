import type {FuelSceneTools} from './fuel-scene-tools.js';
export type FuelViewState = {radius: number; cutaway: number; ghost: boolean; explode: number; drive: 'all' | 'B' | 'J' | 'force' | 'off'};
type RangeKey = 'cutaway';
type SelectKey = 'drive';
export type FuelViewOptions = {document: Document; host: HTMLElement; onChange?: (state: FuelViewState) => void; onCamera?: (direction: readonly [number, number, number]) => void};

/** Display controls stay separate from accepted physical inputs. */
export function createFuelViewTools({document:doc,host,onChange=()=>{},onCamera=()=>{}}: FuelViewOptions){
 const el=<K extends keyof HTMLElementTagNameMap>(tag: K,text?: string)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const state: FuelViewState={radius:.5,cutaway:.62,ghost:true,explode:0,drive:'all'};
 const legend=el('p');
 const reading=el('section');reading.className='fuel-scene-guide';reading.setAttribute('aria-label','Read the scene');
 reading.append(el('h2','Read the scene'),el('p','Dots show neutral gas particles; hollow rings show ions. Each marker stands for many particles. Both species are always shown.'),el('h3','Density slice'),el('p','The gray plane cuts through the gas. Lighter gray means more neutral gas particles per cubic metre. Its scale is shown below.'),el('h3','What drives the rotation'),el('p','B arrows point along the applied magnetic field, J arrows follow the inward conventional current, and J × B arrows show the azimuthal force that turns the ions. The circuit shows the current path through the chamber.'));host.prepend(reading);
 function range(key: RangeKey,title: string,min: number,max: number,step: number){
  const box=el('div'),label=el('label',title),input=el('input'),number=el('input');box.className='fuel-view-control';
  input.type='range';number.type='number';input.id=`fuel-view-${key}`;label.htmlFor=input.id;
  for(const n of [input,number]){n.min=String(min);n.max=String(max);n.step=String(step);n.value=String(state[key]);}
  number.setAttribute('aria-label',`${title} numeric value`);
  function change(source: HTMLInputElement){const value=Number(source.value);if(!Number.isFinite(value)||value<min||value>max){source.setCustomValidity(`Use ${min} to ${max}`);return;}source.setCustomValidity('');if(source===number)input.step='any';state[key]=value;input.value=String(value);if(source!==number)number.value=String(value);onChange({...state});}
  input.addEventListener('input',()=>change(input));number.addEventListener('input',()=>{if(number.value!=='')change(number);});number.addEventListener('change',()=>change(number));box.append(label,input,number);host.append(box);
 }
 function select<K extends SelectKey>(key: K,title: string,options: readonly (readonly [FuelViewState[K], string])[]){
  const label=el('label',title),input=el('select');input.id=`fuel-view-${key}`;label.htmlFor=input.id;
  for(const [value,text]of options){const option=el('option',text);option.value=value;input.append(option);}input.value=state[key];
  input.addEventListener('change',()=>{state[key]=input.value as FuelViewState[K];onChange({...state});});host.append(label,input);return input;
 }
 select('drive','Show drive arrows',[['all','All · B, J and J × B'],['B','Axial field B'],['J','Inward current J'],['force','Azimuthal force J × B'],['off','Hide drive arrows']]);
 const driveLegend=el('dl');driveLegend.className='fuel-drive-legend';host.append(driveLegend);
 reading.insertBefore(legend,reading.querySelectorAll('h3')[1]);
 const staging=el('details');staging.append(el('summary','Assembly'));host.append(staging);
 const stagingHost=host; // Move only presentation controls into the disclosure.
 range('cutaway','Shell opening',0,1,.01);staging.append(stagingHost.lastChild!);
 const ghost=el('input'),ghostLabel=el('label','Transparent housing');ghost.type='checkbox';ghost.id='fuel-view-ghost';ghostLabel.htmlFor=ghost.id;
 ghost.checked=state.ghost;
 ghost.addEventListener('change',()=>{state.ghost=ghost.checked;onChange({...state});});staging.append(ghost,ghostLabel);
 for(const [label,direction]of [['Axial',[1,0,0]],['Side',[0,1,0]]] as const){const button=el('button',label);button.id=`fuel-camera-${label.toLowerCase()}`;button.addEventListener('click',()=>onCamera(direction));staging.append(button);}
 function updateLegend(tools: FuelSceneTools | null | undefined){if(!tools)return;const l=tools.legend,text=`${l.label}: ${l.domain.map(n=>Number(n.toPrecision(4))).join(' → ')} ${l.unit}`;if(legend.textContent!==text)legend.textContent=text;legend.className='fuel-field-legend';legend.style.borderImage=`linear-gradient(to right,${l.colors.join(',')}) 1`;if(tools.drive){const d=tools.drive.state,values=[['Magnetic field',`${d.fieldT.toPrecision(3)} T`],['Discharge current',`${d.currentA.toPrecision(3)} A`],['Turning torque',`${d.torqueNm.toExponential(2)} N·m`]],key=JSON.stringify(values);if(driveLegend.dataset.key!==key){driveLegend.dataset.key=key;driveLegend.replaceChildren(...values.flatMap(([label,value])=>[el('dt',label),el('dd',value)]));}}}
 function apply(tools: FuelSceneTools | null | undefined){
  if(!tools)return;tools.group.visible=true;
  if(tools.motion)tools.motion.group.visible=true;
  tools.setVolumeVisible(true,true);
  if(tools.circuit&&!tools.circuit.visible){tools.circuit.visible=true;const scene=tools.circuit.parent!;scene.userData.shadowRevision=((scene.userData.shadowRevision as number|undefined)??0)+1;}
  tools.setSlice(.5);tools.setProbe?.(state.radius);tools.setLayer('density');tools.setSpecies?.('all');tools.setStaging(state);tools.drive?.setLayer(state.drive);
  updateLegend(tools);
 }
 function selectRadius(fraction: number){if(!Number.isFinite(fraction)||fraction<0||fraction>1)throw new RangeError('The probe radius must be inside the vessel or at its wall.');state.radius=fraction;}
 return {state,apply,updateLegend,selectRadius};
}
