import {COURSE_EDITION,COURSE_KEY,evidence,lessons,reviewPrompts,restoreState,lessonPass,calculationPass} from './marathon-course.js';

export function setupMarathonCourse(host:HTMLElement){
 const doc=host.ownerDocument,win=doc.defaultView!;
 const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',parent?:HTMLElement)=>{const n=doc.createElement(tag);n.textContent=text;parent?.append(n);return n;};
 const link=(text:string,href:string,parent:HTMLElement)=>{const a=el('a',text,parent);a.href=href;return a;};
 let saved:string|null=null,storage=true;
 try{saved=win.localStorage.getItem(COURSE_KEY);}catch{storage=false;}
 const restored=restoreState(saved);let state=restored.state;
 el('h1','Understand Marathon’s work',host);
 el('p','Study the systems, derive reduced equations, and test your predictions. Then assess a claim against its evidence.',host);
 el('p','Allow about two to four hours, plus simulator experiments. You can open any lesson. Saved answers stay in this browser.',host);
 el('p','This course teaches public architecture and conditional physics. It does not establish private design details or measured device performance.',host);
 const map=el('details','',host);el('summary','System map: inputs, outputs, and missing evidence',map);
 const table=el('table','',map);el('caption','Public architecture and model boundaries',table);
 const head=el('tr','',el('thead','',table));for(const name of ['System','Input → output','Evidence still needed'])el('th',name,head).scope='col';
 const body=el('tbody','',table);
 for(const row of [
  ['Centrifuge','Mixed feed and drive power → separated streams','Product assay, flow, power, lifetime, and actual extraction geometry'],
  ['Fuel processing','Unburned fuel and impurities → fuel for injection','Recovery, residence time, losses, and held inventory'],
  ['Beam target','Charged beam and tritium → neutrons, heat, and changed material','Delivered energy profile, target state, coolant geometry, and measurements'],
  ['Blanket','Fusion neutrons and lithium → heat, tritium, and other products','Matched transport, extraction, material response, and full fuel balance'],
  ['Power plant','Heat and internal electric loads → net electric output','Actual power cycle, parasitic loads, availability, and integrated operation'],
 ]){const tr=el('tr','',body);for(const cell of row)el('td',cell,tr);}
 const status=el('p',restored.message,host);status.setAttribute('role','status');
 const progress=el('p','',host);progress.setAttribute('aria-live','polite');
 const nav=el('nav','',host);nav.setAttribute('aria-label','Course contents');
 el('h2','Course contents',nav);
 const list=el('ol','',nav),links:HTMLAnchorElement[]=[];
 for(const l of lessons)links.push(link(l.title,`#${l.id}`,el('li','',list)));
 links.push(link('11. Design review and evidence notebook','#review',el('li','',list)));
 const article=el('article','',host);article.tabIndex=-1;
 const toolbar=el('div','',host);toolbar.className='course-toolbar';
 const exportButton=el('button','Export answers and review notes',toolbar);exportButton.type='button';
 const reset=el('button','Clear saved course answers',toolbar);reset.type='button';
 function update(){progress.textContent=`${lessons.filter(l=>lessonPass(l,state)).length} of ${lessons.length} lesson checks passed. These checks do not certify deep understanding. Complete the design review separately.`;}
 function save(){
  try{win.localStorage.setItem(COURSE_KEY,JSON.stringify(state));}catch{storage=false;}
  if(!storage)status.textContent='Browser storage is unavailable. Export your answers before closing this page.';
  update();
 }
 function render(focus=false){
  const id=win.location.hash.slice(1),index=lessons.findIndex(l=>l.id===id),review=id==='review';
  const l=lessons[index<0?0:index];article.replaceChildren();
  for(const a of links){const current=a.hash===(review?'#review':`#${l.id}`);if(current)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');}
  if(review){
   el('h2','11. Conduct a design review',article);
   el('p','Write your answers before opening each review guide. Use a source section and a stated model limit.',article);
   el('p','These answers need human review. A stored note is not a passed assessment.',article);
   for(const p of reviewPrompts){
    const section=el('section','',article),label=el('label',p.prompt,section);label.htmlFor=`review-${p.id}`;
    const input=el('textarea','',section);input.id=label.htmlFor;input.rows=5;input.maxLength=10000;input.value=state.notes[p.id]??'';
    input.addEventListener('input',()=>{state.notes[p.id]=input.value;save();});
    const details=el('details','',section);el('summary','Review guide',details);el('p',p.rubric,details);
   }
   el('h3','Test your understanding with another person',article);
   el('p','Explain one result without the app. Ask the reviewer to change an assumption. Predict the effect before calculating it.',article);
   el('p','Record disagreements and missing evidence. Repeat a lesson when you cannot explain the result or its limits.',article);
  }else{
   el('h2',l.title,article);el('p',`Goal: ${l.goal}`,article);el('p',l.role,article);
   el('h3','Derive the model',article);const steps=el('ol','',article);for(const step of l.steps)el('li',step,steps);
   el('p',l.symbols,article);el('h3','Work through an example',article);el('p',l.example,article);
   const form=el('form','',article),fieldset=el('fieldset','',form);el('legend','Predict before checking',fieldset);el('p',l.prediction.prompt,fieldset);
   const answer=state.answers[l.id];
   // Rotate the displayed choices without changing their stored identities.
   for(let offset=0;offset<l.prediction.options.length;offset++){
    const i=(offset+Math.max(index,0))%l.prediction.options.length,label=el('label','',fieldset),radio=el('input','',label);
    radio.type='radio';radio.name='prediction';radio.value=String(i);radio.required=true;radio.checked=answer?.choice===i;
    label.append(doc.createTextNode(l.prediction.options[i]));
   }
   const calcLabel=el('label',`${l.calculation.prompt} Answer in ${l.calculation.unit}.`,form);calcLabel.htmlFor='course-number';
   const number=el('input','',form);number.id='course-number';number.type='number';number.step='any';number.required=true;number.value=answer?.value??'';
   const check=el('button','Check prediction and calculation',form);check.type='submit';
   const feedback=el('div','',form);feedback.setAttribute('role','status');
   function explain(){
    feedback.replaceChildren();const a=state.answers[l.id];
    el('p',a?.choice===l.prediction.answer?'Prediction passed.':'Review your prediction.',feedback);
    el('p',l.prediction.why,feedback);
    el('p',calculationPass(l,a?.value)?'Calculation passed.':'Review the units and calculation.',feedback);
    el('p',l.calculation.why,feedback);
   }
   if(answer)explain();
   form.addEventListener('submit',event=>{event.preventDefault();const checked=form.querySelector<HTMLInputElement>('input[name="prediction"]:checked');
    if(!checked)return;state.answers[l.id]={choice:Number(checked.value),value:number.value};save();explain();});
   el('h3','Test the idea in the app',article);link(l.lab.title,l.lab.href,article).target='_blank';
   const lab=el('ol','',article);for(const step of l.lab.steps)el('li',step,lab);
   el('p','Record what changed, what stayed fixed, and what the model cannot establish in the final review notebook.',article);
   el('h3','Evidence and limits',article);el('p',l.limit,article);
   for(const key of l.sources){const s=evidence[key],section=el('section','',article);section.className='course-source';
    const a=link(s.title,s.url,section);a.target='_blank';a.rel='noopener';
    el('p',`${s.kind} · ${s.location} · Checked 28 November 2026.`,section);el('p',s.supports,section);el('p',s.limit,section);
   }
   const next=lessons[(index<0?0:index)+1];link(next?`Next: ${next.title}`:'Next: design review',next?`#${next.id}`:'#review',article);
  }
  update();if(focus)article.focus();
 }
 exportButton.addEventListener('click',()=>{
  const report={...state,exportedUTC:new Date().toISOString(),lessonChecks:lessons.map(l=>({id:l.id,passed:lessonPass(l,state)})),
   scope:'Self-study answers and notes. No independent learning assessment or device validation.',sources:evidence};
  const url=win.URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const a=link('Download course notes',url,toolbar);a.download='marathon-course-notes.json';a.click();a.remove();win.URL.revokeObjectURL(url);
 });
 reset.addEventListener('click',()=>{state=restoreState(null).state;save();status.textContent=storage?'Course answers cleared.':'';render();});
 win.addEventListener('hashchange',()=>render(true));render();
 if(!storage)status.textContent='Browser storage is unavailable. Export your answers before closing this page.';
 return {getState:()=>state,edition:COURSE_EDITION};
}
if(typeof document!=='undefined'){const host=document.getElementById('marathon-course');if(host)setupMarathonCourse(host);}
