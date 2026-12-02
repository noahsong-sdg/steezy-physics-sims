export const ONBOARDING_STAGES = [
  {
    id: 'foundations',
    title: 'Follow the system',
    scale: 'Assembly → heat and work → particle fields',
    evidence:
      'Public reactor architecture and a separate accelerator program. Generic equations. Illustrative geometry.',
    task: 'Explore seven reactor components and the separate field lessons. Then give an energy balance and two model limits.',
  },
  {
    id: 'materials',
    title: 'Question the material evidence',
    scale: 'TRISO coating → atomic cell → material property',
    evidence: 'Recorded simulations and source measurements have different methods and scales.',
    task: 'Examine the material records. Decide which conclusions their evidence supports.',
  },
  {
    id: 'engineering',
    title: 'Defend an engineering choice',
    scale: 'Material property → temperature margin → work',
    evidence: 'An assumed thermal path tests a decision. It does not predict Antares performance.',
    task: 'Compare two choices. Give the benefit, the constraint, and the model boundary.',
  },
] as const;
export type OnboardingStage = (typeof ONBOARDING_STAGES)[number]['id'];
export type ExternalLearningCheck = 'materials-evidence' | 'engineering-decision';
export const FOUNDATION_CHECKS = [
  {
    id: 'energy',
    component: 'cycle',
    context:
      'Heat is energy transfer because of a temperature difference. Work is energy transfer through a force and motion. Power measures energy transfer per second.',
    correct: 0,
    question:
      'An ideal engine receives 50 kW and supplies 20 kW of work. What must its cooler remove?',
    answers: [
      '30 kW: heat input equals work plus rejected heat.',
      '50 kW: work does not change the heat balance.',
      '0 kW: an ideal engine converts all heat into work.',
    ],
    explanation:
      'The cooler removes 30 kW. Ideal does not mean complete heat conversion. The energy balance is 50 = 20 + 30 kW.',
  },
  {
    id: 'shield',
    component: 'shield',
    context:
      'The uncollided fraction is a ratio: particles that go across without a collision divided by particles directed at the shield. Absorbed dose is radiation energy absorbed per unit mass. Scattered particles can still deposit energy.',
    correct: 1,
    question:
      'A thicker shield reduces the calculated uncollided fraction. What conclusion follows?',
    answers: [
      'The calculated fraction proves the outside dose is safe.',
      'That fraction falls. Dose still needs scattering, streaming, and energy information.',
      'Shield attenuation specifies the drum angle needed for criticality.',
    ],
    explanation:
      'The attenuation model tracks uncollided particles. It does not calculate dose or control-drum reactivity.',
  },
  {
    id: 'reactivity',
    component: 'drums',
    context:
      'A fission can release neutrons that cause later fissions. In this model, one generation produces the next. k is the next neutron population divided by the current population.',
    correct: 2,
    question: 'The generation model uses k of more than one. What can it establish?',
    answers: [
      'It establishes the reactor startup time in seconds.',
      'It determines a physical control-drum angle.',
      'Population grows per generation. Elapsed response time remains unspecified.',
    ],
    explanation:
      'k sets multiplication per generation. This model omits generation timing, delayed neutrons, feedback, and the drum-angle relation.',
  },
] as const;
export type FoundationCheck = (typeof FOUNDATION_CHECKS)[number]['id'];
export function foundationAnswer(id: FoundationCheck, answer: number) {
  const check = FOUNDATION_CHECKS.find((item) => item.id === id);
  if (!check || !Number.isInteger(answer) || answer < 0 || answer >= check.answers.length)
    throw new RangeError('Unknown foundation answer.');
  return { passed: answer === check.correct, explanation: check.explanation };
}
export function createOnboardingState() {
  let stage: OnboardingStage = 'foundations';
  const passed = new Set<FoundationCheck | ExternalLearningCheck>();
  return {
    select(next: OnboardingStage) {
      if (!ONBOARDING_STAGES.some((item) => item.id === next))
        throw new RangeError('Unknown stage.');
      stage = next;
    },
    mark(id: FoundationCheck | ExternalLearningCheck, value: boolean) {
      if (value) passed.add(id);
      else passed.delete(id);
    },
    snapshot() {
      return {
        stage,
        foundationCount: FOUNDATION_CHECKS.filter((item) => passed.has(item.id)).length,
        materials: passed.has('materials-evidence'),
        engineering: passed.has('engineering-decision'),
      };
    },
  };
}
