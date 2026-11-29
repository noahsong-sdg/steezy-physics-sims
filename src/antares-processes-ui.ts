import { antaresLesson, lessonValue, LESSON_OUTPUT, type AntaresComponentId } from './antares-lessons.js';
import { ANTARES_PROCESSES } from './antares-processes.js';
/** Apply changes to the existing component control through onApply. */
export function mountProcessLesson(host:HTMLElement,onApply:(input:number)=>void){
 let component:AntaresComponentId='core',step=0;
 let input:number=antaresLesson(component).value;
 const labels=['Mechanism','Engineering choice','Model boundary'];
 function update(value:number){
  const output=lessonValue(component,value);
  input=value;
  const status=host.querySelector<HTMLOutputElement>('[data-process-output]');
  if(status)status.textContent=`${antaresLesson(component).control}: ${value} ${antaresLesson(component).unit}. ${LESSON_OUTPUT[component]}: ${Number(output.toPrecision(4))}.`;
 }
 function render(){
  const lesson=antaresLesson(component),process=ANTARES_PROCESSES[component];
  host.innerHTML=`<section class="process-tutorial" aria-label="Component process tutorial"><h3>Follow the process</h3><p class="process-provenance">Generic physics. The component model uses assumed conditions.</p><table><thead><tr><th>What enters</th><th>What changes</th><th>What leaves</th></tr></thead><tbody><tr>${process.path.map(text=>`<td>${text}</td>`).join('')}</tr></tbody></table><div class="process-steps" role="group" aria-label="Process lesson steps">${labels.map((label,i)=>`<button type="button" data-process-step="${i}" aria-pressed="${i===step}">${i+1}. ${label}</button>`).join('')}</div><h4>${labels[step]}</h4><p data-process-reading>${process.steps[step]}</p><p><strong>Predict, then compare.</strong> ${process.prediction}</p><div class="process-cases">${process.cases.map((value,i)=>`<button type="button" data-process-case="${i}">Set ${value} ${lesson.unit}</button>`).join('')}</div><output data-process-output aria-live="polite"></output><p class="process-provenance">Process reference: <a href="${process.source}" target="_blank" rel="noopener noreferrer">${process.sourceName}</a>. This reference does not establish Antares performance.</p></section>`;
  host.querySelectorAll<HTMLButtonElement>('[data-process-step]').forEach(button=>button.addEventListener('click',()=>{step=Number(button.dataset.processStep);render();host.querySelector<HTMLButtonElement>(`[data-process-step="${step}"]`)?.focus();}));
  host.querySelectorAll<HTMLButtonElement>('[data-process-case]').forEach(button=>button.addEventListener('click',()=>{const value=process.cases[Number(button.dataset.processCase)];onApply(value);update(value);}));
  update(input);
 }
 function select(id:AntaresComponentId,value:number=antaresLesson(id).value){
  lessonValue(id,value);
  if(component!==id)step=0;
  component=id;input=value;render();
 }
 render();
 return {select,update};
}
