export const STUDY_MACHINES = [
  { id: 'centrifuge', name: 'Marathon Plasma Centrifuge', href: '/marathon.html' },
  { id: 'source', name: 'Marathon D-T Beam Target', href: '/marathon.html?machine=source' },
  { id: 'smes', name: 'SMES Energy Storage', href: '/smes.html' },
  { id: 'xlight', name: 'xLight EUV FEL', href: '/xlight.html' },
  { id: 'antares', name: 'Antares Microreactor', href: '/antares.html' },
] as const;
// Retain legacy caller IDs while the public collection exposes only active works.
export type StudyMachine = typeof STUDY_MACHINES[number]['id'] | 'blanket' | 'laurelin' | '1' | '3' | '4';

/** Each destination keeps its simulation and reading in the same workspace. */
export function mountMachineNavigation(host: HTMLElement, current: StudyMachine | '', onSelect?: (id: StudyMachine) => void) {
  const doc = host.ownerDocument;
  const collection = doc.createElement('a');
  collection.href = '/';
  collection.textContent = 'Collection';
  const label = doc.createElement('label');
  label.textContent = 'Machine ';
  const select = doc.createElement('select');
  select.setAttribute('aria-label', 'Select a machine');
  select.className = 'machine-selector';
  if (!current) {
    const option = doc.createElement('option');
    option.value = '';
    option.textContent = 'Select a machine';
    option.disabled = true;
    select.append(option);
  }
  for (const machine of STUDY_MACHINES) {
    const option = doc.createElement('option');
    option.value = machine.id;
    option.textContent = machine.name;
    select.append(option);
  }
  select.value = current;
  label.append(select);
  host.append(collection, label);
  select.addEventListener('change', () => {
    const machine = STUDY_MACHINES.find(item => item.id === select.value);
    if (!machine) return;
    if (onSelect) onSelect(machine.id);
    else doc.defaultView!.location.assign(machine.href);
  });
  return { select(id: StudyMachine) { select.value = id; } };
}
