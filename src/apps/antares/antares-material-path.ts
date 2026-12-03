import {mountMaterialWorkshop} from './antares-material-workshop.js';
/** Questions select existing records. They do not change declared analyses. */
export const MATERIAL_QUESTIONS=[
 {id:'steady',name:'Measurement duration',title:'How much does extending the measurement change the estimate?',predict:'Predict which features should become stable before you use a conductivity estimate.',control:'Compare 480 and 1,920 ps from the same trajectory. Keep the cell, potential, and bath settings fixed.',limit:'The longer record contains the shorter record. These measurements are not independent repeats.',records:[['l12extended','Examine 480 ps'],['l12final','Examine 1,920 ps']]},
 {id:'defects',name:'Defect comparison',title:'Does the vacancy comparison establish a material effect?',predict:'Predict whether the larger vacancy mean proves that carbon vacancies increase bulk conductivity.',control:'Compare the two complete 1920 ps cells. Examine both heat paths, both measurement halves, and the declared checks.',limit:'Atom removal also changes equilibrium volume and velocity assignment. These single trajectories lack an independent effect uncertainty estimate.',records:[['l12final','Examine perfect reference'],['l12vacancy1920','Examine carbon vacancy']]},
] as const;

export function materialEvidencePassed(claim:string,followup:string){
 return claim==='finite'&&followup==='controlled';
}

export function mountMaterialPath(section:HTMLElement,select:HTMLSelectElement){
 const doc=section.ownerDocument,view=doc.defaultView!;
 const guide=doc.createElement('div');guide.className='material-investigation';guide.id='material-investigation';
 guide.innerHTML=`<p class="eyebrow">From atoms to an engineering input</p><h3>Test which simulation conditions change the conductivity estimate</h3>
 <p>Molecular dynamics (MD) advances atom positions with an interatomic potential. These records use classical MD, not density functional theory (DFT).</p>
 <details><summary>Connect this method to DFT</summary><p>DFT models electron density. Classical MD uses a specified potential to calculate forces between atoms.</p><p>This non-equilibrium molecular dynamics (NEMD) calculation imposes heat flow with hot and cold reservoirs. It estimates a finite-cell response.</p></details>
 <nav class="material-question-nav" aria-label="Materials investigation questions">${MATERIAL_QUESTIONS.map(q=>`<button data-material-question="${q.id}" aria-pressed="false">${q.name}</button>`).join('')}</nav>
 <div class="material-question"><h4 id="material-question-title"></h4><p id="material-question-predict" class="question"></p><p id="material-question-control"></p>
 <p>Choose a record to update the plots.</p><div id="material-record-pair" class="material-record-pair"></div><p id="material-active-record" role="status"></p><p id="material-question-limit" class="note"></p></div>
 <h4>Follow the calculation</h4><ol class="material-process" aria-label="From recorded atoms to evidence limits">${['Atoms','Reservoir energy','Temperature gradient','Estimate','Limits'].map((name,i)=>`<li><button data-material-step="${i}" aria-pressed="false"><span>${i+1}</span>${name}</button></li>`).join('')}</ol>
 <p id="material-process-reading" role="status"></p><button id="material-process-inspect">Examine this evidence</button>
 <details class="material-evidence-check"><summary>Do the evidence check</summary><p>The vacancy mean exceeds the perfect-cell mean. Both records pass their local screens.</p>
 <label for="material-claim">Which conclusion follows?</label><select id="material-claim"><option value="">Choose a conclusion</option><option value="bulk">Vacancies increase bulk conductivity</option><option value="finite">Finite-cell difference. Bulk effect unverified</option><option value="none">Passed screens establish the defect effect</option></select>
 <label for="material-followup">Which follow-up would strengthen the comparison?</label><select id="material-followup"><option value="">Choose a follow-up</option><option value="blocks">Call trajectory blocks independent repeats</option><option value="controlled">Independent repeats and finite-size controls</option><option value="tune">Tune the potential to match the bulk value</option></select>
 <p id="material-evidence-feedback" role="status">Choose a conclusion and a follow-up.</p></details>
 <p id="material-engineering-boundary">The next lesson uses a conductivity range specified for this example. It does not use the selected MD estimate. First examine sampling, finite-cell size, the potential, and material conditions. Local screens do not establish a material value for an engineering design.</p>
 <p class="material-next"><a href="#thermal-tradeoff">Continue to the engineering choice</a></p>`;
 select.previousElementSibling!.insertAdjacentElement('beforebegin',guide);
 const workshop=mountMaterialWorkshop(guide);guide.querySelector('.material-question-nav')!.before(workshop);
 const get=<T extends HTMLElement>(id:string)=>guide.querySelector<T>(`#${id}`)!;
 let loading=select.disabled,step=0;
 const showSelection=()=>{
  get('material-active-record').textContent=loading?'Loading the selected record.':`Selected record: ${select.selectedOptions[0].textContent}.`;
  for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-record]'))button.setAttribute('aria-pressed',String(button.dataset.materialRecord===select.value));
  showStep(step);
 };
 const choose=(id:string)=>{
  if(loading)return;
  select.value=id;select.dispatchEvent(new view.Event('change',{bubbles:true}));showSelection();
 };
 const question=(id:string)=>{
  const q=MATERIAL_QUESTIONS.find(item=>item.id===id)!;
  get('material-question-title').textContent=q.title;get('material-question-predict').textContent=q.predict;
  get('material-question-control').textContent=q.control;get('material-question-limit').textContent=q.limit;
  get('material-record-pair').replaceChildren(...q.records.map(([value,label])=>{
   const button=doc.createElement('button');button.textContent=label;button.dataset.materialRecord=value;button.disabled=loading;
   button.addEventListener('click',()=>choose(value));return button;
  }));
  for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-question]'))button.setAttribute('aria-pressed',String(button.dataset.materialQuestion===id));
  showSelection();
 };
 for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-question]'))button.addEventListener('click',()=>question(button.dataset.materialQuestion!));
 const steps=[
  {text:'Recorded positions show the simulated atoms and periodic cell. They do not directly measure conductivity.',target:'transport-reference-atoms'},
  {text:'The reservoir temperature targets are inputs. Reservoir power is a measured response, not a fixed input. The slopes of reservoir energy against time give power. Compare energy added and removed before you use either slope.',target:'transport-energy'},
  {text:'A spatial temperature profile gives two interior gradients. Compare time windows, both heat paths, and the full average.',target:'transport-profile'},
  {text:'Periodic boundaries connect the box ends. Heat has two paths between reservoirs. The estimate uses half the reservoir power for each path: κ = power / (2A|∇T|). A is the cross-sectional area. ∇T is the interior temperature gradient.',target:'transport-diagnostic'},
  {text:'Compare the declared screens and sampling limits. A passed local screen does not qualify bulk conductivity or a defect effect.',target:'transport-verdict'},
 ];
 const showStep=(index:number)=>{
  step=index;
  const vacancy=select.value==='l12vacancy1920',exact=vacancy||select.value==='l12extended';
  get('material-process-reading').textContent=index!==0?steps[index].text:vacancy?'The atomic view shows the selected 1920 ps carbon-vacancy record. Positions do not directly measure conductivity.':exact?'The atomic view shows the selected 480 ps reference record. Positions do not directly measure conductivity.':'Snapshots are not available for every transport record. No atom trajectory is shipped for this record.';
  get<HTMLButtonElement>('material-process-inspect').disabled=loading||(index===0&&!exact);
  get('material-process-inspect').textContent=index!==0?'Examine this evidence':exact?'View selected record atoms':'No trajectory for this record';
  for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-step]'))button.setAttribute('aria-pressed',String(Number(button.dataset.materialStep)===index));
 };
 for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-step]'))button.addEventListener('click',()=>showStep(Number(button.dataset.materialStep)));
 get('material-process-inspect').addEventListener('click',()=>{
  if(loading)return;
  const targetId=step===0&&select.value==='l12vacancy1920'?'transport-vacancy-atoms':steps[step].target;
  const target=guide.ownerDocument.getElementById(targetId)!;
  if(step===0)target.click();else{
   target.setAttribute('tabindex','-1');target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'auto'});
  }
 });
 const assess=()=>{
  const claim=get<HTMLSelectElement>('material-claim').value,followup=get<HTMLSelectElement>('material-followup').value;
  const passed=materialEvidencePassed(claim,followup);
  get('material-evidence-feedback').textContent=!claim||!followup?'Choose a conclusion and a follow-up.':passed?'Evidence check passed. Keep the finite-cell observation separate from the bulk claim. Independent repeats and controlled comparisons address different uncertainties.':'Reconsider the scope. The local screens are for these records. They do not establish a bulk defect effect or independent uncertainty.';
  guide.dispatchEvent(new view.CustomEvent('antares-learning-check',{bubbles:true,detail:{id:'materials-evidence',passed}}));
 };
 get('material-claim').addEventListener('change',assess);get('material-followup').addEventListener('change',assess);
 question('steady');showStep(0);
 return {setLoading(value:boolean){loading=value;for(const button of guide.querySelectorAll<HTMLButtonElement>('[data-material-record],#material-process-inspect'))button.disabled=value;showSelection();}};
}
