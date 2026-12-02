import {
  antaresLesson,
  lessonValue,
  LESSON_OUTPUT,
  type AntaresComponentId,
} from './antares-lessons.js';
import { ANTARES_PROCESSES } from './antares-processes.js';
import { mountComponentDecision, mountPlantAccount } from './antares-engineering-practice.js';
/** Apply changes to the existing component control through onApply. */
export function mountProcessLesson(host: HTMLElement, onApply: (input: number) => void) {
  const content = host.ownerDocument.createElement('div'),
    account = host.ownerDocument.createElement('section');
  host.append(content, account);
  host = content;
  mountPlantAccount(account);
  let component: AntaresComponentId = 'core',
    step = 0;
  let input: number = antaresLesson(component).value;
  const tried = new Set<number>();
  const labels = ['Mechanism', 'Engineering choice', 'Model boundary'];
  function update(value: number) {
    const output = lessonValue(component, value);
    input = value;
    const process = ANTARES_PROCESSES[component];
    const index = process.cases.indexOf(value);
    if (index !== -1) tried.add(index);
    for (const button of host.querySelectorAll<HTMLButtonElement>('[data-process-case]'))
      button.setAttribute('aria-pressed', String(Number(button.dataset.processCase) === index));
    host.querySelector<HTMLElement>('[data-process-pair]')!.hidden = tried.size !== 2;
    host.querySelector<HTMLElement>('[data-process-pair-hint]')!.hidden = tried.size === 2;
    const status = host.querySelector<HTMLOutputElement>('[data-process-output]');
    if (status)
      status.textContent = `${antaresLesson(component).control}: ${value} ${antaresLesson(component).unit}. ${LESSON_OUTPUT[component]}: ${Number(output.toPrecision(4))}.`;
    const boundary = host.querySelector<HTMLElement>('[data-process-boundary-value]');
    if (boundary)
      boundary.textContent = `${LESSON_OUTPUT[component]}: ${Number(output.toPrecision(4))}`;
  }
  function render() {
    const lesson = antaresLesson(component),
      process = ANTARES_PROCESSES[component];
    host.innerHTML = `<section class="process-tutorial" aria-label="Component process tutorial"><h3>Explain how this component works</h3><p class="process-provenance">These examples use values for learning. Each component experiment operates independently. Its result does not set the inputs of another component.</p><table><thead><tr><th>What enters</th><th>What changes</th><th>What leaves</th></tr></thead><tbody><tr>${process.path.map((text) => `<td>${text}</td>`).join('')}</tr></tbody></table><div class="process-steps" role="group" aria-label="Process lesson steps">${labels.map((label, i) => `<button type="button" data-process-step="${i}" aria-pressed="${i === step}">${i + 1}. ${label}</button>`).join('')}</div><h4>${labels[step]}</h4><p data-process-reading>${process.steps[step]}</p><p><strong>Predict, then compare.</strong> ${process.prediction}</p><div class="process-cases">${process.cases.map((value, i) => `<button type="button" data-process-case="${i}">Set ${value} ${lesson.unit}</button>`).join('')}</div><output data-process-output aria-live="polite"></output><div data-process-pair hidden aria-live="polite"><h4>Compare the two cases</h4><table><thead><tr><th>${lesson.control} / ${lesson.unit || 'dimensionless'}</th><th>${LESSON_OUTPUT[component]}</th></tr></thead><tbody>${process.cases.map((value) => `<tr><td>${value}</td><td>${Number(lessonValue(component, value).toPrecision(4))}</td></tr>`).join('')}</tbody></table><p>${process.comparison}</p><p class="process-provenance">These two cases stay the same when you change the current input. They use the same input conditions and equation.</p></div><p data-process-pair-hint>Set both cases to examine their results together.</p><p class="process-provenance">Process reference: <a href="${process.source}" target="_blank" rel="noopener noreferrer">${process.sourceName}</a>. This reference does not establish Antares performance.</p></section>`;
    const boundary = host.ownerDocument.createElement('div');
    boundary.className = 'process-boundary';
    boundary.innerHTML = `<h4>Locate the calculated quantity</h4><p>${process.path[0]} → ${process.path[1]} → ${process.path[2]}</p><output data-process-boundary-value></output><p class="process-provenance">This annotation identifies the lesson quantity. It is not a calculated 3D field, temperature map, dose, or drum angle.</p>`;
    host.querySelector('.process-tutorial')!.append(boundary);
    const decision = host.ownerDocument.createElement('div');
    host.querySelector('.process-tutorial')!.append(decision);
    mountComponentDecision(decision, component, (value) => {
      onApply(value);
      update(value);
    });
    if (component === 'core' || component === 'drums') {
      const nuclear = host.ownerDocument.createElement('details');
      nuclear.innerHTML =
        '<summary>Separate neutron response from heat removal</summary><p>Moderation slows neutrons through collisions. Graphite can act as a moderator. Moderation and neutron absorption are different processes.</p><p>Most fission neutrons are prompt. Some arise later from radioactive precursors. Delayed neutrons affect the time response.</p><p>Temperature changes can alter neutron multiplication. This is temperature feedback. Its sign and strength depend on materials and reactor conditions.</p><p>After the chain reaction decreases, hot materials still contain stored thermal energy. Radioactive fission products also continue to generate decay heat.</p><p>Heat removal must address both stored energy and continuing generation. A multiplication factor below one does not specify their removal rate.</p><p class="process-provenance">Generic mechanisms, not an Antares shutdown procedure. <a href="https://nucleus.iaea.org/sites/graphiteknowledgebase/wiki/Guide_to_Graphite/Fundamentals%20of%20Nuclear%20Power.aspx">IAEA: moderation and fission-product decay</a>. <a href="https://www.energy.gov/documents/doe-hdbk-1019-93vol2">DOE: feedback and reactor response</a>.</p>';
      host.querySelector('.process-tutorial')!.append(nuclear);
    }
    host.querySelectorAll<HTMLButtonElement>('[data-process-step]').forEach((button) =>
      button.addEventListener('click', () => {
        step = Number(button.dataset.processStep);
        render();
        host.querySelector<HTMLButtonElement>(`[data-process-step="${step}"]`)?.focus();
      }),
    );
    host.querySelectorAll<HTMLButtonElement>('[data-process-case]').forEach((button) =>
      button.addEventListener('click', () => {
        const value = process.cases[Number(button.dataset.processCase)];
        onApply(value);
        update(value);
      }),
    );
    update(input);
  }
  function select(id: AntaresComponentId, value: number = antaresLesson(id).value) {
    lessonValue(id, value);
    if (component !== id) {
      step = 0;
      tried.clear();
    }
    component = id;
    input = value;
    render();
  }
  render();
  return { select, update };
}
