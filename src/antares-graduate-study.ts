import { equationButton } from './antares-derivations.js';

export function blockStudy(values: readonly number[], width: number) {
  if (values.length < 4 || !values.every(Number.isFinite))
    throw new Error('Supply at least four finite observations.');
  if (
    !Number.isInteger(width) ||
    width < 1 ||
    values.length % width !== 0 ||
    values.length / width < 4
  )
    throw new Error('Use equal blocks with at least four complete blocks.');
  const means = Array.from(
    { length: values.length / width },
    (_, i) => values.slice(i * width, (i + 1) * width).reduce((a, b) => a + b, 0) / width,
  );
  const mean = means.reduce((a, b) => a + b, 0) / means.length;
  const variance = means.reduce((a, b) => a + (b - mean) ** 2, 0) / (means.length - 1);
  return { means, mean, standardError: Math.sqrt(variance / means.length) };
}
const paragraph = (text: string) => `<p>${text}</p>`;
const section = (title: string, text: string) =>
  `<section class="chapter-section"><h3>${title}</h3>${text}</section>`;
export function graduateTransportTheory() {
  return (
    '<article id="graduate-transport-theory" class="chapter-reading"><h2>Establish what this finite cell measures</h2>' +
    paragraph(
      'The study asks whether the stated SiC model supports a reproducible conductivity estimate. It then asks where that estimate can enter an engineering calculation.',
    ) +
    section(
      'Connect atomic forces to heat diffusion',
      paragraph(
        'An interatomic potential U assigns energy to atomic positions. Its negative spatial derivative gives force. Numerical integration advances positions and velocities; it does not calculate electronic states.',
      ) +
        paragraph(
          'Near equilibrium, displacement from each lattice site gives coupled oscillations. The mass-weighted energy curvature determines their frequencies and vibration patterns. These collective vibrations carry energy through the crystal.',
        ) +
        equationButton('graduate-phonons', 'U ≈ U₀ + ½uᵀΦu; D(q)e = ω²e') +
        paragraph(
          'A phonon is a quantum of lattice vibration. Classical dynamics instead samples continuous vibration energies. Anharmonic forces couple vibrations and redistribute energy. Defects and boundaries change this transport.',
        ) +
        paragraph(
          'The kinetic estimate κ ≈ C v ℓ/3 relates volumetric heat capacity C, representative speed v, and scattering length ℓ. It assumes isotropic transport. A real crystal requires contributions from many vibration modes.',
        ) +
        equationButton('graduate-bte', 'καβ = (1/V)Σ Cλ vλα vλβ τλ') +
        paragraph(
          'Mode heat capacity Cλ measures a mode’s energy change per kelvin. Group velocity vλ gives energy propagation speed. Relaxation time τλ describes a simplified collision response.',
        ) +
        paragraph(
          'If the cell length approaches a mode’s scattering length, boundaries can limit transport before intrinsic collisions do. Length dependence then has a physical interpretation.',
        ) +
        paragraph(
          'Classical equipartition does not reproduce quantum mode populations at low temperature. A potential can reproduce lattice geometry while giving incorrect vibration frequencies or scattering. Temperature stability cannot test that error.',
        ) +
        equationButton('graduate-continuity', '∂u/∂t + ∇·J = 0; J = −κ∇T') +
        paragraph(
          'Here u is energy per volume and J is heat flux. Local temperature and a diffusive constitutive law require suitable spatial and temporal averaging. Short cells can violate that scale separation.',
        ),
    ) +
    section(
      'Derive the two-path estimator and its boundary',
      paragraph(
        'In a steady cell, the energy added by one reservoir must leave through the other. Equal periodic paths share this power only under symmetry. Opposite gradient signs identify the two directions.',
      ) +
        paragraph(
          'The current estimator assumes equal path powers P/2. Compare both fitted gradients before averaging conductivity. Unequal branches challenge that assumption; agreement alone does not prove equal microscopic currents.',
        ) +
        paragraph(
          'Fit reservoir energy against time for P. Fit temperature against position for each interior gradient. Exclude reservoir regions before analysis, and retain the original fit when testing alternative regions.',
        ) +
        equationButton('transport', 'κ₁ = P/(2A|g₁|); κ₂ = P/(2A|g₂|); κ = (κ₁ + κ₂)/2') +
        paragraph(
          'Length-dependent conductivity can indicate non-diffusive transport or reservoir influence. A good straight-line temperature fit does not exclude either cause. Inspect residuals and compare geometry controls.',
        ),
    ) +
    section(
      'Choose between driven and equilibrium methods',
      paragraph(
        'The present calculation imposes hot and cold reservoirs. It measures the resulting energy flow and temperature profile. This is a nonequilibrium molecular-dynamics method.',
      ) +
        equationButton('graduate-green-kubo', 'κxx = V/(kB T²) ∫₀∞ ⟨Jx(0)Jx(t)⟩ dt') +
        paragraph(
          'An equilibrium Green–Kubo calculation instead measures spontaneous heat-flux fluctuations. It requires a correct microscopic heat current and a stable correlation integral. It is a separate implementation, not a checkbox on these records.',
        ) +
        paragraph(
          'Agreement between both methods can test implementation and sampling. Shared force-field errors remain. Use the driven method here because its reservoirs and spatial gradients are directly available.',
        ),
    ) +
    '</article>'
  );
}
export function graduateTransportStudy() {
  return (
    '<article id="graduate-transport-study" class="chapter-reading"><h2>Defend a conductivity estimate</h2>' +
    paragraph(
      'Start with the reference crystal. Delay vacancy comparisons until the reference method has a defensible error budget. A failed qualification can be the correct conclusion.',
    ) +
    section(
      'Reproduce the calculation before changing it',
      paragraph(
        'The downloadable recipe identifies the runner, environment, potential hash, preparation, drive, and measurement stages. Preserve these files with the raw outputs. Record hardware and engine versions.',
      ) +
        paragraph(
          '<a href="/data/antares-sic-run-recipe.txt" download>Download the run recipe</a>. Run its unchanged reference first. Compare raw reservoir slopes, fitted gradients, atom count, and geometry before comparing final conductivity.',
        ) +
        paragraph(
          'The runner accepts --timestep-fs and defaults to 0.075 fs. Halving it requires twice as many steps for each matched stage. Preserve elapsed physical time.',
        ) +
        paragraph(
          'Relax volume before fixing the transport cell. Explain the target pressure and temperature. Check density, stress, temperature, and energy histories before discarding preparation data.',
        ) +
        paragraph(
          'The Langevin reservoir adds drag and random forces. Its damping time sets bath coupling, not integration accuracy. Its energy tally measures exchanged energy; target temperature is not measured bath temperature.',
        ),
    ) +
    section(
      'Test one source of error at a time',
      `<table><thead><tr><th>Change</th><th>Question</th><th>Keep fixed</th></tr></thead><tbody>
 <tr><td>Integration step</td><td>Does discretization change the observables?</td><td>Physical duration and preparation protocol</td></tr>
 <tr><td>Discarded interval and duration</td><td>Has the profile stopped drifting?</td><td>Geometry, force field, and baths</td></tr>
 <tr><td>Seed block</td><td>Does a new trajectory reproduce the result?</td><td>Protocol and endpoint</td></tr>
 <tr><td>Bath temperature difference</td><td>Is the response locally linear?</td><td>Mean temperature and coupling</td></tr>
 <tr><td>Damping and reservoir width</td><td>Do boundaries control the estimate?</td><td>Interior geometry where possible</td></tr>
 <tr><td>Length and cross section</td><td>Does finite geometry change transport?</td><td>Physical reservoir width and material state</td></tr>
 </tbody></table>` +
        paragraph(
          'Declare comparison tolerances before examining the new result. Use independent preparation and disjoint random seeds for repeats. A longer prefix of one trajectory is not another repeat.',
        ) +
        paragraph(
          'Use the existing record selector and fit-region controls to inspect these comparisons. Write a prediction before selecting each control. Explain why the observation supports or rejects that prediction.',
        ),
    ) +
    section(
      'Estimate sampling error without counting correlated frames twice',
      paragraph(
        'Consecutive observations share atomic history. Their correlation reduces the information relative to independent samples. A small error from treating every frame independently can therefore be misleading.',
      ) +
        equationButton('graduate-correlation', 'g = 1 + 2Σρ(lag); Neff ≈ N/g; SE(mean) ≈ s/√Neff') +
        paragraph(
          'These relations assume a stationary process and a meaningful correlation estimate. A drifting trajectory has no defensible stationary sampling error. Long correlation tails need longer records.',
        ) +
        paragraph(
          'Block averaging groups consecutive observations before estimating the mean error. Increase block duration and compare errors. A plateau with enough blocks supports a decorrelation scale; it does not prove independence.',
        ) +
        paragraph(
          'The calculator below uses an assumed series. It demonstrates arithmetic, not uncertainty for the selected MD record. For conductivity, recompute slopes and gradients within matched time blocks. The downloaded recipe gives the study_transport_blocks.py command.',
        ) +
        `<label for="graduate-series">Ordered scalar observations, separated by commas</label><textarea id="graduate-series" rows="3">1,1,1,1,3,3,3,3,1,1,1,1,3,3,3,3</textarea><label for="graduate-block">Observations per block</label><select id="graduate-block"><option>1</option><option>2</option><option>4</option></select><p id="graduate-block-result" role="status"></p>` +
        paragraph(
          'Keep both paths and reservoir histories together when resampling. They share a trajectory. Report the estimator, block duration, retained duration, and number of independent preparations.',
        ) +
        paragraph(
          'Within-run sampling error, between-run variation, size effects, and potential error are different quantities. Do not combine them into one confidence interval without an explicit statistical model.',
        ),
    ) +
    section(
      'Compare material evidence before using the result',
      paragraph(
        'Match crystal structure, temperature, density, isotope content, defects, and measurement direction. Distinguish a single crystal from a polycrystalline coating. Grain boundaries can change transport.',
      ) +
        paragraph(
          'Record the primary experimental source, extraction method, reported error, and specimen details. Compare like conditions before discussing agreement. An unmatched literature number is context, not validation.',
        ) +
        paragraph(
          'A classical-potential calculation omits explicit electronic excitation and irradiation history. It cannot establish coating retention, swelling, or service life. Explain each omitted mechanism relevant to the proposed application.',
        ),
    ) +
    section(
      'Carry an admissible range into the thermal model',
      equationButton('thermal', 'ΔTmax = QL/(κmin A); marginmin = Tlimit − Th − ΔTmax') +
        paragraph(
          'For positive Q, L, and A, the lowest admissible conductivity gives the largest slab temperature rise. Use that endpoint to test a requirement.',
        ) +
        paragraph(
          'A conductivity range is admissible only for its stated material and temperature conditions. If no range is qualified, report that the thermal decision remains open. Do not substitute a finite-cell mean.',
        ) +
        paragraph(
          'When κ varies with temperature, the constant-property slab equation is insufficient. Integrate Fourier’s law across the actual temperature range. Separate contact resistance from material conductivity.',
        ),
    ) +
    section(
      'Submit a reproducible engineering argument',
      `<ol><li>State the material, conditions, observable, and decision.</li><li>Derive the estimator and identify every assumption.</li><li>Archive input files, raw outputs, hashes, and analysis commands.</li><li>Plot fit residuals, time windows, block errors, and controlled comparisons.</li><li>Separate numerical convergence, sampling, size dependence, and physical validation.</li><li>Predict one discriminating new calculation, then run and analyze it.</li><li>Propagate an admissible property range, or explain why none exists.</li><li>Ask an independent reviewer to reproduce one estimate and challenge the decision.</li></ol>` +
        paragraph(
          'The deliverable is a technical report with executable analysis. Page completion and passing software tests do not establish graduate competence. The report must survive reproduction and technical review.',
        ),
    ) +
    section(
      'Primary methods references',
      paragraph(
        '<a href="https://docs.lammps.org/Howto_kappa.html">LAMMPS thermal-conductivity methods</a>; <a href="https://docs.lammps.org/fix_langevin.html">Langevin reservoir and energy tally</a>; <a href="https://doi.org/10.1103/PhysRevB.71.035211">Erhart and Albe: the SiC potential</a>; <a href="https://doi.org/10.1063/1.457480">Flyvbjerg and Petersen: correlated-data error estimates</a>.',
      ),
    ) +
    '</article>'
  );
}
export function mountGraduateStudy(root: HTMLElement) {
  const series = root.querySelector<HTMLTextAreaElement>('#graduate-series')!;
  const width = root.querySelector<HTMLSelectElement>('#graduate-block')!;
  const result = root.querySelector<HTMLElement>('#graduate-block-result')!;
  const update = () => {
    try {
      const tokens = series.value.trim().split(/[\s,]+/);
      if (tokens.some((x) => x === '')) throw new Error('Supply numeric observations.');
      const study = blockStudy(tokens.map(Number), Number(width.value));
      result.textContent = `${study.means.length} blocks; mean ${study.mean.toFixed(4)}; estimated standard error ${study.standardError.toFixed(4)}. This calculation does not test stationarity or block independence.`;
    } catch (error) {
      result.textContent = (error as Error).message;
    }
  };
  series.addEventListener('input', update);
  width.addEventListener('change', update);
  update();
}
