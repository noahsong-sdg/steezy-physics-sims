import { STATIC_KATEX } from 'virtual:xlight-katex';
import {
  DEFAULT_XLIGHT_STATE,
  REDUNDANT_INJECTOR_CAPEX_MUSD,
  SUBSTRATE_PROPERTIES,
  XLIGHT_PRESETS,
  buildXLightExportPayload,
  evaluateLiveFelPerturbation,
  evaluateMirrorSubstrates,
  evaluateScannerSweep,
  evaluateXLightState,
  getExplorerData,
  getOpticsData,
  getStudyData,
  getVerificationChecks,
  hasXLightDataset,
  liveFelInputForGridState,
  loadXLightDataset,
  type CavityTech,
  type LiveFelPerturbationInput,
  type StudySweepId,
  type SubstrateKey,
  type WavelengthNm,
  type XLightEvaluation,
  type XLightState,
} from './xlight-model.js';
import {
  fmtMusd,
  fmtMusdExact,
  renderErlSchematicSvg,
  renderStrehlCeilingSvg,
  renderTcoCurveSvg,
  renderThermalBumpSvg,
  type SchematicSubsystemId,
} from './xlight-charts.js';

type OpticsViewMode = 'live' | 'normal-150' | 'grazing-600';

const GOVERNING_EQUATIONS: readonly { title: string; tex: string; caption: string }[] = [
  {
    title: 'Planar undulator resonance',
    tex: String.raw`\lambda_r = \frac{\lambda_u}{2\gamma^2}\left(1 + \frac{K^2}{2}\right)`,
    caption: 'Sets electron beam energy E = γ mₑc² for λ_u = 20 mm and K = 1.4 (~638 MeV at 13.5 nm, ~906 MeV at 6.7 nm).',
  },
  {
    title: '1D Pierce gain length & 3D Ming Xie degradation',
    tex: String.raw`L_{G0} = \frac{\lambda_u}{4\pi\sqrt{3}\,\rho}, \qquad L_G = L_{G0}\left[1 + \Lambda(\eta_d, \eta_\varepsilon, \eta_\gamma)\right]`,
    caption: 'Couples diffraction, normalized emittance (0.4 mm·mrad), and slice energy spread (0.15 MeV) to SASE saturation.',
  },
  {
    title: 'SRF cryogenic heat load & Carnot wall-plug power',
    tex: String.raw`P_{\text{cryo}} = \left(\frac{E_{\text{acc}}^2}{(R/Q)\,Q_0}\,L_{\text{act}} + Q_{\text{stat}} + Q_{\text{HOM}}\right)\frac{300 - T_{\text{op}}}{\eta_C\,T_{\text{op}}}`,
    caption: 'Compares 2.0 K bulk Nb (18 MV/m, Q₀ = 2.5×10¹⁰) against 4.2 K Nb₃Sn (15 MV/m, Q₀ = 1.5×10¹⁰).',
  },
  {
    title: 'Hofstaetter–Bazarov dipole BBU threshold',
    tex: String.raw`I_{\text{BBU}} = \frac{2\,\bar{E}}{k_{\text{HOM}}\,(R/Q)_\perp Q_{\text{HOM}}\,|T_{12}|\,N_{\text{pass}}\sqrt{N_{\text{cav}}}}`,
    caption: 'Bounds recirculating average current against multi-pass dipole beam breakup instability.',
  },
  {
    title: 'Grazing-incidence optical path error & Maréchal Strehl',
    tex: String.raw`\text{OPD}_{\text{rms}} = 2\,\sigma_{u_z}\sin\theta_g, \qquad S = \exp\!\left[-\left(\frac{2\pi\,\text{OPD}_{\text{rms}}}{\lambda}\right)^2\right] \ge 0.80`,
    caption: 'Axisymmetric quadratic thermo-elastic FE displacement u_z(r) across the 2σ beam aperture.',
  },
  {
    title: '15-year fab TCO with common-mode downtime exposure',
    tex: String.raw`\text{TCO}_{15} = \text{CapEx} + 15\left(C_{\text{elec}} + C_{\text{O\&M}} + N\cdot 8760\,(1 - A)\,c_{\text{down}}\right)`,
    caption: 'Single-point ERL outages halt all N scanners simultaneously; availability above 93% adds a $27.5M hot-spare injector.',
  },
];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function subsystemDetails(id: SchematicSubsystemId, ev: XLightEvaluation): { title: string; body: string; stats: [string, string][] } {
  const isNb3Sn = ev.state.cavity === 'Nb3Sn';
  switch (id) {
    case 'injector':
      return {
        title: ev.redundantInjector ? 'Dual Photocathode Injector (Hot-Spare Active)' : 'Single Photocathode Injector',
        body: ev.redundantInjector
          ? `Availability exceeds the ${(getExplorerData().redundancy_threshold * 100).toFixed(0)}% redundancy threshold, engaging a hot-spare injector (+$${REDUNDANT_INJECTOR_CAPEX_MUSD.toFixed(1)}M CapEx including balance-of-plant) to prevent single-point gun or laser failures from halting all ${ev.state.nScanners} scanners.`
          : `Running a single 10 MeV injector saves $${REDUNDANT_INJECTOR_CAPEX_MUSD.toFixed(1)}M upfront, but any cathode or drive-laser trip stops every scanner simultaneously — costing ${fmtMusd(ev.erlDowntimeMusd)} over 15 years at $${ev.state.downtimePenaltyKUsdHr}k/scanner-hr.`,
        stats: [
          ['Availability', `${ev.state.erlAvailabilityPct.toFixed(1)}%`],
          ['Injector mode', ev.redundantInjector ? 'N + 1 Hot-Spare' : 'Single String'],
          ['15-yr downtime cost', fmtMusd(ev.erlDowntimeMusd)],
          ['Unscheduled outage', `${Math.round(ev.erlDowntimeHrsYr).toLocaleString('en-US')} scanner-hr/yr`],
        ],
      };
    case 'linac':
      return {
        title: isNb3Sn ? '4.2 K Nb₃Sn 2-Pass SRF Linac' : '2.0 K Bulk Nb 2-Pass SRF Linac',
        body: isNb3Sn
          ? `Operating Nb₃Sn cavities at 4.2 K cuts cryogenic wall-plug power by ${ev.cavityComparison.cryoReductionPct.toFixed(1)}% relative to 2.0 K bulk Nb (${ev.cavityComparison.nb3SnCryoMw.toFixed(2)} MW vs. ${ev.cavityComparison.nbCryoMw.toFixed(2)} MW). Because cryogenics account for ${ev.cryoSharePct.toFixed(1)}% of total ERL wall-plug power, lower gradient (15 vs. 18 MV/m) and a 25% cryomodule premium shift 15-year TCO by ${ev.cavityComparison.tcoDeltaMusd >= 0 ? '+' : ''}${fmtMusd(ev.cavityComparison.tcoDeltaMusd)}.`
          : `Superfluid 2.0 K bulk niobium cavities accelerate the CW electron beam across two passes to resonance, then decelerate the spent beam on the return pass to recover RF energy before the 10 MeV beam dump. Cryogenics draw ${ev.cryoWallMw.toFixed(2)} MW (${ev.cryoSharePct.toFixed(1)}% of total ERL wall-plug power).`,
        stats: [
          ['Cryoplant wall-plug', `${ev.cryoWallMw.toFixed(2)} MW`],
          ['Total ERL wall-plug', `${ev.erlWallMw.toFixed(2)} MW`],
          ['LPP wall-plug (N tools)', `${ev.lppWallMw.toFixed(1)} MW`],
          ['Power reduction', `${ev.powerReductionFactor.toFixed(1)}×`],
        ],
      };
    case 'undulator':
      return {
        title: `Planar Undulator (${ev.state.wavelengthNm} nm ${ev.state.wavelengthNm === 13.5 ? 'EUV' : 'BEUV'})`,
        body: `A 20 mm-period cryo-permanent-magnet undulator (K = 1.4) converts electron beam power into coherent CW ${ev.state.wavelengthNm} nm light. Repetition rate scales linearly with fab demand so one accelerator supplies ${ev.sourcePowerKw.toFixed(1)} kW at the undulator exit while staying hundreds of times below the dipole BBU threshold.`,
        stats: [
          ['Wavelength', `${ev.state.wavelengthNm} nm`],
          ['Required FEL output', `${ev.sourcePowerKw.toFixed(1)} kW`],
          ['Delivered IF total', `${ev.ifTotalKw.toFixed(1)} kW`],
          ['Beamline efficiency', `${(ev.etaBeamline * 100).toFixed(1)}%`],
        ],
      };
    case 'splitter':
      return {
        title: 'First 123 K Cryo-Si 10° Grazing Splitter (M1)',
        body: ev.diffractionLimited
          ? `The first grazing-incidence splitter intercepts the full ${ev.sourcePowerKw.toFixed(1)} kW FEL beam and absorbs ${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W. Cooling single-crystal silicon to its 123 K zero-CTE crossing (0.02 ppm/K, k = 600 W/(m·K)) holds the wavefront at Strehl ${ev.strehl.toFixed(3)} — above the 0.80 Maréchal diffraction limit.`
          : `At ${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed on the first 10° grazing mirror, even 123 K cryo-Si drops to Strehl ${ev.strehl.toFixed(3)} (below 0.80). Splitting the fab into two 8–12 scanner ERL modules or moving to < 5° grazing incidence restores diffraction-limited beam quality.`,
        stats: [
          ['Absorbed power', `${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W`],
          ['Maréchal Strehl', `${ev.strehl.toFixed(3)} (${ev.diffractionLimited ? 'Pass' : 'Exceeds limit'})`],
          ['Substrate', 'Cryo-Si (123 K)'],
          ['Grazing angle', '10° Ru-coated'],
        ],
      };
    case 'switchyard':
      return {
        title: `Binary Beam Switchyard → ${ev.state.nScanners} Scanners`,
        body: `Each scanner branch traverses ${ev.nGrazingMirrors} grazing-incidence steering/splitting bounces plus one final normal-incidence multilayer mirror (${ev.state.wavelengthNm === 13.5 ? 'Mo/Si, R = 68%' : 'La/B₄C, R = 44%'}) to deliver ${ev.state.powerW} W to the scanner intermediate focus (IF).`,
        stats: [
          ['Scanners fed', String(ev.state.nScanners)],
          ['Power per scanner IF', `${ev.state.powerW} W`],
          ['Grazing bounces', String(ev.nGrazingMirrors)],
          ['End-to-end η', `${(ev.etaBeamline * 100).toFixed(1)}%`],
        ],
      };
  }
}

export function mountXLightApp(host: HTMLElement): () => void {
  let disposed = false;
  let exportUrl: string | undefined;

  const renderMountedApp = () => {
    let state: XLightState = { ...DEFAULT_XLIGHT_STATE };
    let perturbationState: LiveFelPerturbationInput = liveFelInputForGridState(state.wavelengthNm, state.cavity);
    let selectedSubsystem: SchematicSubsystemId = 'splitter';
    let opticsMode: OpticsViewMode = 'live';
    let selectedSubstrate: SubstrateKey = 'CryoSi_123K';
    let selectedSweepTab: StudySweepId = 'sweep_13p5_600W';

    const opticsData = getOpticsData();
    const studyData = getStudyData();
    const verificationChecks = getVerificationChecks();
    const cryoGain = Math.round(opticsData.verification.cryo_si_bump_reduction_vs_sic);

  host.innerHTML = `
    <div class="xl-page">
      <header class="xl-hero" id="top">
        <p class="xl-eyebrow">Coupled FEL Physics · SRF Cryogenics · Thermo-Elastic Optics · Fab Economics</p>
        <h1>xLight SRF-ERL EUV Free-Electron Laser</h1>
        <p class="xl-lead">
          When does a single central superconducting Energy-Recovery-Linac (ERL) Free-Electron Laser beat standalone
          ASML-class Sn-droplet LPP sources? Every physical readout below selects an exact precomputed state from the
          1,280-point coupled Python solver grid, paired with live single-point-of-failure downtime projection.
        </p>

        <div class="xl-presets" role="group" aria-label="Operating scenarios">
          ${XLIGHT_PRESETS.map(
            (p) =>
              `<button type="button" class="xl-preset-btn" data-preset="${p.id}" title="${escapeHtml(p.summary)}">${escapeHtml(p.label)}</button>`,
          ).join('')}
        </div>

        <div class="xl-kpi-strip" aria-live="polite">
          <div class="xl-kpi">
            <span class="xl-kpi-label">15-year net TCO advantage</span>
            <output class="xl-kpi-val" id="xl-kpi-delta"></output>
            <span class="xl-kpi-sub" id="xl-kpi-delta-sub"></span>
          </div>
          <div class="xl-kpi">
            <span class="xl-kpi-label">Source wall-plug power</span>
            <output class="xl-kpi-val" id="xl-kpi-power"></output>
            <span class="xl-kpi-sub" id="xl-kpi-power-sub"></span>
          </div>
          <div class="xl-kpi">
            <span class="xl-kpi-label">1st Cryo-Si splitter Strehl</span>
            <output class="xl-kpi-val" id="xl-kpi-strehl"></output>
            <span class="xl-kpi-sub" id="xl-kpi-strehl-sub"></span>
          </div>
          <div class="xl-kpi">
            <span class="xl-kpi-label">Cryo-Si vs. CVD SiC bump</span>
            <output class="xl-kpi-val">${cryoGain}×</output>
            <span class="xl-kpi-sub">1.22 nm vs. 255.4 nm at 150 W normal Mo/Si</span>
          </div>
        </div>
      </header>

      <section class="xl-section" id="explorer" aria-labelledby="xl-explorer-heading">
        <div class="xl-section-head">
          <div>
            <p class="xl-eyebrow">01 · Interactive 15-Year Fab TCO &amp; SPOF Frontier</p>
            <h2 id="xl-explorer-heading">Scanner count, availability, wavelength, and SRF cavity trade-offs</h2>
          </div>
          <button type="button" class="xl-export-btn" id="xl-export-json">Export JSON record</button>
        </div>

        <div class="xl-explorer-grid">
          <div class="xl-controls-card">
            <div class="xl-ctl">
              <label for="xl-sl-n"><span>Fab EUV scanner count</span><output id="xl-out-n" for="xl-sl-n"></output></label>
              <input id="xl-sl-n" type="range" min="1" max="20" step="1" value="${state.nScanners}" />
            </div>

            <div class="xl-ctl">
              <label for="xl-sl-p"><span>EUV power per scanner at IF</span><output id="xl-out-p" for="xl-sl-p"></output></label>
              <input id="xl-sl-p" type="range" min="300" max="1800" step="100" value="${state.powerW}" />
            </div>

            <div class="xl-ctl">
              <label for="xl-sl-av"><span>Central ERL availability (LPP = 93.0%)</span><output id="xl-out-av" for="xl-sl-av"></output></label>
              <input id="xl-sl-av" type="range" min="85" max="99" step="0.5" value="${state.erlAvailabilityPct}" />
              <div class="xl-injector-badge" id="xl-injector-badge"></div>
            </div>

            <div class="xl-ctl">
              <label for="xl-sl-down"><span>Lost wafer margin penalty</span><output id="xl-out-down" for="xl-sl-down"></output></label>
              <input id="xl-sl-down" type="range" min="0" max="50" step="5" value="${state.downtimePenaltyKUsdHr}" />
            </div>

            <div class="xl-ctl-row">
              <div class="xl-ctl">
                <span class="xl-ctl-title">Wavelength</span>
                <div class="xl-pill-group" role="group" aria-label="Wavelength">
                  <button type="button" data-wl="13.5" aria-pressed="true">13.5 nm EUV</button>
                  <button type="button" data-wl="6.7" aria-pressed="false">6.7 nm BEUV</button>
                </div>
              </div>

              <div class="xl-ctl">
                <span class="xl-ctl-title">SRF Cavity (2-Pass ERL)</span>
                <div class="xl-pill-group" role="group" aria-label="SRF Cavity Technology">
                  <button type="button" data-srf="Nb" aria-pressed="true">2.0 K Bulk Nb</button>
                  <button type="button" data-srf="Nb3Sn" aria-pressed="false">4.2 K Nb₃Sn</button>
                </div>
              </div>
            </div>

            <div class="xl-cavity-note" id="xl-cavity-note"></div>
          </div>

          <div class="xl-results-col">
            <div class="xl-bars-card">
              <h3>15-year fab TCO composition (Hardware + Ops vs. Downtime)</h3>
              <div class="xl-stacked-bars" id="xl-stacked-bars"></div>
              <div class="xl-legend">
                <span><i class="xl-swatch xl-swatch-lpp"></i>Sn-LPP Hardware + Ops</span>
                <span><i class="xl-swatch xl-swatch-erl"></i>SRF-ERL Hardware + Ops</span>
                <span><i class="xl-swatch xl-swatch-down"></i>Unscheduled Downtime</span>
              </div>
              <div class="xl-verdict" id="xl-verdict"></div>
            </div>

            <div class="xl-chart-card">
              <div class="xl-chart-head">
                <h3>15-year TCO crossover across N = 1–20 scanners</h3>
                <div class="xl-legend-inline">
                  <span><i class="xl-swatch xl-swatch-lpp"></i>LPP total</span>
                  <span><i class="xl-swatch xl-swatch-erl-total"></i>ERL total</span>
                  <span><i class="xl-swatch xl-swatch-erl"></i>ERL hw+ops</span>
                </div>
              </div>
              <div id="xl-tco-curve"></div>
            </div>

            <div class="xl-metrics-grid">
              <div class="xl-metric">
                <span>Required FEL source power</span>
                <output id="xl-m-src"></output>
              </div>
              <div class="xl-metric">
                <span>Cryoplant wall-plug power</span>
                <output id="xl-m-cryo"></output>
              </div>
              <div class="xl-metric">
                <span>Hardware + ops crossover</span>
                <output id="xl-m-hw-be"></output>
              </div>
              <div class="xl-metric">
                <span>Total TCO crossover</span>
                <output id="xl-m-tot-be"></output>
              </div>
            </div>
          </div>
        </div>

        <div class="xl-bars-card" id="xl-live-perturbation" style="margin-top:20px" aria-labelledby="xl-pert-heading">
          <div class="xl-chart-head">
            <div>
              <p class="xl-eyebrow" style="margin-bottom:4px">Live Physics Perturbation · Analytical Ming Xie 3D + SRF</p>
              <h3 id="xl-pert-heading">Continuously perturb FEL &amp; SRF parameters off the canonical grid</h3>
            </div>
            <button type="button" class="xl-export-btn" id="xl-pert-reset">Reset to grid point</button>
          </div>
          <p class="xl-chart-caption" id="xl-pert-context"></p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px 20px;margin-bottom:16px">
            <div class="xl-ctl">
              <label for="xl-sl-k"><span>Undulator parameter K</span><output id="xl-out-k" for="xl-sl-k"></output></label>
              <input id="xl-sl-k" type="range" min="0.8" max="2.4" step="0.02" value="${perturbationState.undulatorK}" />
            </div>
            <div class="xl-ctl">
              <label for="xl-sl-emit"><span>Normalized emittance εₙ</span><output id="xl-out-emit" for="xl-sl-emit"></output></label>
              <input id="xl-sl-emit" type="range" min="0.15" max="1.5" step="0.05" value="${perturbationState.normEmittanceUm}" />
            </div>
            <div class="xl-ctl">
              <label for="xl-sl-q0"><span>SRF cavity quality factor Q₀</span><output id="xl-out-q0" for="xl-sl-q0"></output></label>
              <input id="xl-sl-q0" type="range" min="0.5" max="5.0" step="0.1" value="${perturbationState.srfQ0_1e10}" />
            </div>
            <div class="xl-ctl">
              <label for="xl-sl-eacc"><span>SRF accelerating gradient E_acc</span><output id="xl-out-eacc" for="xl-sl-eacc"></output></label>
              <input id="xl-sl-eacc" type="range" min="10" max="28" step="0.5" value="${perturbationState.srfGradientMVm}" />
            </div>
          </div>
          <div class="xl-metrics-grid" aria-live="polite">
            <div class="xl-metric">
              <span>Resonance λᵣ (vs. 13.5 nm)</span>
              <output id="xl-p-lambda"></output>
            </div>
            <div class="xl-metric">
              <span>1D Pierce ρ / L_G0</span>
              <output id="xl-p-1d"></output>
            </div>
            <div class="xl-metric">
              <span>3D Ming Xie L_G3D / L_sat</span>
              <output id="xl-p-3d"></output>
            </div>
            <div class="xl-metric">
              <span>Saturation peak power</span>
              <output id="xl-p-psat"></output>
            </div>
            <div class="xl-metric">
              <span>SRF RF cryo wall (∝ 1/Q₀)</span>
              <output id="xl-p-cryo"></output>
            </div>
          </div>
        </div>
      </section>

      <section class="xl-section" id="optics" aria-labelledby="xl-optics-heading">
        <div class="xl-section-head">
          <div>
            <p class="xl-eyebrow">02 · 2-Pass SRF-ERL Architecture &amp; 123 K Cryo-Si Optics</p>
            <h2 id="xl-optics-heading">From energy-recovering accelerator to diffraction-limited mirrors</h2>
          </div>
        </div>

        <div class="xl-schematic-card">
          <div class="xl-schematic-layout">
            <div class="xl-schematic-stage" id="xl-schematic-host"></div>
            <aside class="xl-subsystem-panel" id="xl-subsystem-panel" aria-live="polite"></aside>
          </div>
        </div>

        <div class="xl-optics-grid">
          <div class="xl-chart-card">
            <div class="xl-chart-head">
              <h3>Thermal bump &amp; Maréchal Strehl across mirror substrates</h3>
              <div class="xl-pill-group xl-pill-compact" role="group" aria-label="Mirror load condition">
                <button type="button" data-optics-mode="live" aria-pressed="true">Live 10° M1</button>
                <button type="button" data-optics-mode="normal-150" aria-pressed="false">Normal Mo/Si · 150 W</button>
                <button type="button" data-optics-mode="grazing-600" aria-pressed="false">10° Splitter · 600 W</button>
              </div>
            </div>
            <p class="xl-chart-caption" id="xl-optics-caption"></p>
            <div id="xl-bump-chart"></div>
            <div class="xl-substrate-callout" id="xl-substrate-callout"></div>
          </div>

          <div class="xl-chart-card">
            <div class="xl-chart-head">
              <h3>Cryo-Si (123 K) modular ceiling across N = 1–20 scanners</h3>
              <span class="xl-ceiling-tag" id="xl-ceiling-tag"></span>
            </div>
            <p class="xl-chart-caption">
              Even at silicon’s 123 K zero-CTE crossing, absorbed power on the first 10° grazing splitter scales past
              3 kW above N = 12–16 scanners, pushing Strehl below 0.80 and favouring 8–12 scanner ERL modules or
              &lt; 5° grazing incidence.
            </p>
            <div id="xl-strehl-curve"></div>
          </div>
        </div>

        <div class="xl-table-card">
          <h3 id="xl-mirror-table-title">Axisymmetric thermo-elastic FE comparison</h3>
          <div class="xl-scroll">
            <table class="xl-table">
              <thead>
                <tr>
                  <th scope="col">Substrate</th>
                  <th scope="col">k (W/m·K)</th>
                  <th scope="col">CTE (ppm/K)</th>
                  <th scope="col">Peak ΔT</th>
                  <th scope="col">Bump P–V</th>
                  <th scope="col">OPD rms</th>
                  <th scope="col">Maréchal Strehl</th>
                </tr>
              </thead>
              <tbody id="xl-mirror-tbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="xl-section" id="sweep" aria-labelledby="xl-sweep-heading">
        <div class="xl-section-head">
          <div>
            <p class="xl-eyebrow">03 · Canonical Coupled Study Sweeps</p>
            <h2 id="xl-sweep-heading">15-year fab TCO, beam current, BBU margin, and Strehl table</h2>
          </div>
          <div class="xl-pill-group" role="group" aria-label="Canonical sweep dataset">
            <button type="button" data-sweep="sweep_13p5_600W" aria-pressed="true">13.5 nm · 600 W/IF</button>
            <button type="button" data-sweep="sweep_13p5_1200W" aria-pressed="false">13.5 nm · 1,200 W/IF</button>
            <button type="button" data-sweep="sweep_6p7_600W" aria-pressed="false">6.7 nm BEUV · 600 W/IF</button>
          </div>
        </div>
        <p class="xl-section-desc">
          Baseline downtime pricing is $25k/scanner-hr with 93% independent LPP availability, 90% single-ERL
          availability, and 96.5% redundant-injector availability. Click any row to load that operating point in the
          explorer above.
        </p>
        <div class="xl-table-card">
          <div class="xl-scroll">
            <table class="xl-table xl-sweep-table">
              <thead>
                <tr>
                  <th scope="col">Scanners N</th>
                  <th scope="col">LPP hw / total</th>
                  <th scope="col">Single ERL-Nb hw / total</th>
                  <th scope="col">Redundant ERL-Nb total</th>
                  <th scope="col">Redundant ERL-Nb₃Sn total</th>
                  <th scope="col">Wall-plug MW (LPP vs. ERL)</th>
                  <th scope="col">I_avg (BBU margin)</th>
                  <th scope="col">1st Cryo-Si Strehl</th>
                </tr>
              </thead>
              <tbody id="xl-sweep-tbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="xl-section" id="scope" aria-labelledby="xl-scope-heading">
        <div class="xl-section-head">
          <div>
            <p class="xl-eyebrow">04 · Scope &amp; Trust</p>
            <h2 id="xl-scope-heading">Governing equations, numerical verification, and trust boundaries</h2>
          </div>
        </div>

        <div class="xl-scope-grid">
          <article class="xl-scope-card">
            <h3>What this solves</h3>
            <p>
              Coupled steady-state 3D Ming Xie FEL gain physics (13.5 nm EUV and 6.7 nm BEUV), CW superconducting ERL
              cryogenic and RF power budgets (2.0 K bulk Nb vs. 4.2 K Nb₃Sn), 2D axisymmetric quadratic thermo-elastic
              mirror FE, and 15-year semiconductor fab TCO with common-mode outage exposure.
            </p>
          </article>

          <article class="xl-scope-card">
            <h3>Numerical verification</h3>
            <p>
              ${verificationChecks.filter(check=>check.status==='Pass').length} of ${verificationChecks.length} admitted numerical checks pass.
              The table reports the exported resonance, gain, BBU, conduction, thermo-elastic and
              equal-power mirror comparisons, alongside canonical fab-cost ordering checks.
            </p>
          </article>

          <article class="xl-scope-card">
            <h3>What is omitted</h3>
            <p>
              No hardware measurements of xLight cavities, FEL pulses, or cryo-Si mirror wavefronts enter this model.
              All ASML Sn-LPP prices, SRF cryomodule brackets, availability figures (90% / 93% / 96.5%), and wafer
              margin penalties are engineering brackets rather than vendor quotes. Time-dependent SASE slip, undulator
              tapering return-arc losses, and active deformable optics are not modeled here.
            </p>
          </article>

          <article class="xl-scope-card">
            <h3>What measurements would calibrate it</h3>
            <ol class="xl-upgrade-list">
              <li>Time-dependent 3D FEL + ERL return-arc tracking (Genesis 1.3 / Ocelot) verifying ΔE/E dump-aperture survival under strong tapering.</li>
              <li>Full multi-cavity dipole BBU tracking using measured TESLA/Cornell ERL HOM spectra and lattice T₁₂ matrices.</li>
              <li>Elliptical &lt; 5° grazing mirror footprints with piezo deformable thermal-bump compensation.</li>
              <li>Measured fab scanner OEE distributions and SRF cryomodule / cryoplant vendor quotes.</li>
            </ol>
          </article>
        </div>

        <div class="xl-equations-grid" id="xl-equations-grid"></div>

        <div class="xl-table-card">
          <h3>Numerical verification registry (X1–X8)</h3>
          <div class="xl-scroll">
            <table class="xl-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Verification check</th>
                  <th scope="col">Module</th>
                  <th scope="col">Measured result</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                ${verificationChecks.map(
                  (c) => `<tr>
                    <td><strong>${escapeHtml(c.id)}</strong></td>
                    <td>${escapeHtml(c.title)}</td>
                    <td><code>${escapeHtml(c.module)}</code></td>
                    <td>${escapeHtml(c.result)}</td>
                    <td class="${c.status==='Pass'?'xl-ok':'xl-bad'}">${c.status}</td>
                  </tr>`,
                ).join('')}
              </tbody>
            </table>
          </div>
          <div class="xl-downloads">
            <span>Canonical data records:</span>
            <a href="/xlight/explorer_results.json" download>explorer_results.json (1,280 grid states)</a>
            <a href="/xlight/xlight_results.json" download>xlight_results.json (coupled sweeps)</a>
            <a href="/xlight/optics_results.json" download>optics_results.json (mirror FE)</a>
          </div>
        </div>
      </section>
    </div>
  `;

    // Render governing equations via build-time pre-rendered KaTeX HTML
    const eqGrid = host.querySelector<HTMLElement>('#xl-equations-grid')!;
    eqGrid.innerHTML = GOVERNING_EQUATIONS.map((eq) => {
      const mathHtml = STATIC_KATEX[eq.tex] ?? `<code>${escapeHtml(eq.tex)}</code>`;
      return `<article class="xl-eq-card">
      <h4>${escapeHtml(eq.title)}</h4>
      <div class="xl-eq-math" tabindex="0" role="region" aria-label="${escapeHtml(eq.title)} equation">${mathHtml}</div>
      <p>${escapeHtml(eq.caption)}</p>
    </article>`;
    }).join('');

  // Control references
  const slN = host.querySelector<HTMLInputElement>('#xl-sl-n')!;
  const slP = host.querySelector<HTMLInputElement>('#xl-sl-p')!;
  const slAv = host.querySelector<HTMLInputElement>('#xl-sl-av')!;
  const slDown = host.querySelector<HTMLInputElement>('#xl-sl-down')!;
  const slK = host.querySelector<HTMLInputElement>('#xl-sl-k')!;
  const slEmit = host.querySelector<HTMLInputElement>('#xl-sl-emit')!;
  const slQ0 = host.querySelector<HTMLInputElement>('#xl-sl-q0')!;
  const slEacc = host.querySelector<HTMLInputElement>('#xl-sl-eacc')!;
  const outK = host.querySelector<HTMLElement>('#xl-out-k')!;
  const outEmit = host.querySelector<HTMLElement>('#xl-out-emit')!;
  const outQ0 = host.querySelector<HTMLElement>('#xl-out-q0')!;
  const outEacc = host.querySelector<HTMLElement>('#xl-out-eacc')!;
  const pertContext = host.querySelector<HTMLElement>('#xl-pert-context')!;
  const pertLambda = host.querySelector<HTMLElement>('#xl-p-lambda')!;
  const pert1d = host.querySelector<HTMLElement>('#xl-p-1d')!;
  const pert3d = host.querySelector<HTMLElement>('#xl-p-3d')!;
  const pertPsat = host.querySelector<HTMLElement>('#xl-p-psat')!;
  const pertCryo = host.querySelector<HTMLElement>('#xl-p-cryo')!;
  const pertResetBtn = host.querySelector<HTMLButtonElement>('#xl-pert-reset')!;
  const wlButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-wl]')];
  const srfButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-srf]')];
  const presetButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-preset]')];
  const opticsButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-optics-mode]')];
  const sweepButtons = [...host.querySelectorAll<HTMLButtonElement>('[data-sweep]')];
  const exportBtn = host.querySelector<HTMLButtonElement>('#xl-export-json')!;

  const syncControls = () => {
    slN.value = String(state.nScanners);
    slP.value = String(state.powerW);
    slAv.value = String(state.erlAvailabilityPct);
    slDown.value = String(state.downtimePenaltyKUsdHr);
    for (const btn of wlButtons) {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.wl) === state.wavelengthNm));
    }
    for (const btn of srfButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.srf === state.cavity));
    }
    for (const btn of presetButtons) {
      const preset = XLIGHT_PRESETS.find((p) => p.id === btn.dataset.preset);
      const active =
        preset !== undefined &&
        preset.state.nScanners === state.nScanners &&
        preset.state.powerW === state.powerW &&
        preset.state.wavelengthNm === state.wavelengthNm &&
        preset.state.cavity === state.cavity &&
        preset.state.erlAvailabilityPct === state.erlAvailabilityPct &&
        preset.state.downtimePenaltyKUsdHr === state.downtimePenaltyKUsdHr;
      btn.setAttribute('aria-pressed', String(active));
    }
  };

  const renderSweepTable = () => {
    const tbody = host.querySelector<HTMLElement>('#xl-sweep-tbody')!;
    const rows = studyData[selectedSweepTab];
    const sweepWl: WavelengthNm = selectedSweepTab === 'sweep_6p7_600W' ? 6.7 : 13.5;
    const sweepPowerW = selectedSweepTab === 'sweep_13p5_1200W' ? 1200 : 600;

    tbody.innerHTML = rows
      .map((r) => {
        const l = r.lpp;
        const e1 = r.erl_nb;
        const e2 = r.erl_nb_red;
        const e3 = r.erl_sn_red;
        const isCurrent = r.n_scanners === state.nScanners && sweepWl === state.wavelengthNm && sweepPowerW === state.powerW;
        const strehlClass = e3.first_mirror_cryoSi_strehl >= 0.8 ? 'xl-ok' : 'xl-bad';
        return `<tr class="${isCurrent ? 'is-current' : ''}" data-sweep-n="${r.n_scanners}" tabindex="0">
          <td><strong>${r.n_scanners}</strong></td>
          <td>${fmtMusdExact(l.tco_hw_ops_musd)} / ${fmtMusdExact(l.tco_total_musd)}</td>
          <td>${e1 ? `${fmtMusdExact(e1.tco_hw_ops_musd)} / ${fmtMusdExact(e1.tco_total_musd)}` : '—'}</td>
          <td>${e2 ? `<strong>${fmtMusdExact(e2.tco_total_musd)}</strong>` : '—'}</td>
          <td><strong>${fmtMusdExact(e3.tco_total_musd)}</strong></td>
          <td>${l.wall_MW.toFixed(1)} vs. ${e3.wall_MW.toFixed(1)} MW</td>
          <td>${e3.I_avg_mA.toFixed(2)} mA (${Math.round(e3.bbu_margin)}×)</td>
          <td class="${strehlClass}">${e3.first_mirror_cryoSi_strehl.toFixed(3)}</td>
        </tr>`;
      })
      .join('');

    for (const tr of tbody.querySelectorAll<HTMLTableRowElement>('tr[data-sweep-n]')) {
      const activate = () => {
        const n = Number(tr.dataset.sweepN);
        const nextCavity = selectedSweepTab === 'sweep_6p7_600W' ? 'Nb3Sn' : state.cavity;
        const regimeChanged = sweepWl !== state.wavelengthNm || nextCavity !== state.cavity;
        state = {
          ...state,
          nScanners: n,
          powerW: sweepPowerW,
          wavelengthNm: sweepWl,
          cavity: nextCavity,
        };
        if (regimeChanged) {
          perturbationState = liveFelInputForGridState(state.wavelengthNm, state.cavity);
          updatePerturbation();
        }
        update();
      };
      tr.addEventListener('click', activate);
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    }
  };

  const update = () => {
    syncControls();
    const ev = evaluateXLightState(state);
    const sweep = evaluateScannerSweep(
      state.powerW,
      state.wavelengthNm,
      state.cavity,
      state.erlAvailabilityPct,
      state.downtimePenaltyKUsdHr,
    );

    // Slider outputs
    host.querySelector('#xl-out-n')!.textContent = `${state.nScanners} ${state.nScanners === 1 ? 'scanner' : 'scanners'}`;
    host.querySelector('#xl-out-p')!.textContent = `${state.powerW} W`;
    host.querySelector('#xl-out-av')!.textContent = `${state.erlAvailabilityPct.toFixed(1)}%`;
    host.querySelector('#xl-out-down')!.textContent = `$${state.downtimePenaltyKUsdHr}k / scanner-hr`;

    // Injector threshold badge
    const badge = host.querySelector<HTMLElement>('#xl-injector-badge')!;
    badge.className = ev.redundantInjector ? 'xl-injector-badge is-redundant' : 'xl-injector-badge is-single';
    badge.textContent = ev.redundantInjector
      ? `Hot-spare redundant injector active (> 93.0% threshold · +$${REDUNDANT_INJECTOR_CAPEX_MUSD.toFixed(1)}M CapEx)`
      : 'Single non-redundant injector (≤ 93.0% · full common-mode outage exposure)';

    // Nb vs Nb3Sn live note
    const cc = ev.cavityComparison;
    host.querySelector('#xl-cavity-note')!.innerHTML = `
      <strong>2.0 K Nb vs. 4.2 K Nb₃Sn at this state:</strong>
      Nb₃Sn cuts cryoplant wall-plug power by <strong>${cc.cryoReductionPct.toFixed(1)}%</strong>
      (${cc.nb3SnCryoMw.toFixed(2)} vs. ${cc.nbCryoMw.toFixed(2)} MW), while 15-year TCO shifts by
      <strong>${cc.tcoDeltaMusd >= 0 ? '+' : ''}${fmtMusd(cc.tcoDeltaMusd)}</strong> under the 25% cryomodule premium and 15 MV/m gradient.
    `;

    // Hero KPIs
    const kpiDelta = host.querySelector<HTMLElement>('#xl-kpi-delta')!;
    kpiDelta.textContent = ev.savingsMusd >= 0 ? `−${fmtMusd(ev.savingsMusd)}` : `+${fmtMusd(-ev.savingsMusd)}`;
    kpiDelta.className = ev.savingsMusd >= 0 ? 'xl-kpi-val xl-ok' : 'xl-kpi-val xl-bad';
    host.querySelector('#xl-kpi-delta-sub')!.textContent =
      ev.savingsMusd >= 0
        ? `SRF-ERL saves vs. ${state.nScanners} standalone Sn-LPP tools`
        : `Standalone Sn-LPP leads at ${state.erlAvailabilityPct.toFixed(1)}% ERL availability`;

    host.querySelector('#xl-kpi-power')!.textContent = `${ev.powerReductionFactor.toFixed(1)}×`;
    host.querySelector('#xl-kpi-power-sub')!.textContent = `${ev.erlWallMw.toFixed(1)} MW ERL vs. ${ev.lppWallMw.toFixed(1)} MW Sn-LPP`;

    const kpiStrehl = host.querySelector<HTMLElement>('#xl-kpi-strehl')!;
    kpiStrehl.textContent = ev.strehl.toFixed(3);
    kpiStrehl.className = ev.diffractionLimited ? 'xl-kpi-val xl-ok' : 'xl-kpi-val xl-bad';
    host.querySelector('#xl-kpi-strehl-sub')!.textContent = ev.diffractionLimited
      ? `Diffraction-limited at ${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed`
      : `Below 0.80 limit (${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed)`;

    // Stacked TCO bars
    const maxBar = Math.max(ev.lppTotalMusd, ev.erlTotalMusd, 1);
    const barRows = [
      {
        label: `Standalone Sn-LPP (${state.nScanners} independent sources, 93.0%)`,
        hw: ev.lppHwMusd,
        down: ev.lppDowntimeMusd,
        total: ev.lppTotalMusd,
        hwClass: 'xl-bar-lpp',
      },
      {
        label: `Central SRF-ERL (${state.cavity === 'Nb' ? '2.0 K Nb' : '4.2 K Nb₃Sn'}, ${state.erlAvailabilityPct.toFixed(1)}%)`,
        hw: ev.erlHwMusd,
        down: ev.erlDowntimeMusd,
        total: ev.erlTotalMusd,
        hwClass: 'xl-bar-erl',
      },
    ];
    host.querySelector('#xl-stacked-bars')!.innerHTML = barRows
      .map((b) => {
        const hwPct = (100 * b.hw) / maxBar;
        const downPct = (100 * b.down) / maxBar;
        return `<div class="xl-bar-item">
          <div class="xl-bar-head">
            <span>${escapeHtml(b.label)}</span>
            <strong>${fmtMusdExact(b.total)} <small>(hw+ops ${fmtMusdExact(b.hw)} · downtime ${fmtMusdExact(b.down)})</small></strong>
          </div>
          <div class="xl-bar-track">
            <div class="xl-bar-seg ${b.hwClass}" style="width:${hwPct.toFixed(2)}%"></div>
            <div class="xl-bar-seg xl-bar-down" style="width:${downPct.toFixed(2)}%"></div>
          </div>
        </div>`;
      })
      .join('');

    // Verdict box
    const diffRounded = Math.round(Math.abs(ev.savingsMusd));
    const leadLine =
      diffRounded === 0
        ? 'The two 15-year TCO totals differ by less than $1M.'
        : ev.savingsMusd > 0
          ? `<strong>Central SRF-ERL beats standalone Sn-LPP by ${fmtMusd(ev.savingsMusd)}</strong> over 15 years (hardware + ops advantage: ${ev.hwSavingsMusd >= 0 ? fmtMusd(ev.hwSavingsMusd) : `−${fmtMusd(-ev.hwSavingsMusd)}`}).`
          : `<strong>Standalone Sn-LPP beats SRF-ERL by ${fmtMusd(-ev.savingsMusd)}</strong> over 15 years because common-mode downtime costs ${fmtMusd(ev.erlDowntimeMusd)}.`;
    const optWarn = !ev.diffractionLimited
      ? ` <span class="xl-bad">Optics ceiling:</span> 1st 123 K Cryo-Si 10° splitter drops to Strehl ${ev.strehl.toFixed(3)} at ${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed — split into two smaller ERL modules or reduce grazing angle below 5°.`
      : '';
    host.querySelector('#xl-verdict')!.innerHTML = `${leadLine} Source wall-plug drops from <strong>${ev.lppWallMw.toFixed(1)} MW</strong> to <strong>${ev.erlWallMw.toFixed(1)} MW</strong>.${optWarn}`;

    // Secondary metrics
    host.querySelector('#xl-m-src')!.textContent = `${ev.sourcePowerKw.toFixed(1)} kW`;
    host.querySelector('#xl-m-cryo')!.textContent = `${ev.cryoWallMw.toFixed(2)} MW (${ev.cryoSharePct.toFixed(0)}%)`;
    host.querySelector('#xl-m-hw-be')!.textContent = sweep.hwOpsBreakevenN !== null ? `N = ${sweep.hwOpsBreakevenN}` : 'None (N ≤ 20)';
    host.querySelector('#xl-m-tot-be')!.textContent = sweep.totalBreakevenN !== null ? `N = ${sweep.totalBreakevenN}` : 'None (SPOF)';

    // Interactive TCO crossover SVG
    renderTcoCurveSvg(host.querySelector('#xl-tco-curve')!, sweep, state.nScanners, (n) => {
      state = { ...state, nScanners: n };
      update();
    });

    // Interactive ERL schematic & subsystem readout
    renderErlSchematicSvg(host.querySelector('#xl-schematic-host')!, ev, selectedSubsystem, (id) => {
      selectedSubsystem = id;
      update();
    });
    const sub = subsystemDetails(selectedSubsystem, ev);
    host.querySelector('#xl-subsystem-panel')!.innerHTML = `
      <p class="xl-eyebrow">Selected Subsystem</p>
      <h3>${escapeHtml(sub.title)}</h3>
      <p>${escapeHtml(sub.body)}</p>
      <dl class="xl-sub-stats">
        ${sub.stats.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}
      </dl>
    `;

    // Optics section (live M1 vs benchmarks)
    const opticsParams: { absorbedW: number; grazingDeg: number; wl: WavelengthNm; title: string; caption: string } =
      opticsMode === 'normal-150'
        ? {
            absorbedW: 150,
            grazingDeg: 90,
            wl: 13.5,
            title: 'Normal-incidence Mo/Si mirror (150 W absorbed, 13.5 nm)',
            caption: 'At 150 W absorbed on a normal-incidence Mo/Si mirror, 123 K cryo-Si cuts thermal bump height by 208.7× vs. room-temperature CVD SiC (1.22 nm vs. 255.4 nm).',
          }
        : opticsMode === 'grazing-600'
          ? {
              absorbedW: 600,
              grazingDeg: 10,
              wl: 13.5,
              title: 'Grazing-incidence 10° splitter benchmark (600 W absorbed, 13.5 nm)',
              caption: 'At 600 W absorbed on a 10° grazing splitter, all room-temperature substrates drop to Strehl 0.000 while 123 K cryo-Si maintains Strehl 0.988.',
            }
          : {
              absorbedW: ev.absorbedFirstMirrorW,
              grazingDeg: 10,
              wl: state.wavelengthNm,
              title: `Live 1st 10° grazing splitter (${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed, ${state.wavelengthNm} nm)`,
              caption: `Driven by your live fab state (${state.nScanners} scanners × ${state.powerW} W IF → ${ev.sourcePowerKw.toFixed(1)} kW FEL output, ${Math.round(ev.absorbedFirstMirrorW).toLocaleString('en-US')} W absorbed at M1).`,
            };

    const mirrors = evaluateMirrorSubstrates(opticsParams.absorbedW, opticsParams.grazingDeg, opticsParams.wl);
    host.querySelector('#xl-optics-caption')!.textContent = opticsParams.caption;
    host.querySelector('#xl-mirror-table-title')!.textContent = opticsParams.title;

    renderThermalBumpSvg(host.querySelector('#xl-bump-chart')!, mirrors, selectedSubstrate, (key) => {
      selectedSubstrate = key;
      update();
    });

    const chosenSub = SUBSTRATE_PROPERTIES.find((s) => s.key === selectedSubstrate)!;
    const chosenResp = mirrors.find((m) => m.substrateKey === selectedSubstrate)!;
    host.querySelector('#xl-substrate-callout')!.innerHTML = `
      <strong>${escapeHtml(chosenSub.name)}:</strong> ${escapeHtml(chosenSub.note)}
      Peak ΔT = <strong>${chosenResp.dTMaxK.toFixed(1)} K</strong>, bump P–V = <strong>${chosenResp.bumpPvNm < 10 ? chosenResp.bumpPvNm.toFixed(2) : Math.round(chosenResp.bumpPvNm).toLocaleString('en-US')} nm</strong>,
      OPD rms = <strong>${chosenResp.opdRmsNm.toFixed(2)} nm</strong>, Strehl = <strong class="${chosenResp.diffractionLimited ? 'xl-ok' : 'xl-bad'}">${chosenResp.strehl.toFixed(4)}</strong>.
    `;

    const ceilingTag = host.querySelector<HTMLElement>('#xl-ceiling-tag')!;
    ceilingTag.textContent =
      sweep.opticsCeilingN === null
        ? 'All N exceed Strehl 0.80'
        : sweep.opticsCeilingN >= 20
          ? 'All N ≤ 20 pass Strehl ≥ 0.80'
          : `Diffraction-limited up to N = ${sweep.opticsCeilingN}`;
    ceilingTag.className = sweep.opticsCeilingN !== null && sweep.opticsCeilingN >= state.nScanners ? 'xl-ceiling-tag xl-ok' : 'xl-ceiling-tag xl-bad';

    renderStrehlCeilingSvg(host.querySelector('#xl-strehl-curve')!, sweep, state.nScanners, (n) => {
      state = { ...state, nScanners: n };
      update();
    });

    host.querySelector('#xl-mirror-tbody')!.innerHTML = mirrors
      .map((m) => {
        const props = SUBSTRATE_PROPERTIES.find((s) => s.key === m.substrateKey)!;
        return `<tr class="${m.substrateKey === selectedSubstrate ? 'is-current' : ''}">
          <td><strong>${escapeHtml(m.material)}</strong></td>
          <td>${props.kWmK.toFixed(props.kWmK < 10 ? 2 : 0)}</td>
          <td>${props.ctePpmK.toFixed(2)}</td>
          <td>${m.dTMaxK.toFixed(1)} K</td>
          <td>${m.bumpPvNm.toFixed(2)} nm</td>
          <td>${m.opdRmsNm.toFixed(2)} nm</td>
          <td class="${m.diffractionLimited ? 'xl-ok' : 'xl-bad'}">${m.strehl.toFixed(4)} (${m.diffractionLimited ? 'PASS' : 'FAIL'})</td>
        </tr>`;
      })
      .join('');

    renderSweepTable();
  };

  const updatePerturbation = () => {
    const res = evaluateLiveFelPerturbation(perturbationState);
    slK.value = String(perturbationState.undulatorK);
    slEmit.value = String(perturbationState.normEmittanceUm);
    slQ0.value = String(perturbationState.srfQ0_1e10);
    slEacc.value = String(perturbationState.srfGradientMVm);
    outK.textContent = perturbationState.undulatorK.toFixed(2);
    outEmit.textContent = `${perturbationState.normEmittanceUm.toFixed(2)} μm·rad`;
    outQ0.textContent = `${perturbationState.srfQ0_1e10.toFixed(1)} × 10¹⁰`;
    outEacc.textContent = `${perturbationState.srfGradientMVm.toFixed(1)} MV/m`;

    pertContext.textContent =
      `Anchored to ${(perturbationState.beamEnergyGeV * 1000).toFixed(1)} MeV (γ = ${res.gamma.toFixed(0)}), ` +
      `λ_u = ${perturbationState.undulatorPeriodMm} mm, I_peak = ${perturbationState.peakCurrentA} A, ` +
      `T_op = ${perturbationState.cryoTempK.toFixed(1)} K (${Math.round(res.cryoCarnotWPerW)} W/W). ` +
      `Ming Xie 3D parameters: η_d = ${res.etaD.toFixed(3)}, η_ε = ${res.etaE.toFixed(3)}, η_γ = ${res.etaG.toFixed(3)} (Λ = ${res.mingXieLambda.toFixed(2)}).`;

    const detSign = res.detuningFrom13p5Nm >= 0 ? '+' : '';
    pertLambda.textContent = `${res.resonanceWavelengthNm.toFixed(2)} nm (${detSign}${res.detuningFrom13p5Nm.toFixed(2)} nm)`;
    pertLambda.className = Math.abs(res.detuningFrom13p5Nm) <= 0.25 ? 'xl-ok' : '';
    pert1d.textContent = `${(res.pierceRho * 1e3).toFixed(2)}×10⁻³ / ${res.gainLength1dM.toFixed(2)} m`;
    pert3d.textContent = `${res.gainLength3dM.toFixed(2)} m / ${res.saturationLengthM.toFixed(1)} m`;
    pertPsat.textContent = `${res.saturationPeakPowerGW.toFixed(2)} GW`;
    pertCryo.textContent = `${res.srfCryoWallMW.toFixed(3)} MW (${Math.round(res.srfDynamicDissW)} W RF · ${res.srfTotalCryoWallMW.toFixed(3)} MW total)`;
  };

  // Wire listeners
  const onRangeInput = () => {
    state = {
      ...state,
      nScanners: Number(slN.value),
      powerW: Number(slP.value),
      erlAvailabilityPct: Number(slAv.value),
      downtimePenaltyKUsdHr: Number(slDown.value),
    };
    update();
  };
  for (const sl of [slN, slP, slAv, slDown]) sl.addEventListener('input', onRangeInput);

  const onPerturbationInput = () => {
    perturbationState = {
      ...perturbationState,
      undulatorK: Number(slK.value),
      normEmittanceUm: Number(slEmit.value),
      srfQ0_1e10: Number(slQ0.value),
      srfGradientMVm: Number(slEacc.value),
    };
    updatePerturbation();
  };
  for (const sl of [slK, slEmit, slQ0, slEacc]) sl.addEventListener('input', onPerturbationInput);

  pertResetBtn.addEventListener('click', () => {
    perturbationState = liveFelInputForGridState(state.wavelengthNm, state.cavity);
    updatePerturbation();
  });

  for (const btn of wlButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, wavelengthNm: Number(btn.dataset.wl) as WavelengthNm };
      const synced = liveFelInputForGridState(state.wavelengthNm, state.cavity);
      perturbationState = {
        ...perturbationState,
        beamEnergyGeV: synced.beamEnergyGeV,
        energySpreadPct: synced.energySpreadPct,
      };
      update();
      updatePerturbation();
    });
  }
  for (const btn of srfButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, cavity: btn.dataset.srf as CavityTech };
      const synced = liveFelInputForGridState(state.wavelengthNm, state.cavity);
      perturbationState = {
        ...perturbationState,
        cryoTempK: synced.cryoTempK,
        srfQ0_1e10: synced.srfQ0_1e10,
        srfGradientMVm: synced.srfGradientMVm,
      };
      update();
      updatePerturbation();
    });
  }
  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      const found = XLIGHT_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (found) {
        state = { ...found.state };
        perturbationState = liveFelInputForGridState(state.wavelengthNm, state.cavity);
        update();
        updatePerturbation();
      }
    });
  }
  for (const btn of opticsButtons) {
    btn.addEventListener('click', () => {
      opticsMode = btn.dataset.opticsMode as OpticsViewMode;
      for (const b of opticsButtons) b.setAttribute('aria-pressed', String(b === btn));
      update();
    });
  }
  for (const btn of sweepButtons) {
    btn.addEventListener('click', () => {
      selectedSweepTab = btn.dataset.sweep as StudySweepId;
      for (const b of sweepButtons) b.setAttribute('aria-pressed', String(b === btn));
      renderSweepTable();
    });
  }

    const onExport = () => {
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      const payload = buildXLightExportPayload(state);
      exportUrl = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = exportUrl;
      a.download = `xlight-euv-fel-N${state.nScanners}-${state.wavelengthNm}nm-${state.cavity}.json`;
      a.click();
    };
    exportBtn.addEventListener('click', onExport);

    update();
    updatePerturbation();
  };

  if (hasXLightDataset()) {
    renderMountedApp();
  } else {
    host.innerHTML = `
      <div class="xl-page">
        <header class="xl-hero" id="top">
          <p class="xl-eyebrow">Coupled FEL Physics · SRF Cryogenics · Thermo-Elastic Optics · Fab Economics</p>
          <h1>xLight SRF-ERL EUV Free-Electron Laser</h1>
          <p class="xl-lead" role="status" aria-live="polite">Loading 1,280-point coupled solver grid…</p>
        </header>
      </div>
    `;
    void loadXLightDataset()
      .then(() => {
        if (!disposed) renderMountedApp();
      })
      .catch((error: unknown) => {
        if (disposed) return;
        const message = error instanceof Error ? error.message : String(error);
        host.innerHTML = `
          <div class="xl-page">
            <header class="xl-hero" id="top">
              <p class="xl-eyebrow">Coupled FEL Physics · SRF Cryogenics · Thermo-Elastic Optics · Fab Economics</p>
              <h1>xLight SRF-ERL EUV Free-Electron Laser</h1>
              <p class="xl-lead xl-bad" role="alert">Unable to load xLight solver data: ${escapeHtml(message)}</p>
            </header>
          </div>
        `;
      });
  }

  return () => {
    disposed = true;
    if (exportUrl) URL.revokeObjectURL(exportUrl);
  };
}
