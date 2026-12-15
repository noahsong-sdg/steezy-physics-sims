export const PROJECT_ROUTES=[
 {id:'centrifuge',name:'Marathon plasma centrifuge',prerequisite:'Force, energy, and number fraction',lesson:'/guide.html',simulator:'/marathon.html',first:'Compare a powered run with zero current.',exit:'Explain current, torque, rotation, and composition. Compare purity with recovery.'},
 {id:'target',name:'Beam-driven fusion (IPR 14-MeV)',prerequisite:'Energy, power, and particle rate',lesson:'/tutorial-07.html',simulator:'/beam-fusion.html',first:'Follow a deuteron from the 2.45 GHz ECRIS through the 90° mass separator and 300 kV NEC column to the rotating TiT target.',exit:'Defend each subsystem choice and compare rotating TiT against stationary TiT and LiT heat flux.'},
 {id:'smes',name:'SMES energy storage',prerequisite:'Magnetic field energy and AC hysteresis loss',lesson:'/smes.html#course',simulator:'/smes.html',first:'Compare magnet, converter, cooling, and replacement costs against supercapacitors on a 20 MW load.',exit:'Explain why AC cycling losses and coil scaling dominate grid-storage trade-offs.'},
 {id:'antares',name:'Antares microreactor',prerequisite:'Heat, work, and neutron multiplication',lesson:'/antares-reactor.html',simulator:'/antares-reactor.html',first:'Explore the seven components. Follow heat across each boundary.',exit:'Close an energy account. Explain a component choice and its active constraint.'},
 {id:'materials',name:'Materials to engineering',prerequisite:'Atoms, temperature, and heat flow',lesson:'/antares-materials.html#material-investigation',simulator:'/antares-materials.html#material-investigation',first:'Compare recorded molecular dynamics results. Then test evidence for an assumed teaching case.',exit:'Separate finite-cell evidence from a material property. Defend the input conditions and uncertainty.'},
] as const;

/** Cases test the scope of existing models, not separator performance. */
export const MODEL_CASES=[
 {id:'orbit',conditions:'A narrow ion source has specified mass, charge, and perpendicular speed. Scattering is negligible over one orbit. Predict orbit radius.',model:'gyro',claim:'orbit',why:'The specified-field gyro-orbit model calculates radius. Purity also needs the source distribution and collector acceptance.'},
 {id:'equilibrium',conditions:'Ion species share a specified rotation rate. Temperatures and central composition are given. Predict equilibrium radial composition.',model:'centrifuge',claim:'profile',why:'The equilibrium model predicts a conditional radial profile. It does not predict relaxation time or continuous product flow.'},
 {id:'pulse',conditions:'A finite ion pulse occupies a specified double-well potential. Local binary Coulomb collisions redistribute it. Examine escape and conservation.',model:'doublewell-dynamics',claim:'pulse',why:'The kinetic double-well model includes finite-pulse motion and local collisions. A static effective potential does not determine occupied populations.'},
 {id:'unsupported',conditions:'A proposed factory needs guaranteed continuous throughput and product purity. Only a specified-field orbit plot is available.',model:'none',claim:'missing',why:'None of these models qualifies that factory claim. Source, extraction, sustained operation, collection, and validation evidence are missing.'},
] as const;
export function checkModelCase(id:string,model:string,claim:string){
 const item=MODEL_CASES.find(value=>value.id===id);
 if(!item)throw new RangeError('Unknown model-selection case.');
 return {passed:model===item.model&&claim===item.claim,explanation:item.why};
}

export function mountProjectPractice(host:HTMLElement){
 const doc=host.ownerDocument;
 host.innerHTML=`<h2>Choose the model before the result</h2><p>Collisionality describes how often collisions affect the motion of interest.</p><p>Read the conditions. Predict the useful output before opening a simulator.</p>
 <label>Practice case <select data-model-case>${MODEL_CASES.map((item,i)=>`<option value="${item.id}">Case ${i+1}</option>`).join('')}</select></label>
 <p data-model-conditions></p><form data-model-form>
 <label>Model <select name="model" required><option value="">Choose a model</option><option value="gyro">Specified-field gyro orbit</option><option value="centrifuge">Rotating equilibrium</option><option value="doublewell-dynamics">Collisional double-well pulse</option><option value="none">No available model supports the requested claim</option></select></label>
 <label>Supported output <select name="claim" required><option value="">Choose an output</option><option value="orbit">Conditional orbit radius</option><option value="profile">Conditional radial composition</option><option value="pulse">Finite-pulse transport and conservation</option><option value="missing">The requested performance remains unsupported</option></select></label>
 <button type="submit">Check the model choice</button><p data-model-feedback role="status"></p></form>
 <p><a href="/how-it-works.html" target="_top">Read the model methods</a></p>
 <details><summary>Write a decision record for independent review</summary><p>A decision record states the chosen option, its reason, and the evidence still needed.</p><p>These notes are not graded. A completed form does not establish engineering competence.</p>
 <label>System or component <input data-decision="object"></label><label>Prediction and observed result <textarea data-decision="prediction"></textarea></label>
 <label>Chosen option and competing option <textarea data-decision="choice"></textarea></label><label>Active constraint and failure consequence <textarea data-decision="constraint"></textarea></label>
 <label>Evidence, units, assumptions, and uncertainty <textarea data-decision="evidence"></textarea></label><label>Model limit and next measurement <textarea data-decision="limit"></textarea></label>
 <button type="button" data-decision-export>Download this decision record</button><p data-decision-status role="status"></p>
 <p>Ask an independent reviewer to check the mechanism, balance, constraint, and evidence against an unfamiliar case.</p></details>`;
 const get=<T extends HTMLElement>(selector:string)=>host.querySelector<T>(selector)!;
 const select=get<HTMLSelectElement>('[data-model-case]'),form=get<HTMLFormElement>('[data-model-form]');
 const clear=()=>{get('[data-model-feedback]').textContent='';};
 const change=()=>{form.reset();get('[data-model-conditions]').textContent=MODEL_CASES.find(item=>item.id===select.value)!.conditions;clear();};
 select.addEventListener('change',change);form.addEventListener('change',clear);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const result=checkModelCase(select.value,get<HTMLSelectElement>('[name=model]').value,get<HTMLSelectElement>('[name=claim]').value);
  get('[data-model-feedback]').textContent=`${result.passed?'The choices agree with the declared conditions.':'Review the required output and model boundary.'} ${result.explanation} This is practice, not a competence assessment.`;
 });
 get('[data-decision-export]').addEventListener('click',()=>{
  const fields=[...host.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('[data-decision]')];
  const text='# Engineering decision record\n\nStatus: unreviewed learner notes\n\n'+fields.map(field=>`${field.parentElement!.firstChild!.textContent}\n${field.value.trim()||'[Not supplied]'}\n`).join('\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),link=doc.createElement('a');
  link.href=url;link.download='engineering-decision.txt';doc.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
  get('[data-decision-status]').textContent='Decision record downloaded as unreviewed notes.';
 });change();
}
