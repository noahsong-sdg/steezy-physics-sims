import type { AntaresComponentId } from './antares-lessons.js';

export const SYSTEM_MAP_STAGES = [
  {
    id: 'core',
    title: '1 / Release heat',
    moves:
      'Fuel stays in the core. Fission releases energy in the fuel. Heat moves through the fuel coatings and graphite.',
    boundary:
      'Heat passes from solid material into the heat pipes. Fuel does not circulate with sodium or nitrogen.',
    choice:
      'Heat must leave the fuel while material temperatures stay within their limits. Better heat conduction decreases the temperature difference necessary for a given heat flow.',
    regions: ['core'],
    routes: ['source'],
  },
  {
    id: 'pipes',
    title: '2 / Transfer heat with sodium',
    moves:
      'Sodium evaporates at the hot end. Vapor moves to the colder end and condenses. Liquid returns inside the heat pipe.',
    boundary: 'Heat passes through the primary exchanger wall. Sodium and nitrogen do not mix.',
    choice:
      'The return path must supply liquid to the hot end. A vapor-flow calculation alone does not establish capillary, boiling, or startup limits.',
    regions: ['pipes', 'heater'],
    routes: ['source'],
  },
  {
    id: 'exchanger',
    title: '3 / Heat the nitrogen',
    moves:
      'Nitrogen passes through the heater in a closed loop. It receives heat through the exchanger wall.',
    boundary: 'Heat crosses the wall. The two fluids stay in their separate circuits.',
    choice:
      'A temperature difference is necessary to transfer heat through thermal resistance. More heat-transfer area can help, but pressure loss, size, and material limits also matter.',
    regions: ['heater'],
    routes: ['source', 'gas-in', 'gas-hot'],
  },
  {
    id: 'cycle',
    title: '4 / Keep the gas loop running',
    moves:
      'The compressor increases gas pressure. The heater adds heat. The turbine expands the gas and supplies work. The cooler removes heat before compression.',
    boundary:
      'Nitrogen stays in the loop. Heat enters at the heater and leaves at the cooler. Shaft work supplies the compressor and generator.',
    choice:
      'A recuperator transfers heat from turbine-outlet gas to compressor-outlet gas when the first stream is hotter. Its separate passages do not mix the streams. Heat recovery can decrease necessary heater input, but adds equipment and pressure loss.',
    regions: ['compressor', 'cold', 'heater', 'turbine', 'hot', 'cooler'],
    routes: ['gas-in', 'gas-hot', 'gas-return', 'gas-cold', 'return', 'recovery', 'work', 'reject'],
  },
  {
    id: 'power',
    title: '5 / Supply the load and the plant',
    moves:
      'The turbine supplies the compressor and generator. Electrical equipment conditions the generator output for plant use and the connected load.',
    boundary:
      'Gross electricity is generator output. Net electricity is what stays after plant use and electrical losses. These losses become heat.',
    choice:
      'A heat-engine efficiency alone does not establish electricity available to the load. Compressor work, generator losses, plant use, and heat rejection must have separate accounts.',
    regions: ['generator', 'conditioning', 'load', 'auxiliary'],
    routes: ['work', 'electric', 'auxiliary', 'loss', 'reject'],
  },
] as const;
const text = (x: number, y: number, label: string) =>
  `<text x="${x}" y="${y}" text-anchor="middle">${label}</text>`;
const equipment = (id: string, x: number, y: number, label: string) =>
  `<g data-system-region="${id}"><rect x="${x}" y="${y}" width="120" height="60"/>${text(x + 60, y + 35, label)}</g>`;
const route = (id: string, d: string, kind: string) =>
  d
    .split(/(?=M)/)
    .map(
      (segment) =>
        `<path data-system-route="${id}" class="system-route system-${kind}" d="${segment}" marker-end="url(#system-${kind})"/>`,
    )
    .join('');

/** A connection map, not a cycle calculation or a startup procedure. */
export function mountSystemMap(
  host: HTMLElement,
  onSelect: (id: AntaresComponentId) => void,
  onOpen?: (id: AntaresComponentId) => void,
) {
  const root = host.ownerDocument.createElement('section');
  root.className = 'antares-system-map';
  root.setAttribute('aria-labelledby', 'system-map-title');
  root.innerHTML = `<p class="eyebrow">Follow the connections</p><h2 id="system-map-title">Follow heat through the reactor and nitrogen loop</h2>
 <p>The 3D assembly shows illustrative parts. This map shows how heat, working fluids, work, and electricity connect.</p>
 <nav class="system-map-stages" aria-label="Plant process stages">${SYSTEM_MAP_STAGES.map((s) => `<button type="button" data-system-stage="${s.id}" aria-pressed="false">${s.title}</button>`).join('')}</nav>
 <div class="system-map-reading" aria-live="polite"><h3 id="system-stage-title"></h3><p><strong>What moves:</strong> <span id="system-moves"></span></p><p><strong>What passes across a boundary:</strong> <span id="system-boundary"></span></p><p><strong>Engineering choice:</strong> <span id="system-choice"></span></p></div>
 <button type="button" id="system-open-experiment" ${onOpen ? '' : 'hidden'}>Open this component experiment</button>
 <p class="note">On a narrow screen, move the diagram sideways. Blue arrows show nitrogen flow. Gold arrows show heat. Dashed gray arrows show work. White arrows show electricity.</p>
 <div class="system-map-graphic" role="region" aria-label="Plant connection diagram. Scroll horizontally on narrow screens" tabindex="0"><svg viewBox="0 0 760 570" role="img" aria-labelledby="system-svg-title system-svg-description"><title id="system-svg-title">Separate sodium and nitrogen circuits with work and heat branches</title><desc id="system-svg-description">Fuel heats sodium heat pipes. Heat passes through the primary exchanger into a closed nitrogen loop. Gas passes through the compressor, cold recuperator passage, heater, turbine, hot recuperator passage, cooler, and compressor again. A recuperator transfers heat between separate gas passages. Turbine work supplies compressor and generator. Electricity supplies plant use and the load. The cooler and electrical losses release heat. Lines without junction dots do not connect where they cross. Connections do not specify physical locations or flow rates.</desc>
 <defs>${[
   ['gas', '#80b6cb'],
   ['heat', '#e4b679'],
   ['work', '#b4bac3'],
   ['electric', '#eee9dd'],
 ]
   .map(
     ([kind, color]) =>
       `<marker id="system-${kind}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${color}"/></marker>`,
   )
   .join('')}</defs>
 <rect x="200" y="250" width="160" height="275" class="system-recuperator"/>${text(280, 550, 'Recuperator: separate passages')}
 ${equipment('core', 20, 30, 'Fuel / graphite')}${equipment('pipes', 220, 30, 'Heat pipes')}
 ${equipment('compressor', 20, 280, 'Compressor')}${equipment('cold', 220, 280, 'Cold passage')}${equipment('heater', 420, 280, 'Primary heater')}${equipment('turbine', 620, 280, 'Turbine')}
 ${equipment('cooler', 20, 460, 'Cooler')}${equipment('hot', 220, 460, 'Hot passage')}
 ${equipment('generator', 20, 130, 'Generator')}${equipment('conditioning', 220, 130, 'Electrical node')}${equipment('load', 420, 130, 'Connected load')}${equipment('auxiliary', 420, 205, 'Plant use')}
 ${route('source', 'M140 60H220M340 60H580V290H540', 'heat')}${text(475, 43, 'Heat through a wall')}
 ${route('gas-in', 'M140 310H220M340 310H420', 'gas')}${route('gas-hot', 'M540 310H620', 'gas')}
 ${route('gas-return', 'M680 340V490H340', 'gas')}${text(615, 470, 'Nitrogen return')}${route('gas-cold', 'M220 490H140', 'gas')}${route('return', 'M20 490H5V310H20', 'gas')}
 ${route('recovery', 'M280 460V340', 'heat')}${text(280, 410, 'Heat recovery')}
 ${route('work', 'M680 280V105H80V130M160 105V250H80V280', 'work')}${text(660, 90, 'Shaft work')}<circle cx="160" cy="105" r="4" fill="#b4bac3"/>
 ${route('electric', 'M140 160H220M340 160H420', 'electric')}${route('auxiliary', 'M380 160V235H420', 'electric')}<circle cx="380" cy="160" r="4" fill="#eee9dd"/>
 ${route('loss', 'M280 190V220', 'heat')}${text(280, 238, 'Electrical heat loss')}
 ${route('reject', 'M80 520V540H125', 'heat')}${text(100, 565, 'Rejected heat')}
 </svg></div>
 <p class="note">Generic connection map. Shapes and distances are not Antares dimensions. Arrow widths do not show power. The stages explain processes, not startup instructions.</p>
 <details><summary>Examine the source and model boundaries</summary><p><a href="https://antaresindustries.com/">Antares describes the R1 subsystems and a recuperated closed nitrogen Brayton cycle</a>. This map adds generic process connections.</p><p><a href="https://web.mit.edu/16.unified/www/SPRING/propulsion/notes/node27.html">MIT describes compression, heating, expansion, cooling, and compressor work</a>. <a href="https://mooseframework.inl.gov/modules/thermal_hydraulics/examples/recuperated_brayton_cycle/recuperated_brayton_cycle.html">INL shows heat transfer between separate recuperator passages</a>.</p><p>No cycle efficiency, pressure loss, heat-pipe capacity, or net plant output is calculated here. A sufficient temperature difference is necessary for heat recovery.</p></details>`;
  host.append(root);
  let selected: AntaresComponentId = 'core';
  const get = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  function update(id: AntaresComponentId) {
    selected = id;
    const stage = SYSTEM_MAP_STAGES.find((s) => s.id === id);
    const context = stage ?? {
      title: id === 'drums' ? 'Control neutron losses' : 'Limit radiation outside the core',
      moves:
        id === 'drums'
          ? 'Drum orientation changes neutron absorption. It is not part of the nitrogen fluid circuit.'
          : 'The shield decreases radiation outside the reactor. It is not part of the nitrogen fluid circuit.',
      boundary:
        'The map follows heat and power connections. Neutron transport and radiation dose must have separate models.',
      choice:
        'Open the selected component experiment to examine its teaching model and its limits.',
      regions: ['core'],
      routes: [],
    };
    for (const [key, value] of Object.entries({
      title: context.title,
      moves: context.moves,
      boundary: context.boundary,
      choice: context.choice,
    }))
      get(key === 'title' ? 'system-stage-title' : `system-${key}`).textContent = value;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-system-stage]'))
      button.setAttribute('aria-pressed', String(button.dataset.systemStage === id));
    for (const [attribute, values] of [
      ['region', context.regions],
      ['route', context.routes],
    ] as const)
      for (const node of root.querySelectorAll(`[data-system-${attribute}]`))
        node.classList.toggle(
          'is-active',
          (values as readonly string[]).includes(node.getAttribute(`data-system-${attribute}`)!),
        );
  }
  for (const stage of SYSTEM_MAP_STAGES)
    root.querySelector(`[data-system-stage="${stage.id}"]`)!.addEventListener('click', () => {
      update(stage.id);
      onSelect(stage.id);
    });
  get('system-open-experiment').addEventListener('click', () => onOpen?.(selected));
  update('core');
  return { update };
}
