import { ANTARES_LEARNING_PATH } from './antares-learning.js';
import { antaresLesson, type AntaresComponentId } from './antares-lessons.js';
import {
  FOUNDATION_CHECKS,
  createOnboardingState,
  foundationAnswer,
  type FoundationCheck,
  type ExternalLearningCheck,
} from './antares-onboarding.js';

export interface OnboardingCallbacks {
  openComponent: (id: AntaresComponentId) => void;
  openFields: () => void;
  openMaterial: () => void;
  openEngineering: () => void;
}
/** Assessment state lasts for this mounted session. Exploration never grants a check. */
export function mountOnboarding(
  host: HTMLElement,
  callbacks: OnboardingCallbacks,
  checkpointHost?: HTMLElement,
) {
  const state = createOnboardingState(),
    doc = host.ownerDocument,
    root = doc.createElement('section');
  root.className = 'onboarding-route';
  root.setAttribute('aria-label', 'Lesson sequence');
  const steps = [...ANTARES_LEARNING_PATH, 'fields', 'checks', 'materials', 'engineering'] as const;
  let position = 0;
  root.innerHTML = `<nav class="onboarding-controls" aria-label="Lesson sequence"><button type="button" id="onboarding-back">Back</button><p id="onboarding-current" aria-live="polite"></p><button type="button" id="onboarding-next">Continue</button></nav>
 <details id="onboarding-foundation-checks"><summary>Foundation reasoning checks</summary><p>Answer each question, then do a reasoning check. Component visits do not earn these checks.</p>${FOUNDATION_CHECKS.map((check) => `<fieldset><legend>${check.question}</legend><p class="foundation-context">${check.context}</p><button type="button" data-foundation-review="${check.id}">Open model: ${antaresLesson(check.component).name}</button>${check.answers.map((answer, i) => `<label><input type="radio" name="route-${check.id}" value="${i}"> ${answer}</label>`).join('')}<button type="button" data-foundation-check="${check.id}">Do a reasoning check</button><p id="route-feedback-${check.id}" role="status"></p></fieldset>`).join('')}</details><p class="onboarding-earned" id="onboarding-earned" role="status"></p>`;
  host.append(root);
  const checks = root.querySelector<HTMLDetailsElement>('#onboarding-foundation-checks')!;
  const continueButton = doc.createElement('button');
  continueButton.type = 'button';
  continueButton.textContent = 'Continue to material evidence';
  checks.append(continueButton);
  continueButton.addEventListener('click', () => go(steps.indexOf('materials')));
  if (checkpointHost) {
    checkpointHost.classList.add('onboarding-route');
    checkpointHost.append(checks);
  }
  const get = <E extends HTMLElement>(id: string) =>
    (root.querySelector<E>(`#${id}`) ?? checks.querySelector<E>(`#${id}`))!;
  function draw() {
    const s = state.snapshot(),
      step = steps[position];
    const title =
      step === 'fields'
        ? 'Fields and particles'
        : step === 'checks'
          ? 'Foundation reasoning checks'
          : step === 'materials'
            ? 'Material evidence'
            : step === 'engineering'
              ? 'Engineering choice'
              : antaresLesson(step).name;
    get('onboarding-current').textContent = `${position + 1} / ${steps.length} · ${title}`;
    get<HTMLButtonElement>('onboarding-back').disabled = position === 0;
    get<HTMLButtonElement>('onboarding-next').disabled = position === steps.length - 1;
    get('onboarding-earned').textContent =
      `Reasoning checks · Foundations ${s.foundationCount}/3 · Materials ${s.materials ? 'passed' : 'pending'} · Engineering ${s.engineering ? 'passed' : 'pending'}.`;
  }
  function go(index: number) {
    position = index;
    const step = steps[position];
    state.select(
      step === 'materials' ? 'materials' : step === 'engineering' ? 'engineering' : 'foundations',
    );
    draw();
    if (step === 'fields') callbacks.openFields();
    else if (step === 'checks') {
      checks.open = true;
      checks.scrollIntoView?.({ block: 'start' });
      checks.querySelector('summary')!.focus();
    } else if (step === 'materials') callbacks.openMaterial();
    else if (step === 'engineering') callbacks.openEngineering();
    else callbacks.openComponent(step);
  }
  get('onboarding-back').addEventListener('click', () => {
    if (position > 0) go(position - 1);
  });
  get('onboarding-next').addEventListener('click', () => {
    if (position < steps.length - 1) go(position + 1);
  });
  for (const button of checks.querySelectorAll<HTMLButtonElement>('[data-foundation-review]'))
    button.addEventListener('click', () => {
      const check = FOUNDATION_CHECKS.find((item) => item.id === button.dataset.foundationReview)!;
      callbacks.openComponent(check.component);
    });
  for (const button of checks.querySelectorAll<HTMLButtonElement>('[data-foundation-check]'))
    button.addEventListener('click', () => {
      const id = button.dataset.foundationCheck as FoundationCheck,
        answer = checks.querySelector<HTMLInputElement>(`input[name="route-${id}"]:checked`);
      if (!answer) {
        get(`route-feedback-${id}`).textContent = 'Choose an answer first.';
        return;
      }
      const result = foundationAnswer(id, Number(answer.value));
      state.mark(id, result.passed);
      get(`route-feedback-${id}`).textContent =
        `${result.passed ? 'Reasoning check passed.' : 'Review the model boundary.'} ${result.explanation}`;
      draw();
    });
  // Changing an answer revokes its check until the learner submits that answer.
  for (const radio of checks.querySelectorAll<HTMLInputElement>('input[type="radio"]'))
    radio.addEventListener('change', () => {
      const id = radio.name.replace('route-', '') as FoundationCheck;
      state.mark(id, false);
      get(`route-feedback-${id}`).textContent = 'Answer changed. Do the reasoning check again.';
      draw();
    });
  function markCheck(id: ExternalLearningCheck, passed: boolean) {
    if (
      (id !== 'materials-evidence' && id !== 'engineering-decision') ||
      typeof passed !== 'boolean'
    )
      return;
    state.mark(id, passed);
    draw();
  }
  const receive = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (typeof detail !== 'object' || detail === null) return;
    const value = detail as { id: ExternalLearningCheck; passed: boolean };
    markCheck(value.id, value.passed);
  };
  doc.addEventListener('antares-learning-check', receive);
  draw();
  return {
    markCheck,
    selectStep(step: (typeof steps)[number]) {
      position = steps.indexOf(step);
      state.select(
        step === 'materials' ? 'materials' : step === 'engineering' ? 'engineering' : 'foundations',
      );
      draw();
    },
    destroy() {
      doc.removeEventListener('antares-learning-check', receive);
      checks.remove();
      root.remove();
    },
  };
}
