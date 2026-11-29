import {ACCELERATOR_CONCEPTS,acceleratorValue,type AcceleratorConcept} from './antares-accelerator.js';

export function mountAcceleratorLesson(){
 const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
 const input=get<HTMLInputElement>('accelerator-input'),neutral=get<HTMLInputElement>('accelerator-neutral');
 let selected:AcceleratorConcept='electric';
 function draw(){
  const lesson=ACCELERATOR_CONCEPTS.find(x=>x.id===selected)!,x=Number(input.value),value=acceleratorValue(selected,x,neutral.checked);
  get('accelerator-input-value').textContent=x.toFixed(1);
  get('accelerator-result').textContent=value.toLocaleString('en-US',{maximumSignificantDigits:4});
  get('accelerator-output-label').textContent=lesson.output;
  get('accelerator-particle-state').textContent=neutral.checked?'Neutral test particle: q = 0':'Positive test particle: q = q₀';
  const max=selected==='vacuum'?1:4,px=(v:number)=>55+v*110,py=(v:number)=>175-v/max*150;
  const points=Array.from({length:81},(_,i)=>{const v=i/20;return `${i?'L':'M'}${px(v)},${py(acceleratorValue(selected,v,neutral.checked))}`;}).join(' ');
  document.getElementById('accelerator-plot')!.innerHTML=`<title>${lesson.output} against ${lesson.control}</title><path class="axis" d="M55 25V175H495"/><path class="curve" d="${points}"/><circle class="current" cx="${px(x)}" cy="${py(value)}" r="5"/><text x="45" y="30" text-anchor="end">${max}</text><text x="45" y="178" text-anchor="end">0</text><text x="55" y="198">0</text><text x="495" y="198" text-anchor="end">4</text><text x="275" y="220" text-anchor="middle">${lesson.control}</text>`;
  for(const region of document.querySelectorAll<SVGElement>('[data-accelerator-region]'))region.classList.toggle('active',region.dataset.acceleratorRegion===selected);
  const path=neutral.checked?'M25 95H570':'M25 95H385Q440 95 460 50L490 20';
  document.getElementById('accelerator-particle-path')!.setAttribute('d',path);
  get('accelerator-charge-label').textContent=neutral.checked?'q = 0':'q = q₀';
 }
 function select(id:AcceleratorConcept){
  selected=id;const lesson=ACCELERATOR_CONCEPTS.find(x=>x.id===id)!;
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-accelerator]'))button.setAttribute('aria-pressed',String(button.dataset.accelerator===id));
  for(const [key,text] of Object.entries({'accelerator-title':lesson.name,'accelerator-question':lesson.question,'accelerator-reading':lesson.reading,'accelerator-limit':lesson.limit,'accelerator-control-label':lesson.control}))get(key).textContent=text;
  neutral.disabled=id==='vacuum';draw();
 }
 get('accelerator-concepts').innerHTML=ACCELERATOR_CONCEPTS.map(item=>`<button data-accelerator="${item.id}" aria-pressed="false">${item.name}</button>`).join('');
 for(const button of document.querySelectorAll<HTMLButtonElement>('[data-accelerator]'))button.addEventListener('click',()=>select(button.dataset.accelerator as AcceleratorConcept));
 input.addEventListener('input',draw);neutral.addEventListener('change',draw);select('electric');
}
