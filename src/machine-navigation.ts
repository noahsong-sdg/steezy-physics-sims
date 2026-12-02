export const STUDY_MACHINES = [
  { id: 'centrifuge', name: 'Marathon centrifuge', href: '/?level=2' },
  { id: 'source', name: 'Marathon beam reactor', href: '/?level=2&machine=source' },
  { id: 'antares', name: 'Antares reactor (WIP)', href: '/antares.html' },
  { id: 'blanket', name: 'Fusion plant reference', href: '/?level=2&machine=blanket' },
  { id: 'laurelin', name: 'Laurelin compression study (WIP)', href: '/laurelin.html' },
  { id: 'smes', name: 'SMES storage (WIP)', href: '/smes.html' },
  { id: '1', name: 'Single-particle mass filter', href: '/?level=1' },
  { id: '3', name: 'Separation model comparisons', href: '/?level=3' },
  { id: '4', name: 'Numerical research records', href: '/?level=4' },
] as const;
export type StudyMachine = (typeof STUDY_MACHINES)[number]['id'];
/** Each destination keeps its simulation and reading in the same workspace. */
export function mountMachineNavigation(
  host: HTMLElement,
  current: StudyMachine | '',
  onSelect?: (id: StudyMachine) => void,
) {
  const doc = host.ownerDocument,
    label = doc.createElement('label'),
    select = doc.createElement('select');
  if (!current) {
    const option = doc.createElement('option');
    option.value = '';
    option.textContent = 'Select a machine';
    option.disabled = true;
    select.append(option);
  }
  label.textContent = 'Machine ';
  select.setAttribute('aria-label', 'Select a machine');
  select.className = 'machine-selector';
  for (const machine of STUDY_MACHINES) {
    const option = doc.createElement('option');
    option.value = machine.id;
    option.textContent = machine.name;
    option.hidden = STUDY_MACHINES.indexOf(machine) > 2 && machine.id !== current;
    select.append(option);
  }
  select.value = current;
  label.append(select);
  host.append(label);
  const studies = doc.createElement('a');
  studies.href = '/studies.html';
  studies.textContent = 'Supporting studies';
  host.append(studies);
  select.addEventListener('change', () => {
    const machine = STUDY_MACHINES.find((item) => item.id === select.value)!;
    if (onSelect) onSelect(machine.id);
    else doc.defaultView!.location.assign(machine.href);
  });
  return {
    select(id: StudyMachine) {
      for (const option of [...select.options])
        option.hidden =
          Boolean(option.value) &&
          option.value !== id &&
          !STUDY_MACHINES.slice(0, 3).some((machine) => machine.id === option.value);
      select.value = id;
    },
  };
}
