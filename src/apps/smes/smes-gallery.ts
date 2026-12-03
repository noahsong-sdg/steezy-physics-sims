import { MAGNET_ARCHITECTURES } from './smes-data.js';
import { niSupply, type ExplorerScenario } from './smes-model.js';
import { smesStyles } from './smes-explorer.js';

const families = [
  {name:'Toroid',ids:['rebco-toroid']},
  {name:'Solenoid',ids:['nbti-solenoid','mgb2-10k','rebco-solenoid','mgb2-20k','rebco-65k']},
  {name:'Actively shielded pair',ids:['nbti-shielded','rebco-shielded']},
  {name:'Shielded modules',ids:['shielded-modules']},
  {name:'Iron gap',ids:['iron-nbti','iron-copper']},
  {name:'Force-balanced coil',ids:['force-balanced']},
  {name:'No-insulation pancake',ids:['ni-pancake']},
];
function drawing(index:number){
  const ellipse=(cx:number,cy:number,rx:number,ry:number,extra='')=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${extra}/>`;
  const winding=(cx:number,cy:number,rx:number,ry:number)=>ellipse(cx,cy,rx,ry,'stroke="var(--ap-accent)" stroke-width="3"');
  const solenoid=(offset=0)=>Array.from({length:9},(_,i)=>winding(100+offset+i*10,100,18,48)).join('');
  let geometry='';
  if(index===0)geometry=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return winding(150+68*Math.cos(a),100+30*Math.sin(a),12,36);}).join('');
  if(index===1)geometry=solenoid();
  if(index===2)geometry=solenoid()+Array.from({length:7},(_,i)=>winding(110+i*10,100,30,67)).join('');
  if(index===3)geometry=`<g transform="translate(-35 0) scale(.8 1)">${solenoid()}</g><g transform="translate(115 0) scale(.8 1)">${solenoid()}</g>`;
  if(index===4)geometry=`<path d="M55 35H245V78H210V60H90V140H210V122H245V165H55Z" fill="var(--ap-surface-2)" stroke="var(--ap-muted)"/>${Array.from({length:8},(_,i)=>winding(74,70+i*8,25,5)).join('')}<path d="M210 79V121" stroke="var(--ap-accent)" stroke-width="2"/>`;
  if(index===5)geometry=Array.from({length:7},(_,i)=>`<ellipse cx="150" cy="100" rx="76" ry="28" transform="rotate(${i*26} 150 100)" stroke="var(--ap-accent)" stroke-width="2"/>`).join('');
  if(index===6)geometry=Array.from({length:9},(_,i)=>winding(150,65+i*9,65,17)).join('')+`<path d="M205 65V137" stroke="var(--ap-ink)" stroke-dasharray="3 4"/>`;
  return `<svg viewBox="0 0 300 220" role="img" aria-label="${families[index].name} winding schematic"><g fill="none" stroke="var(--ap-muted)"><path d="M40 100C40 10 260 10 260 100S40 190 40 100M65 100C65 25 235 25 235 100S65 175 65 100" opacity=".3" stroke-dasharray="4 5"/>${geometry}<path d="M115 192H185M115 188V196M185 188V196" stroke="var(--ap-muted)"/></g><text x="150" y="214" text-anchor="middle">Schematic · winding / structure / field</text></svg>`;
}
export function mountSmesGallery(host:HTMLElement, initial:ExplorerScenario, onTryDesign:(state:ExplorerScenario)=>void){
  let state={...initial}, family=0, selected=initial.architectureId;
  const abort=new AbortController(), signal=abort.signal;
  host.innerHTML=`${smesStyles}<section class="smes-live"><h2>One duty, very different magnets.</h2><p>Choose a geometry, then compare its conductor variants.</p><div class="smes-tools" aria-label="Magnet geometry">${families.map((f,i)=>`<button data-family="${i}">${f.name}${i===6?' · feasibility':''}</button>`).join('')}</div><div class="smes-tools"><label>Duty <select aria-label="Gallery duty"><option value="central">Central</option><option value="ercot">ERCOT study duty</option></select></label><label>Magnet cost basis <select aria-label="Gallery magnet cost basis"><option value="bottom-up">Bottom-up</option><option value="built-median">Built-magnet median</option></select></label></div><div data-variants class="smes-tools" aria-label="Conductor variant"></div><article class="smes-family"><div data-drawing></div><h3 data-name></h3><p data-attraction></p><p data-reason></p><p data-spec></p><div data-bar></div><label data-tau>Contact time constant <input aria-label="Contact time constant" type="range" min="0" max="4" step="1" value="2"></label><div data-ni></div><button data-try>Explore this design</button><p><small data-source></small></p></article></section>`;
  const q=<T extends Element>(s:string)=>host.querySelector<T>(s)!;
  const duty=q<HTMLSelectElement>('[aria-label="Gallery duty"]'), basis=q<HTMLSelectElement>('[aria-label="Gallery magnet cost basis"]');
  duty.value=state.fcHz===.05?'ercot':'central';basis.value=state.costBasis;
  family=Math.max(0,families.findIndex(f=>f.ids.includes(selected)));
  function render(){
    const f=families[family];if(!f.ids.includes(selected))selected=f.ids[0]!;
    const a=MAGNET_ARCHITECTURES.find(a=>a.id===selected)!;
    state={...state,fcHz:duty.value==='ercot'?.05:.2,costBasis:basis.value as ExplorerScenario['costBasis']};
    host.querySelectorAll<HTMLButtonElement>('[data-family]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.family)===family)));
    q<HTMLElement>('[data-variants]').innerHTML=f.ids.map(id=>`<button data-variant="${id}" aria-pressed="${id===selected}">${MAGNET_ARCHITECTURES.find(a=>a.id===id)!.label}</button>`).join('');
    q<HTMLElement>('[data-drawing]').innerHTML=drawing(family);q<HTMLElement>('[data-name]').textContent=a.label;
    q<HTMLElement>('[data-attraction]').textContent=a.attraction;q<HTMLElement>('[data-reason]').textContent=`${family===6?'Power limit':'Why it lost this comparison'}: ${a.whyItLost}`;
    q<HTMLElement>('[data-spec]').textContent=`${a.conductor} · ${a.fieldT===null?'Field: —':`${a.fieldT} T`} · ${a.energyMJ===null?'Energy: —':`${a.energyMJ} MJ`} · `+`${a.tempK===null?'Temperature: —':`${a.tempK} K`}${a.id==='shielded-modules'?' · two modules':''}`;
    q<HTMLElement>('[data-source]').innerHTML=`Source: <a href="#${family===6?'field':'arch'}">SMES study §${family===6?'7':'6.1'}</a> · 20 MW duty, twenty-year horizon.`;
    q<HTMLElement>('[data-tau]').hidden=family!==6;q<HTMLElement>('[data-ni]').hidden=family!==6;q<HTMLButtonElement>('[data-try]').hidden=family===6;
    if(family===6){const step=Number(q<HTMLInputElement>('[aria-label="Contact time constant"]').value),tau=[.01,.1,1,10,100][step],undelivered=[0,0,64,74,92][step],pmax=25/(2*tau),feasibility=niSupply(19*tau/(2*25));q<HTMLElement>('[data-bar]').replaceChildren();q<HTMLElement>('[data-ni]').innerHTML=`<p>τ = ${tau} s · P<sub>max</sub> = 25/(2τ) = <output>${pmax.toLocaleString()} MW</output> · ${feasibility.feasible?'can supply':'below'} 19 MW requested</p><p><output>${undelivered}%</output> commanded energy undelivered</p><meter min="0" max="100" value="${undelivered}" aria-label="Commanded energy undelivered">${undelivered}%</meter>`;return;}
    if(state.costBasis==='built-median'&&duty.value==='ercot'){q<HTMLElement>('[data-bar]').textContent='Built-magnet median for this duty: no recorded comparison.';return;}
    const total=state.costBasis==='built-median'?a.builtMedianM:duty.value==='ercot'?a.ercotM:a.centralM,reference=duty.value==='ercot'?19.4:18.3,max=Math.max(total??0,reference)*1.15;
    if(total===null){q<HTMLElement>('[data-bar]').textContent='No recorded cost comparison for this selection.';return;}
    q<HTMLElement>('[data-bar]').innerHTML=`<svg viewBox="0 0 600 110" role="img" aria-label="${a.label} ${total.toFixed(1)} million dollars; supercapacitor ${reference} million dollars"><text x="0" y="15">Selected magnet · $${total.toFixed(1)}M</text><rect x="0" y="25" width="${total/max*550}" height="20" fill="var(--ap-accent)"/><rect x="0" y="55" width="${reference/max*550}" height="12" fill="var(--ap-muted)"/><text x="0" y="95">Supercapacitor · $${reference.toFixed(1)}M</text></svg>`;
  }
  host.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('button');if(!b)return;if(b.dataset.family!==undefined){family=Number(b.dataset.family);render();}else if(b.dataset.variant){selected=b.dataset.variant;render();q<HTMLButtonElement>(`[data-variant="${selected}"]`).focus();}else if(b.hasAttribute('data-try')){const a=MAGNET_ARCHITECTURES.find(a=>a.id===selected)!;onTryDesign({...state,architectureId:a.id,fieldT:a.fieldT??state.fieldT,sMin:a.id==='nbti-solenoid'?.87:initial.sMin});}},{signal});
  host.addEventListener('change',render,{signal});q<HTMLInputElement>('[aria-label="Contact time constant"]').addEventListener('input',render,{signal});
  render();return ()=>{abort.abort();host.replaceChildren();};
}
