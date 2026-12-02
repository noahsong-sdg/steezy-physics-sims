import { mountThermalPractice } from './antares-material-workshop.js';
import { thermalCase, thermalRange, THERMAL_ASSUMPTIONS } from './antares-thermal.js';

export function mountThermalLesson(host: HTMLElement) {
  const section = document.createElement('section');
  section.className = 'thermal-lesson';
  section.id = 'thermal-tradeoff';
  section.innerHTML = `<p class="eyebrow">Engineering / A competing decision</p><h2>Choose a hot-side temperature within the material limit</h2>
 <p>Raise an engine’s hot-side temperature. Predict what happens to its ideal work bound and the temperature of the material upstream.</p>
 <p>This assumed system is not an Antares or TRISO design. A steady slab transfers 50 kW to a reversible engine. The sink stays at 300 K.</p>
 <p>For the same geometry and heat flow, higher conductivity gives a smaller temperature difference. The engine hot side is where heat enters the engine.</p>
 <p>Temperature margin is the assumed material limit minus the calculated material temperature. A negative margin means the material temperature is more than that limit.</p>
 <div id="thermal-process" class="thermal-process"><p class="eyebrow">Follow the heat. Then make the choice.</p>
 <nav class="thermal-process-nav" aria-label="Heat-path reasoning"><button data-thermal-process="0" aria-pressed="true">1 / Heat flow</button><button data-thermal-process="1" aria-pressed="false">2 / Work and cooling</button><button data-thermal-process="2" aria-pressed="false">3 / Material margin</button></nav>
 <h3 id="thermal-process-title"></h3><p id="thermal-process-reading" aria-live="polite"></p><p id="thermal-process-choice"></p>
 <button id="thermal-process-experiment"></button><p><a href="#thermal-path">View the selected heat path</a>.</p><p class="note">Each experiment changes the controls below. </p></div>
 <label for="thermal-predict">At fixed conductivity, increasing hot-side temperature will…</label>
 <select id="thermal-predict"><option value="">Choose a prediction</option><option value="both">Increase the work bound and reduce temperature margin</option><option value="cooler">Increase the work bound and increase temperature margin</option><option value="same">Leave both unchanged</option></select>
 <p id="thermal-feedback" role="status">Choose a prediction, then examine the model.</p>
 <label for="thermal-k">Assumed conductivity <output id="thermal-k-value"></output></label>
 <input id="thermal-k" type="range" min="10" max="100" step="1" value="50">
 <label for="thermal-hot">Engine hot-side temperature <output id="thermal-hot-value"></output></label>
 <input id="thermal-hot" type="range" min="500" max="1100" step="10" value="800">
 <div id="thermal-path"><div class="thermal-diagram"><svg viewBox="0 0 720 240" role="img" aria-labelledby="thermal-diagram-title thermal-diagram-desc" style="width:100%;height:auto">
 <title id="thermal-diagram-title">Heat path and ideal energy balance</title><desc id="thermal-diagram-desc"></desc>
 <defs><marker id="thermal-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8" fill="#f1bc73"/></marker></defs>
 <g fill="none" stroke="#f1bc73" stroke-width="3" marker-end="url(#thermal-arrow)"><path d="M135 85H240"/><path d="M365 85H460"/><path d="M570 75H690"/><path d="M515 110V175"/></g>
 <g fill="#202226" stroke="#818893"><rect data-thermal-region="material" x="10" y="45" width="125" height="80" rx="8"/><rect data-thermal-region="slab" x="240" y="45" width="125" height="80" rx="8"/><rect data-thermal-region="engine" x="460" y="45" width="110" height="80" rx="8"/><rect data-thermal-region="sink" x="455" y="180" width="120" height="45" rx="8"/></g>
 <g fill="#f1eee6" font-size="15" text-anchor="middle"><text x="72" y="70">Hot material</text><text id="thermal-fuel-svg" x="72" y="100"></text><text x="302" y="70">Slab · 10 mm</text><text id="thermal-drop-svg" x="302" y="100"></text><text x="515" y="70">Ideal engine</text><text id="thermal-hot-svg" x="515" y="100"></text><text x="515" y="208">Sink · 300 K</text><text x="187" y="65">50 kW</text><text x="412" y="65">50 kW</text><text data-thermal-region="work" id="thermal-work-svg" x="635" y="45"></text><text data-thermal-region="reject" id="thermal-reject-svg" x="620" y="155"></text></g></svg></div>
 <ol class="thermal-mobile-path" aria-label="Calculated heat path"><li data-thermal-region="material">Hot material <strong id="thermal-mobile-fuel"></strong></li><li data-thermal-region="slab">↓ 50 kW through the slab <strong id="thermal-mobile-drop"></strong></li><li data-thermal-region="engine">Engine hot side <strong id="thermal-mobile-hot"></strong></li><li data-thermal-region="work">Useful work bound <strong id="thermal-mobile-work"></strong></li><li data-thermal-region="sink reject">Heat to the 300 K sink <strong id="thermal-mobile-reject"></strong></li></ol></div><p><a href="#thermal-process">Return to the process steps</a>.</p>
 <p id="thermal-result" aria-live="polite"></p>
 <p>Assumed slab area: 0.1 m². Illustrative material limit: 1100 K. Arrows show energy paths. Arrow widths do not encode power.</p>
 <details><summary>Examine the equations and boundaries</summary><p>ΔT = QL/(κA). T(material) = T(hot side) + ΔT. Margin = 1100 K − T(material).</p><p>η ≤ 1 − T(sink)/T(hot side). Maximum work = Qη. Minimum rejected heat = Q − maximum work.</p><p>The work value is a reversible upper bound, not a cycle prediction. Real losses reduce work and increase rejected heat.</p><p>This model omits contact resistance, radiation, temperature-dependent properties, and heat-pipe limits. Finite MD records cannot supply qualified bulk conductivity here.</p></details>
 <label for="thermal-transfer">Transfer question: only conductivity doubles. Which result changes?</label>
 <select id="thermal-transfer"><option value="">Choose an answer</option><option value="drop">The slab temperature drop halves. The ideal work bound stays fixed</option><option value="work">The ideal work bound doubles</option><option value="heat">Heat input halves</option></select><p id="thermal-transfer-feedback" role="status"></p>
 <div class="engineering-decision"><p class="eyebrow">From a material range to a decision</p><h3>Test the decision with a lower conductivity</h3>
 <p>A finite molecular-dynamics record does not qualify bulk conductivity. Use an assumed range to examine the design sensitivity.</p>
 <p>This range is not measured uncertainty, a confidence interval, or an Antares material specification.</p>
 <label for="thermal-spread">Assumed conductivity spread <output id="thermal-spread-value"></output></label>
 <input id="thermal-spread" type="range" min="0" max="30" step="1" value="20">
 <p>Teaching targets: keep at least 100 K material margin throughout the range. Keep the ideal work bound at least 30 kW.</p>
 <p>An upper bound of 30 kW or more does not establish 30 kW delivered work. A real cycle can produce less.</p>
 <svg id="thermal-range-plot" viewBox="0 0 600 150" role="img" aria-label="Material temperature margin across the assumed conductivity range"></svg>
 <p id="thermal-range-result" role="status"></p><p id="thermal-screen" role="status"></p>
 <div class="engineering-case-controls"><button id="thermal-keep">Keep this engineering case</button><button id="thermal-clear">Clear kept case</button></div>
 <p id="thermal-kept">No engineering case kept.</p><p id="thermal-case-comparison" role="status">Keep a case. Then change temperature, conductivity, or spread.</p>
 <details><summary>Examine the range calculation and missing evidence</summary>
 <p>κ(low) = κ(center)(1 − spread/100). κ(high) = κ(center)(1 + spread/100). Evaluate the slab equation at both endpoints.</p>
 <p>Lower conductivity gives the largest temperature drop and the smallest margin. Conductivity does not change the ideal engine bound in this model.</p>
 <p>The center control spans 10–100 W/(m K). The assumed endpoints can extend outside that center range.</p>
 <p>Before you use a material value, examine the specimen, temperature, potential, cell size, sampling, and independent repeats. Then examine applicable experimental evidence.</p>
 <p>A passed teaching screen does not establish design approval. Real decisions also need cycle losses, contact resistance, heat-pipe limits, and qualified material limits.</p>
 <p>Equations: <a href="https://web.mit.edu/course/16/16.unified/www/FALL/thermodynamics/notes/node117.html">MIT plane-slab conduction</a> and <a href="https://openstax.org/books/college-physics/pages/15-4-carnots-perfect-heat-engine-the-second-law-of-thermodynamics-restated">OpenStax Carnot bound</a>.</p></details>
 <h3>Apply the reasoning to a new case</h3>
 <p>Both candidates assume κ = 40 W/(m K), with a ±25% range. Candidate A uses an 850 K hot side. Candidate B uses 800 K.</p>
 <p>A has a 32.35 kW ideal work bound and an 83.3 K minimum margin. B has a 31.25 kW bound and a 133.3 K minimum margin.</p>
 <div class="engineering-case-controls" role="group" aria-label="Set the model inputs to a candidate case"><button data-thermal-candidate="a" aria-pressed="false">Set A: 850 K</button><button data-thermal-candidate="b" aria-pressed="false">Set B: 800 K</button></div>
 <p>Set each candidate in the model. Then choose a conclusion. These buttons do not earn a reasoning check.</p><p id="thermal-candidate-status" role="status"></p>
 <label for="thermal-decision">Which conclusion follows from the two teaching targets?</label>
 <select id="thermal-decision"><option value="">Choose a conclusion</option><option value="a">Choose A: its larger work bound removes the margin requirement</option><option value="b">B passes both model targets. Delivered work still needs a cycle model</option><option value="guarantee">B guarantees at least 30 kW delivered work</option></select>
 <p id="thermal-decision-feedback" role="status"></p><p><a href="#transport-lesson">Review the material evidence</a>.</p></div>`;
  host.append(section);
  mountThermalPractice(section);
  const get = <E extends HTMLElement>(id: string) => section.querySelector<E>(`#${id}`)!;
  const k = get<HTMLInputElement>('thermal-k'),
    hot = get<HTMLInputElement>('thermal-hot'),
    spread = get<HTMLInputElement>('thermal-spread');
  let process = 0;
  let kept: { k: number; hot: number; spread: number; work: number; margin: number } | undefined;
  const put = (id: string, text: string) => {
    get(id).textContent = text;
  };
  const draw = () => {
    const r = thermalCase(Number(k.value), Number(hot.value)),
      work = r.workBoundW / 1000,
      rejected = r.rejectedMinimumW / 1000;
    put('thermal-k-value', `${k.value} W/(m K)`);
    put('thermal-hot-value', `${hot.value} K`);
    put('thermal-fuel-svg', `${r.fuelK.toFixed(1)} K`);
    put('thermal-drop-svg', `Drop ${r.dropK.toFixed(1)} K`);
    put('thermal-hot-svg', `${hot.value} K`);
    put('thermal-work-svg', `Work ≤ ${work.toFixed(2)} kW`);
    put('thermal-reject-svg', `Reject ≥ ${rejected.toFixed(2)} kW`);
    put('thermal-mobile-fuel', `${r.fuelK.toFixed(1)} K`);
    put('thermal-mobile-drop', `${r.dropK.toFixed(1)} K drop`);
    put('thermal-mobile-hot', `${hot.value} K`);
    put('thermal-mobile-work', `≤ ${work.toFixed(2)} kW`);
    put('thermal-mobile-reject', `≥ ${rejected.toFixed(2)} kW`);
    put(
      'thermal-result',
      `Material temperature: ${r.fuelK.toFixed(1)} K. Margin: ${r.marginK.toFixed(1)} K${r.marginK < 0 ? ' — illustrative limit exceeded' : ''}. Ideal work bound: ${work.toFixed(2)} kW. Energy balance: ${work.toFixed(2)} + ${rejected.toFixed(2)} = 50.00 kW.`,
    );
    drawRange();
    put(
      'thermal-diagram-desc',
      `50 kW crosses the slab with a ${r.dropK.toFixed(1)} K temperature drop. Material temperature is ${r.fuelK.toFixed(1)} K. The reversible engine produces at most ${work.toFixed(2)} kW of work and rejects at least ${rejected.toFixed(2)} kW.`,
    );
  };
  function drawProcess() {
    const r = thermalRange(Number(k.value), Number(hot.value), Number(spread.value)),
      a = THERMAL_ASSUMPTIONS;
    const stages = [
      {
        title: 'A temperature difference moves heat through the slab.',
        regions: ['material', 'slab'],
        reading: `Thermal resistance is the temperature difference for each unit of heat flow: R = L/(κA). Here R = ${(r.nominal.dropK / a.heatW).toFixed(5)} K/W. A ${r.nominal.dropK.toFixed(1)} K slab drop is necessary for 50 kW. The material reaches ${r.nominal.fuelK.toFixed(1)} K.`,
        choice:
          'Higher conductivity decreases resistance. A thinner slab or larger area also decreases resistance, but geometry stays fixed here. Separate evidence is necessary for strength and containment.',
        action: 'Set conductivity to 25 W/(m K)',
      },
      {
        title: 'The engine supplies work and must reject heat.',
        regions: ['engine', 'work', 'sink', 'reject'],
        reading: `The ${hot.value} K hot side and 300 K sink give an efficiency bound of ${(r.nominal.efficiencyBound * 100).toFixed(1)}%. Work is at most ${(r.nominal.workBoundW / 1000).toFixed(2)} kW. At least ${(r.nominal.rejectedMinimumW / 1000).toFixed(2)} kW goes to the sink. Their sum is 50 kW.`,
        choice:
          'A higher hot-side temperature increases the work bound and the material temperature. A colder sink also increases the bound, but stays fixed here. Real cycle losses decrease work.',
        action: 'Set the engine hot side to 900 K',
      },
      {
        title: 'A useful work bound can still fail the material target.',
        regions: ['material', 'slab'],
        reading: `The assumed material limit is 1100 K. Center-value margin is ${r.nominal.marginK.toFixed(1)} K. Across the assumed conductivity range, minimum margin is ${r.worst.marginK.toFixed(1)} K. The teaching target is at least 100 K.`,
        choice:
          'Before you accept a choice, use the lower conductivity endpoint. The center value can hide a failed margin. Evidence for the operating conditions is necessary to establish the material limit.',
        action: 'Set candidate A and test its minimum margin',
      },
    ];
    const stage = stages[process];
    put('thermal-process-title', stage.title);
    put('thermal-process-reading', stage.reading);
    put('thermal-process-choice', stage.choice);
    put('thermal-process-experiment', stage.action);
    for (const button of section.querySelectorAll<HTMLButtonElement>('[data-thermal-process]'))
      button.setAttribute(
        'aria-pressed',
        String(Number(button.dataset.thermalProcess) === process),
      );
    for (const part of section.querySelectorAll<HTMLElement | SVGElement>('[data-thermal-region]'))
      part.classList.toggle(
        'is-process-active',
        part.dataset.thermalRegion!.split(' ').some((region) => stage.regions.includes(region)),
      );
  }
  function drawRange() {
    const r = thermalRange(Number(k.value), Number(hot.value), Number(spread.value));
    drawProcess();
    put('thermal-spread-value', `±${spread.value}%`);
    put(
      'thermal-range-result',
      `Assumed conductivity: ${r.lowK.toFixed(1)}–${r.highK.toFixed(1)} W/(m K). Material margin: ${r.worst.marginK.toFixed(1)}–${r.best.marginK.toFixed(1)} K. Lowest conductivity gives the smallest margin.`,
    );
    put(
      'thermal-screen',
      `${r.marginPass ? 'Margin target passes' : 'Margin target fails'}. ${r.boundPass ? 'Ideal-bound target passes' : 'Ideal-bound target fails'}. This screen does not establish delivered work or hardware suitability.`,
    );
    // Keep one margin scale for all cases in the stated input domain.
    const x = (margin: number) => 60 + ((margin + 750) / 1350) * 480;
    get('thermal-range-plot').innerHTML =
      `<title>Minimum and maximum material margin. Target at 100 K</title><path class="range-axis" d="M60 75H540"/><path class="range-band" d="M${x(r.worst.marginK)} 75H${x(r.best.marginK)}"/><path class="range-target" d="M${x(100)} 30V110"/><circle cx="${x(r.worst.marginK)}" cy="75" r="5"/><circle cx="${x(r.best.marginK)}" cy="75" r="5"/><text x="60" y="135">−750 K</text><text x="540" y="135" text-anchor="end">600 K</text><text x="${x(100)}" y="23" text-anchor="middle">100 K target</text><text x="60" y="55">Material margin</text>`;
    const candidate =
      Number(k.value) === 40 && Number(spread.value) === 25
        ? Number(hot.value) === 850
          ? 'a'
          : Number(hot.value) === 800
            ? 'b'
            : undefined
        : undefined;
    for (const button of section.querySelectorAll<HTMLButtonElement>('[data-thermal-candidate]'))
      button.setAttribute('aria-pressed', String(button.dataset.thermalCandidate === candidate));
    put(
      'thermal-candidate-status',
      candidate
        ? `Current controls use candidate ${candidate.toUpperCase()}. Ideal work bound ${(r.nominal.workBoundW / 1000).toFixed(2)} kW. Minimum margin ${r.worst.marginK.toFixed(1)} K. ${r.marginPass && r.boundPass ? 'Both model targets pass.' : 'The margin target fails.'} Delivered work remains unverified.`
        : 'Current control values are different from both candidates. Set each candidate to compare its results. The candidate cases stay fixed for the decision below.',
    );
    if (kept) {
      const workChange = r.nominal.workBoundW - kept.work,
        marginChange = r.worst.marginK - kept.margin;
      const direction = (value: number) =>
        value > 0 ? 'increases' : value < 0 ? 'decreases' : 'stays unchanged';
      put(
        'thermal-case-comparison',
        `Current minus kept case: ideal work bound ${(workChange / 1000).toFixed(2)} kW. Minimum material margin ${marginChange.toFixed(1)} K. The work bound ${direction(workChange)}. The minimum margin ${direction(marginChange)}. Compare both targets before choosing.`,
      );
    }
  }
  for (const button of section.querySelectorAll<HTMLButtonElement>('[data-thermal-process]'))
    button.addEventListener('click', () => {
      process = Number(button.dataset.thermalProcess);
      drawProcess();
    });
  get('thermal-process-experiment').addEventListener('click', () => {
    if (process === 0) k.value = '25';
    else if (process === 1) hot.value = '900';
    else {
      k.value = '40';
      hot.value = '850';
      spread.value = '25';
    }
    draw();
  });
  k.addEventListener('input', draw);
  hot.addEventListener('input', draw);
  spread.addEventListener('input', drawRange);
  for (const button of section.querySelectorAll<HTMLButtonElement>('[data-thermal-candidate]'))
    button.addEventListener('click', () => {
      k.value = '40';
      spread.value = '25';
      hot.value = button.dataset.thermalCandidate === 'a' ? '850' : '800';
      draw();
    });
  get('thermal-keep').addEventListener('click', () => {
    const r = thermalRange(Number(k.value), Number(hot.value), Number(spread.value));
    kept = {
      k: Number(k.value),
      hot: Number(hot.value),
      spread: Number(spread.value),
      work: r.nominal.workBoundW,
      margin: r.worst.marginK,
    };
    put(
      'thermal-kept',
      `Kept: ${kept.hot} K hot side. ${kept.k} W/(m K), ±${kept.spread}%. Work bound ${(kept.work / 1000).toFixed(2)} kW. Minimum margin ${kept.margin.toFixed(1)} K.`,
    );
    drawRange();
  });
  get('thermal-clear').addEventListener('click', () => {
    kept = undefined;
    put('thermal-kept', 'No engineering case kept.');
    put(
      'thermal-case-comparison',
      'Keep a case. Then change temperature, conductivity, or spread.',
    );
  });
  get<HTMLSelectElement>('thermal-decision').addEventListener('change', (event) => {
    const choice = (event.target as HTMLSelectElement).value,
      passed = choice === 'b';
    put(
      'thermal-decision-feedback',
      choice
        ? `${passed ? 'Correct.' : 'Examine both targets and the meaning of an upper bound.'} A fails the 100 K minimum margin. B passes this model screen. Neither bound establishes actual delivered work.`
        : '',
    );
    put(
      'thermal-decision-feedback',
      get('thermal-decision-feedback').textContent +
        ' This is practice. Complete the calculated decision below for the session check.',
    );
  });
  get<HTMLSelectElement>('thermal-predict').addEventListener('change', (event) => {
    const choice = (event.target as HTMLSelectElement).value;
    put(
      'thermal-feedback',
      choice
        ? `${choice === 'both' ? 'Correct.' : 'Reconsider the two boundaries.'} At fixed conductivity and heat load, the slab drop stays fixed. Raising the hot side raises material temperature. The work bound rises while margin falls.`
        : 'Choose a prediction, then examine the model.',
    );
  });
  get<HTMLSelectElement>('thermal-transfer').addEventListener('change', (event) => {
    const choice = (event.target as HTMLSelectElement).value;
    put(
      'thermal-transfer-feedback',
      choice
        ? `${choice === 'drop' ? 'Correct.' : 'Examine which equation contains conductivity.'} Doubling κ halves QL/(κA). Fixed engine and sink temperatures leave the Carnot bound unchanged. Try 20 and 40 W/(m K).`
        : '',
    );
  });
  draw();
}
