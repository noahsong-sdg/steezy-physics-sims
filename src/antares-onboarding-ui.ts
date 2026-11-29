import {ANTARES_LEARNING_PATH} from './antares-learning.js';
import {antaresLesson,type AntaresComponentId} from './antares-lessons.js';
import {ONBOARDING_STAGES,FOUNDATION_CHECKS,createOnboardingState,foundationAnswer,type OnboardingStage,type FoundationCheck,type ExternalLearningCheck} from './antares-onboarding.js';

export interface OnboardingCallbacks{
 openComponent:(id:AntaresComponentId)=>void;
 openFields:()=>void;
 openMaterial:()=>void;
 openEngineering:()=>void;
}
/** Assessment state lasts for this mounted session. Exploration never grants a check. */
export function mountOnboarding(host:HTMLElement,callbacks:OnboardingCallbacks,checkpointHost?:HTMLElement){
 const state=createOnboardingState(),doc=host.ownerDocument,root=doc.createElement('section');
 root.className='onboarding-route';root.setAttribute('aria-labelledby','onboarding-title');
 root.innerHTML=`<div class="onboarding-heading"><p class="eyebrow">Your learning route</p><h2 id="onboarding-title">Explore broadly. Examine evidence. Make a choice.</h2><p>Explore any stage. Reasoning checks record practice in this session.</p></div>
 <nav class="onboarding-stages" aria-label="Learning stages">${ONBOARDING_STAGES.map((s,i)=>`<button type="button" data-route-stage="${s.id}" aria-controls="onboarding-panel"><span>0${i+1}</span>${s.title}<small data-route-status="${s.id}"></small></button>`).join('')}</nav>
 <details id="onboarding-panel" class="onboarding-panel"><summary id="onboarding-activities-title">Choose a physics activity</summary><p class="eyebrow" id="onboarding-scale"></p><h3 id="onboarding-stage-title"></h3><p id="onboarding-evidence"></p><p id="onboarding-task"></p>
 <div id="onboarding-foundations"><div class="onboarding-components" role="group" aria-label="Open an interactive component">${ANTARES_LEARNING_PATH.map(id=>`<button type="button" data-route-component="${id}">${antaresLesson(id).name}</button>`).join('')}<button type="button" id="onboarding-fields">Explore fields and particles</button></div>
 <details id="onboarding-foundation-checks"><summary>Foundation reasoning checks</summary><p>Answer each question, then do a reasoning check. Component visits do not earn these checks.</p>${FOUNDATION_CHECKS.map(check=>`<fieldset><legend>${check.question}</legend><p class="foundation-context">${check.context}</p><button type="button" data-foundation-review="${check.id}">Open model: ${antaresLesson(check.component).name}</button>${check.answers.map((answer,i)=>`<label><input type="radio" name="route-${check.id}" value="${i}"> ${answer}</label>`).join('')}<button type="button" data-foundation-check="${check.id}">Do a reasoning check</button><p id="route-feedback-${check.id}" role="status"></p></fieldset>`).join('')}</details></div>
 <button type="button" id="onboarding-open-stage" hidden></button></details><p class="onboarding-earned" id="onboarding-earned" role="status"></p>`;
 host.append(root);
 const checks=root.querySelector<HTMLDetailsElement>('#onboarding-foundation-checks')!;
 const continueButton=doc.createElement('button');continueButton.type='button';continueButton.textContent='Continue to material evidence';checks.append(continueButton);
 continueButton.addEventListener('click',()=>{state.select('materials');draw();callbacks.openMaterial();});
 if(checkpointHost){checkpointHost.classList.add('onboarding-route');checkpointHost.append(checks);}
 const get=<E extends HTMLElement>(id:string)=>(root.querySelector<E>(`#${id}`)??checks.querySelector<E>(`#${id}`))!;
 function draw(){
  const s=state.snapshot(),stage=ONBOARDING_STAGES.find(item=>item.id===s.stage)!;
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-route-stage]')){
   if(button.dataset.routeStage===s.stage)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
  }
  for(const [id,text] of Object.entries({'onboarding-scale':stage.scale,'onboarding-stage-title':stage.title,'onboarding-evidence':stage.evidence,'onboarding-task':stage.task}))get(id).textContent=text;
  const statuses={foundations:`${s.foundationCount}/3 reasoning checks`,materials:s.materials?'Evidence check passed':'Evidence check pending',engineering:s.engineering?'Decision check passed':'Decision check pending'};
  for(const item of ONBOARDING_STAGES)root.querySelector(`[data-route-status="${item.id}"]`)!.textContent=statuses[item.id];
  get('onboarding-foundations').hidden=s.stage!=='foundations';
  get('onboarding-activities-title').textContent=s.stage==='foundations'?'Choose a physics activity':s.stage==='materials'?'Plan the material investigation':'Plan the engineering choice';
  const open=get<HTMLButtonElement>('onboarding-open-stage');open.hidden=s.stage==='foundations';
  open.textContent=s.stage==='materials'?'Open the material evidence':'Open the engineering choice';
  get('onboarding-earned').textContent=`Earned checks · Foundations ${s.foundationCount}/3 · Materials ${s.materials?'passed':'pending'} · Engineering ${s.engineering?'passed':'pending'}. Visits are separate.`;
 }
 for(const button of root.querySelectorAll<HTMLButtonElement>('[data-route-stage]'))button.addEventListener('click',()=>{state.select(button.dataset.routeStage as OnboardingStage);draw();get<HTMLDetailsElement>('onboarding-panel').open=true;});
 for(const button of root.querySelectorAll<HTMLButtonElement>('[data-route-component]'))button.addEventListener('click',()=>callbacks.openComponent(button.dataset.routeComponent as AntaresComponentId));
 get('onboarding-fields').addEventListener('click',callbacks.openFields);
 get('onboarding-open-stage').addEventListener('click',()=>{if(state.snapshot().stage==='materials')callbacks.openMaterial();else callbacks.openEngineering();});
 for(const button of checks.querySelectorAll<HTMLButtonElement>('[data-foundation-review]'))button.addEventListener('click',()=>{
  const check=FOUNDATION_CHECKS.find(item=>item.id===button.dataset.foundationReview)!;callbacks.openComponent(check.component);
 });
 for(const button of checks.querySelectorAll<HTMLButtonElement>('[data-foundation-check]'))button.addEventListener('click',()=>{
  const id=button.dataset.foundationCheck as FoundationCheck,answer=checks.querySelector<HTMLInputElement>(`input[name="route-${id}"]:checked`);
  if(!answer){get(`route-feedback-${id}`).textContent='Choose an answer first.';return;}
  const result=foundationAnswer(id,Number(answer.value));state.mark(id,result.passed);
  get(`route-feedback-${id}`).textContent=`${result.passed?'Reasoning check passed.':'Review the model boundary.'} ${result.explanation}`;draw();
 });
 // Changing an answer revokes its check until the learner submits that answer.
 for(const radio of checks.querySelectorAll<HTMLInputElement>('input[type="radio"]'))radio.addEventListener('change',()=>{
  const id=radio.name.replace('route-','') as FoundationCheck;state.mark(id,false);get(`route-feedback-${id}`).textContent='Answer changed. Do the reasoning check again.';draw();
 });
 function markCheck(id:ExternalLearningCheck,passed:boolean){
  if((id!=='materials-evidence'&&id!=='engineering-decision')||typeof passed!=='boolean')return;
  state.mark(id,passed);draw();
 }
 const receive=(event:Event)=>{
  const detail=(event as CustomEvent<unknown>).detail;
  if(typeof detail!=='object'||detail===null)return;
  const value=detail as {id:ExternalLearningCheck;passed:boolean};markCheck(value.id,value.passed);
 };
 doc.addEventListener('antares-learning-check',receive);draw();
 return {markCheck,selectStage(stage:OnboardingStage){state.select(stage);draw();},destroy(){doc.removeEventListener('antares-learning-check',receive);checks.remove();root.remove();}};
}
