export interface RangeDescriptor {
 scale?: 'linear' | 'log10'; unit?: string; integer?: boolean; label?: string;
}
export interface PreciseControlOptions {describeRange?: (range: HTMLInputElement) => RangeDescriptor | null | undefined}
export interface PreciseControls {reset(scope?: ParentNode & Node): void}
/** Exact entry augments an existing range/readout; its input event remains the model API.
 * Log scales and integer domains must be declared, never inferred from captions. */
export function setupPreciseControls(root: ParentNode & Node,{describeRange=()=>({})}: PreciseControlOptions={}): PreciseControls{
 const controls: {range: HTMLInputElement; reset: () => void}[]=[];
 for(const range of root.querySelectorAll<HTMLInputElement>('.control input[type=range]')){
  if(range.dataset.preciseControl||range.dataset.precision==='off')continue;
  const box=range.closest<HTMLElement>('.control')!,output=box.querySelector('output');if(!output)continue;
  const doc=range.ownerDocument,descriptor=describeRange(range)??{},scale=descriptor.scale??range.dataset.rangeScale??'linear';
  if(!['linear','log10'].includes(scale))throw new Error(`Unsupported range scale: ${scale}`);
  const unit=descriptor.unit??range.dataset.unit??'',integer=descriptor.integer??range.dataset.integer==='true';
  const name=descriptor.label??box.querySelector('label span')?.textContent??range.getAttribute('aria-label')??range.id;
  const originalStep=range.step||'1',initial=range.value,toPhysical=(value: number)=>scale==='log10'?10**value:value;
  const bounds=()=>{const min=Number(range.min||0),max=Number(range.max||100);return {min,max,physicalMin:toPhysical(min),physicalMax:toPhysical(max)};};
  const emit=()=>range.dispatchEvent(new doc.defaultView!.Event('input',{bubbles:true}));
  let editor:HTMLDivElement|null=null,input:HTMLInputElement|null=null;
  const close=()=>{editor?.remove();editor=null;input=null;output.removeAttribute('aria-expanded');output.focus();};
  const reset=()=>{range.step=originalStep;range.value=initial;emit();if(input){input.value=String(toPhysical(Number(range.value)));input.removeAttribute('aria-invalid');const error=editor?.querySelector('.precise-error');if(error)error.textContent='';}};
  const open=()=>{
   if(range.disabled)return;
   if(input){input.focus();return;}
   editor=doc.createElement('div');editor.className='precise-editor';
   const entry=doc.createElement('input'),error=doc.createElement('span');input=entry;
   const {physicalMin,physicalMax}=bounds();
   entry.type='number';entry.step='any';entry.min=String(physicalMin);entry.max=String(physicalMax);
   entry.value=String(toPhysical(Number(range.value)));entry.setAttribute('aria-label',`${name}${unit?` (${unit})`:''}`);
   error.className='precise-error';error.id=`${range.id}-precision-error`;error.setAttribute('role','alert');entry.setAttribute('aria-describedby',error.id);
   const commit=()=>{
    if(range.disabled)return;
    const value=entry.valueAsNumber,{physicalMin,physicalMax}=bounds();
    entry.min=String(physicalMin);entry.max=String(physicalMax);
    if(!Number.isFinite(value)||value<physicalMin||value>physicalMax||(scale==='log10'&&value<=0)||(integer&&!Number.isInteger(value))){
     error.textContent=`Enter ${integer?'an integer':'a number'} from ${physicalMin} to ${physicalMax}${unit?' '+unit:''}.`;entry.setAttribute('aria-invalid','true');entry.focus();return;
    }
    range.step='any';range.value=String(scale==='log10'?Math.log10(value):value);emit();close();
   };
   const button=(text:string,action:()=>void)=>{const node=doc.createElement('button');node.type='button';node.textContent=text;node.setAttribute('aria-label',`${text} ${name}`);node.addEventListener('click',action);return node;};
   editor.append(entry,button('Apply',commit),button('Reset',()=>{if(!range.disabled)reset();}),button('Cancel',close),error);
   editor.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}else if(event.key==='Enter'&&event.target===entry){event.preventDefault();commit();}});
   box.append(editor);output.setAttribute('aria-expanded','true');entry.focus();entry.select();
  };
  box.querySelector('label button')?.addEventListener('click',event=>{event.preventDefault();open();});
  output.tabIndex=0;output.setAttribute('role','button');output.setAttribute('aria-label',`Set the exact value of ${name}`);output.title='Enter the exact value';
  output.addEventListener('click',event=>{event.preventDefault();open();});output.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
  const restoreStep=()=>{if(range.disabled)return;const before=range.value;range.step=originalStep;if(range.value!==before)emit();};
  range.addEventListener('pointerdown',restoreStep);
  range.addEventListener('keydown',event=>{
   if(range.disabled)return;
   const direction=({ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10} as Record<string, number | undefined>)[event.key];
   if(direction===undefined&&!['Home','End'].includes(event.key))return;
   const step=Number(originalStep);if(!Number.isFinite(step)||step<=0)return;event.preventDefault();
   const {min,max}=bounds();
   const value=event.key==='Home'?min:event.key==='End'?max:min+(Math.round((Number(range.value)-min)/step)+direction!)*step;
   range.step=originalStep;range.value=String(Math.max(min,Math.min(max,value)));emit();
  });
  range.dataset.preciseControl='true';controls.push({range,reset});
 }
 return {reset(scope=root){for(const control of controls)if(scope.contains(control.range))control.reset();}};
}
