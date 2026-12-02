import { mountTransportComparison } from './antares-transport-comparison.js';
import { mountMaterialPath } from './antares-material-path.js';
import {
  readSicTransport,
  readSicVacancyTransport,
  transportMean,
  transportFitRegion,
  type SicTransport,
} from './antares-transport.js';

const labels: Record<string, string> = {
  branch_agreement: 'Agreement between the two heat paths',
  linear_profiles: 'Linear temperature profiles',
  block_sampling: 'Block sampling',
  half_stability: 'Agreement between measurement halves',
  reservoir_power_balance: 'Reservoir power balance',
};
const format = (x: number | null) =>
  x === null ? 'Unavailable' : x.toLocaleString('en-US', { maximumSignificantDigits: 4 });
const time = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: 2 });
const path = (points: number[][], x: (v: number) => number, y: (v: number) => number) =>
  points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0])},${y(p[1])}`).join(' ');

/** Calculate the specified estimate from the exported energy records and profile fits. */
export function transportWorkedCalculation(data: SicTransport) {
  const rows = data.energy,
    meanTime = rows.reduce((sum, row) => sum + row[0], 0) / rows.length;
  const variance = rows.reduce((sum, row) => sum + (row[0] - meanTime) ** 2, 0);
  const slopes = [1, 2].map((column) => {
    const meanEnergy = rows.reduce((sum, row) => sum + row[column], 0) / rows.length;
    return (
      rows.reduce((sum, row) => sum + (row[0] - meanTime) * (row[column] - meanEnergy), 0) /
      variance
    );
  });
  const power = (Math.abs(slopes[0]) + Math.abs(slopes[1])) / 2,
    powerW = power * 1.602176634e-7;
  const [x, y] = data.parameters.box_lengths_A,
    area = x * y,
    areaM2 = area * 1e-20,
    flux = powerW / (2 * areaM2);
  const branches = data.analysis.result.branches.map((branch) => ({
    gradient: branch.slope_K_per_A,
    gradientSI: Math.abs(branch.slope_K_per_A) * 1e10,
    conductivity:
      Math.abs(branch.slope_K_per_A) > 1e-12
        ? flux / (Math.abs(branch.slope_K_per_A) * 1e10)
        : null,
  }));
  return { slopes, power, powerW, x, y, area, areaM2, flux, branches };
}

function showWorkedCalculation(data: SicTransport, host: HTMLElement) {
  const c = transportWorkedCalculation(data),
    f = (value: number) => value.toPrecision(7);
  host.replaceChildren();
  const lines = [
    'Use the full measurement average and the initial eight fitted bins per path. Other plot selections do not change this calculation.',
    `Least-squares slopes of the energy traces in the plot: hot ${f(c.slopes[0])} eV/ps, cold ${f(c.slopes[1])} eV/ps. These traces show energy added and removed as positive quantities.`,
    `Average power P = (|${f(c.slopes[0])}| + |${f(c.slopes[1])}|)/2 = ${f(c.power)} eV/ps.`,
    `1 eV/ps = 1.602176634 × 10⁻⁷ W. Thus P = ${f(c.powerW)} W.`,
    `Area A = Lx × Ly = ${f(c.x)} × ${f(c.y)} = ${f(c.area)} Å² = ${f(c.areaM2)} m².`,
    `The specified estimator divides power equally between two periodic paths: q″ = P/(2A) = ${f(c.flux)} W/m².`,
    ...c.branches.map(
      (b, i) =>
        `Path ${i + 1}: fitted gradient ${f(b.gradient)} K/Å. Its magnitude is ${f(b.gradientSI)} K/m. κ${i + 1} = ${f(c.flux)}/${f(b.gradientSI)} = ${b.conductivity === null ? 'unavailable' : f(b.conductivity)} W/(m K).`,
    ),
    `Mean κ = (κ1 + κ2)/2 = ${format(data.analysis.result.conductivity_W_per_mK)} W/(m K). Calculate the mean of the two estimates, not their gradients.`,
    'The calculation uses full precision. The text shows fewer digits. This trace does not change failed screens or give approval for a bulk conductivity input.',
  ];
  for (const text of lines) {
    const p = host.ownerDocument.createElement('p');
    p.textContent = text;
    host.append(p);
  }
}

export async function mountTransportLesson() {
  const section = document.createElement('section');
  section.className = 'transport-lesson';
  section.id = 'transport-lesson';
  section.setAttribute('aria-labelledby', 'transport-heading');
  section.innerHTML = `<p class="eyebrow">Material calculation / finite-cell transport</p><h2 id="transport-heading">Can this crystal carry a steady heat flow?</h2><p>A hot reservoir adds energy. A cold reservoir removes it. A periodic box gives heat two paths between them.</p><details id="transport-vacancy-comparison"><summary>Does one missing carbon atom change heat transport?</summary><p>Predict whether the vacancy cell will carry more or less heat. Compare both periodic paths before interpreting their average.</p><table><caption>Declared 1920 ps finite-cell comparison at 1500 K target mean temperature</caption><thead><tr><th scope="col">Cell</th><th scope="col">Atoms</th><th scope="col">Path estimates / W/(m K)</th><th scope="col">Mean / W/(m K)</th></tr></thead><tbody><tr><th scope="row">Perfect reference</th><td>864</td><td>4.216 / 4.237</td><td>4.227</td></tr><tr><th scope="row">One carbon vacancy</th><td>863</td><td>4.062 / 4.709</td><td>4.386</td></tr></tbody></table><p>The vacancy mean is 3.765% above the perfect reference. Both records pass all 15 local checks. This result does not establish that vacancies increase conductivity.</p><p>Each cell has its own equilibrium volume. Equal seed numbers do not produce paired initial velocities after atom removal. These are single trajectories, with no declared effect threshold or independent uncertainty estimate.</p><p>The vacancy fraction is 1/864 of the original sites. It is not an irradiation dose. The finite-cell results also differ substantially from the bulk material evidence.</p><p>Inspect the profile, the two path estimates, and both measurement halves. Then explain what further evidence would distinguish a vacancy effect from sampling and finite-cell effects.</p><p><button id="transport-compare-perfect">Inspect the 1920 ps perfect reference</button> <button id="transport-compare-vacancy">Inspect the 1920 ps carbon vacancy</button> <button id="transport-vacancy-atoms">View recorded carbon-vacancy atoms</button></p><p><a href="/data/antares-sic-vacancy-transport-comparison-1920ps.json" download>Download the raw comparison, checks, and source hashes</a></p></details><label for="transport-select">Compare completed records</label><select id="transport-select"><option value="l12">12 cells / 30 ps</option><option value="l12long">12 cells / 120 ps / seed 829173</option><option value="l12vacancy1920">12 cells / 1920 ps / one carbon vacancy</option><option value="l12final">12 cells / 1920 ps / seed 829173</option><option value="l12damping1920">12 cells / 1920 ps / damping 0.2 ps</option><option value="l12gradient1920">12 cells / 1920 ps / 1550–1450 K targets</option><option value="l12extended">12 cells / 480 ps / seed 829173</option><option value="l12damping">12 cells / 120 ps / damping 0.2 ps</option><option value="l12damping480">12 cells / 480 ps / damping 0.2 ps</option><option value="l12gradient480">12 cells / 480 ps / 1550–1450 K targets</option><option value="l12disjoint">12 cells / 120 ps / seed 929173</option><option value="l12disjoint480">12 cells / 480 ps / seed 929173</option><option value="l12gradient">12 cells / 120 ps / 1550–1450 K targets</option><option value="t4l12">4×4 transverse / 12 long / 120 ps / seed 829173</option><option value="t4repeat">4×4 transverse / 12 long / 120 ps / seed 929173</option><option value="t5l12">5×5 transverse / 12 long / 120 ps / seed 829173</option><option value="l12repeat">12 cells / 120 ps / seed 829174</option><option value="l24">24 cells / original bath width</option><option value="l24fixed">24 cells / fixed bath width</option><option value="l24extended">24 cells / fixed bath width / 480 ps</option><option value="l48extended">48 cells / fixed bath width / 480 ps</option><option value="l48fixed">48 cells / fixed bath width</option><option value="l48">48 cells / original bath width</option></select><p class="note">These are finite-cell calculations. Bulk conductivity and defect effects remain unverified.</p><details id="transport-context"><summary>How do these records compare?</summary><p class="note">The 30, 120, and 480 ps records for seed 829173 follow the same trajectory. The longer records retain the complete shorter prefixes. The 120 ps record fails half-record stability; the 480 ps extension passes all local screens. These are nested measurements, not independent repeats. The 829174 repeat changes preparation but shares bath seed 829175. Statistical independence of bath driving is unverified. The 929173 repeat uses a disjoint seed block for initial velocities and both baths. Its 120 ps record fails heat-path agreement, profile linearity, and block sampling; distinct seeds do not establish convergence. Its 480 ps extension retains that complete shorter prefix and passes all 15 local screens. The two complete 480 ps seed estimates are 4.151 and 4.181 W/(m K). Their symmetric relative difference is 0.709%. No seed-agreement threshold was declared. Two trajectories do not establish statistical independence or bulk conductivity. The 480 ps bath sensitivity screen fails; the completed 1920 ps screen below passes.</p><p class="note">The 0.2 ps damping control shares the exact preparation of the 120 ps seed-829173 record at 0.1 ps damping. Only bath damping changes between those settings. Both retain failed sampling or stability screens; this comparison does not select a preferred damping time.</p><p class="note"> The original 24- and 48-cell records change both length and reservoir width. The fixed-width 24- and 48-cell controls each share preparation with their original-width counterpart. Only bath width changes within each pair. The shorter fixed-width records retain failed sampling or profile screens. Compare them with the complete 480 ps records.</p><p class="note">The fixed-width 24-cell extension completes 480 ps and passes all 15 local screens. Its original 30 ps record fails heat-path agreement. The extension retains that complete shorter prefix; these are nested measurements. The complete 48-cell extension also passes all 15 local screens. Its conductivity is 6.505 W/(m K). The inverse-length model uses only the 12- and 24-cell results to predict the reserved 48-cell result: 6.004 W/(m K). The prediction error is 7.70%, below the declared 10% limit. This finite-cell model check passes. It does not establish bulk conductivity or defect effects. The 480 ps bath sensitivity screen below fails; the completed 1920 ps screen passes.</p><p class="note">The 1550/1450 K target control shares preparation with the original 1600/1400 K run. It changes only the applied bath temperature difference. Measured bath temperatures differ from targets. Both records retain failed checks; these comparisons do not establish linear response.</p><p class="note">The complete 480 ps damping and temperature-difference controls retain their original 120 ps prefixes. Their conductivity estimates differ from the 480 ps reference by 3.81% and 6.91% of the symmetric mean. Both are below 10%, but both fail half-record stability. The temperature-difference control also fails block sampling. The declared bath sensitivity screen fails because it requires every local check to pass. These results do not establish bath insensitivity or linear response.</p><p class="note" id="transport-bath-final">The declared 1920 ps bath sensitivity screen passes. All three runs complete the same fixed endpoint and pass all 15 local checks. The reference, damping control, and reduced-gradient control give 4.227, 4.192, and 4.398 W/(m K). The control differences are 0.815% and 3.984% of the symmetric mean, below the unchanged 10% limit. Each retains its complete 480 ps prefix. These are extensions, not independent repeats. This initial finite-cell sensitivity screen does not establish statistical equivalence, bulk conductivity, or defect effects. The failed shorter records remain available.</p><p class="note">Both 4×4 transverse records contain 1536 atoms and use their own preparation. Both pass all local screens with disjoint seed blocks. Compare their profiles and estimates. Two records at one width do not establish transverse convergence or bulk conductivity. The 5×5 control contains 2400 atoms and passes all local screens. The 4×4 and 5×5 seed-829173 means differ by 2.09% of their symmetric mean, below the declared 10% limit. This finite-cell width check does not establish statistical equivalence or bulk conductivity.</p></details><p id="transport-status" role="status">Loading the completed transport record…</p><div id="transport-record" hidden><p id="transport-parameters"></p><p id="transport-seeds" class="note"></p><p class="note">Damping time controls how strongly each bath acts on its atoms. It is separate from the integration time step. See the <a href="https://docs.lammps.org/fix_langevin.html">LAMMPS bath command</a>.</p><div class="lesson"><div><h3>Inspect the temperature profile</h3><p>Predict what a steady profile should look like. Compare short measurement windows with the full average.</p><label><input id="transport-average" type="checkbox" checked> Use the full measurement average</label><label for="transport-window">Measurement window</label><input id="transport-window" type="range" min="0" max="39" value="0" step="1" disabled><output id="transport-time" for="transport-window"></output><svg id="transport-profile" viewBox="0 0 520 250" role="img" aria-label="Recorded spatial temperature profile"></svg><p class="note">Gold and blue bands mark the initial hot and cold slabs. Reservoir membership uses fixed atom groups. Dashed lines fit the two interior branches of the full average. Fits retain the declared excluded bins, even for narrower reservoirs.</p></div><div><h3>Follow the reservoir energy</h3><p>Gold: energy added by the hot reservoir. Blue: energy removed by the cold reservoir. Similar slopes support energy balance.</p><svg id="transport-energy" viewBox="0 0 520 250" role="img" aria-label="Recorded hot and cold reservoir energy against time"></svg><p id="transport-balance"></p><p class="note">The two periodic paths each carry half the average reservoir power. The calculation uses κ = power / (2 × area × temperature gradient).</p></div></div><details><summary>Does the fitted region change the estimate?</summary><p>Predict how removing the end bins will change each slope. Then compare the same full measurement with fewer fitted bins.</p><label for="transport-fit-region">Bins per heat path</label><select id="transport-fit-region"><option value="0">8 bins / original region</option><option value="1">6 bins / remove one at each end</option><option value="2">4 bins / remove two at each end</option></select><p id="transport-fit-result" role="status"></p><svg id="transport-fit-profile" viewBox="0 0 520 250" role="img" aria-label="Full mean temperature profile with selected interior fit regions"></svg><p>Circles mark selected bins. Dashed lines show the fitted regions. The full mean profile and reservoir powers stay unchanged.</p><p class="note">This is an estimator diagnostic. The original estimate, declared screens, and reserved-length prediction stay unchanged. No new pass threshold applies. A different fitted region does not resolve failed sampling or bath checks.</p></details><h3>Separate bath response from an interior gradient</h3><p id="transport-conductance"></p><p id="transport-conductance-blocks"></p><p class="note">Conductance per area uses measured bath temperatures: G = power / (2 × area × bath temperature difference). It includes the finite cell and reservoir coupling. It is not bulk conductivity. The block standard error describes this record, not independent simulations.</p><h3>Check the calculation before using its result</h3><p id="transport-verdict"></p><ul id="transport-failures"></ul><p id="transport-diagnostic"></p><p id="transport-sampling"></p><p id="transport-halves"></p><details><summary>Inspect the inputs in each measurement half</summary><p>Conductivity depends on both heat flow and the interior temperature gradients. Compare these inputs before interpreting a change in conductivity.</p><ul id="transport-half-inputs"></ul><p>Gold solid: first half. Blue dashed: second half. Both use the same temperature axis.</p><svg id="transport-half-profiles" viewBox="0 0 520 250" role="img" aria-label="Mean temperature profiles in the first and second measurement halves"></svg><p class="note">These are two portions of one trajectory. Their differences do not identify a cause or provide independent uncertainty estimates. Gradient signs follow the two opposite periodic paths.</p></details><p class="note" id="transport-material-scope"></p><details><summary>All declared screens</summary><ul id="transport-checks"></ul></details><p><a id="transport-download" href="/data/antares-sic-transport.json" download>Download profiles, energy traces, analysis, and source hashes</a></p><p><button id="transport-atoms">Return to the recorded SiC atom view</button></p><p><button id="transport-reference-atoms">View atoms from the 480 ps reference</button></p><p class="note">This opens the 12-cell, seed-829173 reference, regardless of the selected comparison. Its recorded atoms do not show another run.</p></div>`;
  const worked = document.createElement('details');
  worked.id = 'transport-worked-calculation';
  worked.innerHTML =
    '<summary>Calculate the selected transport estimate</summary><div id="transport-worked-terms"></div>';
  section.querySelector('#transport-diagnostic')!.after(worked);
  document.querySelector('.material-path')!.insertAdjacentElement('afterend', section);
  const controls = new Map(
    [...section.querySelectorAll<HTMLElement>('[id]')].map((node) => [node.id, node]),
  );
  const el = <T extends HTMLElement>(id: string) => controls.get(id) as T;
  const select = el<HTMLSelectElement>('transport-select'),
    average = el<HTMLInputElement>('transport-average'),
    slider = el<HTMLInputElement>('transport-window');
  const fitSelect = el<HTMLSelectElement>('transport-fit-region');
  const materialPath = mountMaterialPath(section, select);
  const comparisonHost = document.createElement('div');
  el('transport-record').before(comparisonHost);
  const comparison = mountTransportComparison(comparisonHost);
  let current: SicTransport | null = null;
  const drawFit = () => {
    if (current)
      drawFitRegion(
        current,
        Number(fitSelect.value) as 0 | 1 | 2,
        el('transport-fit-profile'),
        el('transport-fit-result'),
      );
  };
  fitSelect.addEventListener('change', drawFit);
  const draw = () => {
    if (current)
      drawProfile(
        current,
        average.checked ? null : Number(slider.value),
        el('transport-profile'),
        el('transport-time'),
      );
  };
  average.addEventListener('change', () => {
    slider.disabled = average.checked;
    draw();
  });
  slider.addEventListener('input', draw);
  el('transport-atoms').addEventListener('click', () =>
    document.getElementById('open-atoms')!.click(),
  );
  el('transport-reference-atoms').addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('[data-atomic-record=transport]')!.click();
    document.getElementById('open-atoms')!.click();
  });
  const load = async () => {
    comparison.loading();
    el('transport-worked-terms').replaceChildren();
    select.disabled = true;
    materialPath.setLoading(true);
    el('transport-record').hidden = true;
    el('transport-status').textContent = 'Loading the completed transport record…';
    const url: Record<string, string> = {
      l12vacancy1920: '/data/antares-sic-transport-l12-carbon-vacancy-1920ps.json',
      l12final: '/data/antares-sic-transport-l12-1920ps.json',
      l12damping1920: '/data/antares-sic-transport-l12-damping02-1920ps.json',
      l12gradient1920: '/data/antares-sic-transport-l12-delta100-1920ps.json',
      l12: '/data/antares-sic-transport.json',
      l12long: '/data/antares-sic-transport-l12-long.json',
      l12extended: '/data/antares-sic-transport-l12-480ps.json',
      l12gradient480: '/data/antares-sic-transport-l12-delta100-480ps.json',
      l12damping480: '/data/antares-sic-transport-l12-damping02-480ps.json',
      l12damping: '/data/antares-sic-transport-l12-damping02.json',
      l12disjoint: '/data/antares-sic-transport-l12-seed929173.json',
      l12disjoint480: '/data/antares-sic-transport-l12-480ps-seed929173.json',
      l12gradient: '/data/antares-sic-transport-l12-delta100.json',
      t4l12: '/data/antares-sic-transport-t4-l12.json',
      t4repeat: '/data/antares-sic-transport-t4-l12-seed929173.json',
      t5l12: '/data/antares-sic-transport-t5-l12.json',
      l12repeat: '/data/antares-sic-transport-l12-seed829174.json',
      l24: '/data/antares-sic-transport-l24.json',
      l24fixed: '/data/antares-sic-transport-l24-fixed-width.json',
      l24extended: '/data/antares-sic-transport-l24-fixed-width-480ps.json',
      l48extended: '/data/antares-sic-transport-l48-fixed-width-480ps.json',
      l48fixed: '/data/antares-sic-transport-l48-fixed-width.json',
      l48: '/data/antares-sic-transport-l48.json',
    };
    const selectedUrl = url[select.value],
      selectedLabel = select.selectedOptions[0].textContent;
    try {
      const response = await fetch(selectedUrl);
      if (!response.ok) throw new Error('Transport download failed.');
      const raw: unknown = await response.json();
      const data =
          select.value === 'l12vacancy1920' ? readSicVacancyTransport(raw) : readSicTransport(raw),
        p = data.parameters,
        a = data.analysis,
        result = a.result;
      el('transport-material-scope').textContent =
        select.value === 'l12vacancy1920'
          ? 'This run contains one carbon vacancy: 863 atoms from 864 original sites. The vacancy fraction is 1/864, not an irradiation dose. Block estimates describe one trajectory. They do not establish statistical significance, bulk conductivity, or a vacancy effect.'
          : 'Block estimates describe variation in this record. Correlated blocks do not provide an independent experimental confidence interval. This run contains no vacancies. It does not establish bulk conductivity or defect effects.';
      current = data;
      fitSelect.value = '0';
      drawFit();
      average.checked = true;
      slider.value = '0';
      slider.disabled = true;
      el('transport-checks').replaceChildren();
      el('transport-failures').replaceChildren();
      el<HTMLAnchorElement>('transport-download').href = selectedUrl;
      const failed = Object.entries(a.checks).filter(([, passed]) => !passed);
      el('transport-status').textContent = failed.length
        ? 'Completed pilot · transport screens failed'
        : 'Completed pilot · local screens passed; bulk conductivity remains unverified';
      el('transport-record').hidden = false;
      el('transport-parameters').textContent =
        `${p.atoms} atoms · ${format(p.box_lengths_A[2] / 10)} nm box length · ${format(p.reservoir_width_A)} Å initial reservoir width · ${p.timestep_fs} fs time step · ${p.reservoir_damping_ps} ps reservoir damping · ${format(data.energy.at(-1)![0])} ps measurement · reservoirs at ${1500 + p.half_difference} and ${1500 - p.half_difference} K.`;
      el('transport-seeds').textContent =
        `Executed random seeds: initial velocity ${p.random_seeds.velocity}; hot bath ${p.random_seeds.hot}; cold bath ${p.random_seeds.cold}.`;
      el('transport-verdict').textContent = failed.length
        ? `${failed.length} declared ${failed.length === 1 ? 'screen' : 'screens'} failed. Keep this result as a diagnostic; do not use it as a validated conductivity.`
        : 'The local screens passed. Size, gradient, sampling, and independent material checks are still required.';
      for (const [key, passed] of Object.entries(a.checks)) {
        const item = document.createElement('li');
        item.textContent = `${passed ? 'Passed' : 'Failed'}: ${labels[key] ?? key.replaceAll('_', ' ')}.`;
        el('transport-checks').append(item);
        if (!passed) {
          const failure = document.createElement('li');
          failure.textContent = labels[key] ?? key.replaceAll('_', ' ');
          el('transport-failures').append(failure);
        }
      }
      el('transport-diagnostic').textContent =
        `Diagnostic estimates: ${result.branches.map((b) => format(b.conductivity_W_per_mK)).join(' and ')} W/(m K) for the two paths. Their average is ${format(result.conductivity_W_per_mK)} W/(m K).`;
      showWorkedCalculation(data, el('transport-worked-terms'));
      el('transport-sampling').textContent =
        `Four block estimates: ${a.block_conductivities_W_per_mK.map(format).join(', ')} W/(m K). Relative block standard error: ${format(a.relative_block_standard_error === null ? null : a.relative_block_standard_error * 100)}%.`;
      el('transport-halves').textContent =
        `First ${time((Math.floor(data.profiles.length / 2) * 10000 * p.timestep_fs) / 1000)} ps: ${format(a.half_conductivities_W_per_mK[0])} W/(m K). Second half: ${format(a.half_conductivities_W_per_mK[1])} W/(m K). Difference between measurement halves: ${format(a.relative_half_change === null ? null : a.relative_half_change * 100)}%. The declared screen requires less than 20%.`;
      el('transport-half-inputs').replaceChildren();
      for (const [i, half] of a.half_estimates.entries()) {
        const item = document.createElement('li');
        const power =
          (Math.abs(half.hot_reservoir_slope_eV_per_ps) +
            Math.abs(half.cold_reservoir_slope_eV_per_ps)) /
          2;
        item.textContent = `${i === 0 ? 'First' : 'Second'} half: average reservoir power ${format(power)} eV/ps; interior gradients ${half.branches.map((b) => format(b.slope_K_per_A)).join(' and ')} K/Å; measured bath difference ${format(half.measured_reservoir_difference_K)} K.`;
        el('transport-half-inputs').append(item);
      }
      el('transport-balance').textContent =
        `Reservoir power imbalance: ${format(result.power_imbalance_fraction === null ? null : result.power_imbalance_fraction * 100)}%. Balanced power alone does not establish a steady, linear temperature profile.`;
      el('transport-conductance').textContent =
        `Measured baths: ${format(result.mean_hot_reservoir_temperature_K)} and ${format(result.mean_cold_reservoir_temperature_K)} K. Difference: ${format(result.measured_reservoir_difference_K)} K. Diagnostic conductance per area: ${format(result.reservoir_conductance_W_per_m2K === null ? null : result.reservoir_conductance_W_per_m2K / 1e9)} GW/(m² K).`;
      el('transport-conductance-blocks').textContent =
        `Four block conductances: ${a.block_reservoir_conductances_W_per_m2K.map((g) => format(g === null ? null : g / 1e9)).join(', ')} GW/(m² K). Block standard error: ${format(a.block_reservoir_conductance_standard_error_W_per_m2K === null ? null : a.block_reservoir_conductance_standard_error_W_per_m2K / 1e9)} GW/(m² K).`;
      slider.max = String(data.profiles.length - 1);
      draw();
      drawEnergy(data, el('transport-energy'));
      drawHalves(data, el('transport-half-profiles'));
      comparison.ready(data, selectedLabel, selectedUrl);
    } catch {
      comparison.failed();
      current = null;
      el('transport-record').hidden = true;
      el('transport-status').textContent =
        'The selected transport record could not be loaded. No transport result is shown.';
    } finally {
      select.disabled = false;
      materialPath.setLoading(false);
    }
  };
  for (const [id, value] of [
    ['transport-compare-perfect', 'l12final'],
    ['transport-compare-vacancy', 'l12vacancy1920'],
  ]) {
    el<HTMLButtonElement>(id).addEventListener('click', () => {
      if (select.disabled) return;
      select.value = value;
      void load();
    });
  }
  el('transport-vacancy-atoms').addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('[data-atomic-record=vacancy]')!.click();
    document.getElementById('open-atoms')!.click();
  });
  select.addEventListener('change', () => void load());
  await load();
}

function drawProfile(
  data: SicTransport,
  index: number | null,
  svg: HTMLElement,
  output: HTMLElement,
) {
  const mean = transportMean(data),
    window = index === null ? null : data.profiles[index],
    values = window?.values ?? mean.values;
  const length = data.parameters.box_lengths_A[2],
    temperatures = values.map((p) => p[1]);
  const low = Math.floor(Math.min(...temperatures) / 100) * 100,
    high = Math.ceil(Math.max(...temperatures) / 100) * 100;
  const x = (v: number) => 80 + (v / length) * 410,
    y = (v: number) => 195 - ((v - low) / (high - low || 1)) * 145;
  output.textContent = window
    ? `${time(window.endTimePs - (10000 * data.parameters.timestep_fs) / 1000)}–${time(window.endTimePs)} ps measurement window`
    : `Full average · 0–${time(data.energy.at(-1)![0])} ps`;
  svg.innerHTML = `<title>Temperature in kelvin against position in angstrom</title><rect class="hot-slab" x="80" y="35" width="${(410 * data.parameters.reservoir_width_A) / length}" height="160"/><rect class="cold-slab" x="285" y="35" width="${(410 * data.parameters.reservoir_width_A) / length}" height="160"/><text x="80" y="22">Hot</text><text x="285" y="22">Cold</text><path class="axis" d="M80 35V195H490"/><path class="curve" d="${path(values, x, y)}"/>${index === null ? mean.fits.map((fit) => `<path class="transport-fit" d="${path(fit, x, y)}"/>`).join('') : ''}<text x="75" y="55" text-anchor="end">${high} K</text><text x="75" y="195" text-anchor="end">${low} K</text><text x="80" y="216">0</text><text x="490" y="216" text-anchor="end">${format(length)}</text><text x="285" y="240" text-anchor="middle">Position / angstrom</text>`;
}

function drawEnergy(data: SicTransport, svg: HTMLElement) {
  const end = data.energy.at(-1)![0],
    max = Math.max(...data.energy.flatMap((row) => row.slice(1, 3))),
    min = Math.min(0, ...data.energy.flatMap((row) => row.slice(1, 3)));
  const x = (v: number) => 80 + (v / end) * 410,
    y = (v: number) => 195 - ((v - min) / (max - min || 1)) * 160;
  svg.innerHTML = `<title>Reservoir energy in electronvolt against measurement time in picoseconds</title><path class="axis" d="M80 35V195H490"/><path class="curve" d="${path(
    data.energy.map((row) => [row[0], row[1]]),
    x,
    y,
  )}"/><path class="transport-cold" d="${path(
    data.energy.map((row) => [row[0], row[2]]),
    x,
    y,
  )}"/><text x="75" y="40" text-anchor="end">${format(max)} eV</text><text x="75" y="195" text-anchor="end">${format(min)}</text><text x="80" y="216">0</text><text x="490" y="216" text-anchor="end">${format(end)}</text><text x="285" y="240" text-anchor="middle">Measurement time / ps</text>`;
}

function drawHalves(data: SicTransport, svg: HTMLElement) {
  const length = data.parameters.box_lengths_A[2];
  const profiles = data.analysis.half_estimates.map((half) =>
    half.mean_profile.map((row) => [row[1] * length, row[3]]),
  );
  const temperatures = profiles.flatMap((points) => points.map((p) => p[1]));
  const low = Math.floor(Math.min(...temperatures) / 100) * 100,
    high = Math.ceil(Math.max(...temperatures) / 100) * 100;
  const x = (v: number) => 80 + (v / length) * 410,
    y = (v: number) => 195 - ((v - low) / (high - low || 1)) * 145;
  svg.innerHTML = `<title>First and second half mean temperature profiles on a shared axis</title><path class="axis" d="M80 35V195H490"/><path class="curve" d="${path(profiles[0], x, y)}"/><path class="transport-cold" stroke-dasharray="6 4" d="${path(profiles[1], x, y)}"/><text x="75" y="55" text-anchor="end">${high} K</text><text x="75" y="195" text-anchor="end">${low} K</text><text x="80" y="216">0</text><text x="490" y="216" text-anchor="end">${format(length)}</text><text x="285" y="240" text-anchor="middle">Position / angstrom</text>`;
}

function drawFitRegion(data: SicTransport, trim: 0 | 1 | 2, svg: HTMLElement, output: HTMLElement) {
  const fit = transportFitRegion(data, trim),
    length = data.parameters.box_lengths_A[2];
  const temperatures = fit.values.map((p) => p[1]);
  const low = Math.floor(Math.min(...temperatures) / 100) * 100,
    high = Math.ceil(Math.max(...temperatures) / 100) * 100;
  const x = (v: number) => 80 + (v / length) * 410,
    y = (v: number) => 195 - ((v - low) / (high - low || 1)) * 145;
  output.textContent = `${8 - 2 * trim} bins per path: ${format(fit.mean)} W/(m K). Change from the original estimate: ${format(fit.relativeChange === null ? null : fit.relativeChange * 100)}%. Slopes: ${fit.branches.map((b) => format(b.slope)).join(' and ')} K/Å. R²: ${fit.branches.map((b) => format(b.r2)).join(' and ')}.`;
  svg.innerHTML = `<title>Full mean profile and selected fit bins</title><path class="axis" d="M80 35V195H490"/><path class="curve" d="${path(fit.values, x, y)}"/>${fit.branches.map((b) => `<path class="transport-fit" d="${path(b.line, x, y)}"/>${b.points.map((p) => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="4" fill="currentColor"/>`).join('')}`).join('')}<text x="75" y="55" text-anchor="end">${high} K</text><text x="75" y="195" text-anchor="end">${low} K</text><text x="80" y="216">0</text><text x="490" y="216" text-anchor="end">${format(length)}</text><text x="285" y="240" text-anchor="middle">Position / angstrom</text>`;
}
