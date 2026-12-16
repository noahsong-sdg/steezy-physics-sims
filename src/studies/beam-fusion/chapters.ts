/**
 * Technical curriculum for the IPR 14-MeV D-T Accelerator Neutron Generator
 * (S. Vala et al., Fusion Engineering and Design 217, 2025, 115158):
 *  - 18 inspectable 3D CAD subsystems across all three electrical potentials
 *  - 6 causal "Bottleneck -> Experiment -> Fix" guided walkthrough chapters
 *    with embedded live experiment hooks, KaTeX equations, empirical overlays,
 *    and Socratic Defense checks.
 */
import type {StageLens} from './accelerator-stage.js';

export type ChartId =
  | 'sigma-stopping'
  | 'fig2-schematic'
  | 'emittance'
  | 'solenoid-sweep'
  | 'mw-power-sweep'
  | 'gas-flow-sweep'
  | 'beam-profile'
  | 'emittance-phase'
  | 'stationary-yield'
  | 'rotating-energy'
  | 'rotating-current';

export type EmbeddedControlId =
  | 'accel-kv'
  | 'mass-sep'
  | 'solenoid'
  | 'hv-voltage'
  | 'target-mode'
  | 'sota-jump';

export interface SubsystemSpec {
  readonly id: string;
  readonly figNumber: string;
  readonly name: string;
  readonly potentialLabel: '300 kV' | '150 kV Graded' | '300 → 0 kV' | '0 V Ground' | '3-Potential';
  readonly summary: string;
  readonly designChoice: string;
  readonly failureMode: string;
  readonly specs: readonly {readonly label: string; readonly value: string}[];
}

export interface DefenseQuestion {
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
  readonly explanation: string;
}

export interface WalkthroughChapter {
  readonly id: string;
  readonly step: number;
  readonly title: string;
  readonly subtitle: string;
  readonly focusId: string;
  readonly lens: StageLens;
  readonly highlightIds: readonly string[];
  readonly summary: string;
  readonly engineeringChoice: string;
  readonly failureMode: string;
  readonly equationLatex: string;
  readonly equationCaption: string;
  readonly chartId?: ChartId;
  readonly embeddedControl?: EmbeddedControlId;
  readonly predictPrompt?: string;
  readonly defense: DefenseQuestion;
}

export const SUBSYSTEMS: readonly SubsystemSpec[] = [
  {
    id: 'isolation-transformer',
    figNumber: '#1',
    name: '350 kV Isolation Transformer Bank',
    potentialLabel: '300 kV',
    summary: 'Three oil-filled high-voltage isolation transformers (two 7.5 kVA plus one 15 kVA, 30 kVA total) carry ordinary AC utility power across the 300 kV gap up to the floating HV deck.',
    designChoice: 'Floating the ion source, LEBT magnet supplies, CompactRIO crate, and water chiller at +300 kV avoids mechanical insulating shafts. All AC feeders leave the common secondary terminal inside a 4-inch metallic conduit held at deck equipotential.',
    failureMode: 'Any voltage difference between the conduit, common terminal, and HV deck punches straight through standard 600 V cable insulation; low oil or porcelain standoff margin flashes over during 300 kV conditioning.',
    specs: [
      {label: 'Isolation Rating', value: '350 kV, 30 kVA'},
      {label: 'Units', value: '2 × 7.5 kVA + 1 × 15 kVA'},
      {label: 'Feed Conduit', value: '4-in metallic equipotential pipe'},
      {label: 'Connected Load', value: 'ECRIS, LEBT PS, chiller, HV rack'},
    ],
  },
  {
    id: 'hvps',
    figNumber: '#2',
    name: '300 kV, 50 mA Cockcroft–Walton HVPS',
    potentialLabel: '300 kV',
    summary: 'A FUG cascade voltage-multiplying DC supply that lifts the entire high-voltage deck and ion source up to +300 kV above earth ground.',
    designChoice: 'The Cockcroft–Walton diode–capacitor stack delivers tight voltage regulation and low ripple at 50 mA continuous load (15 kW DC), driven remotely over RS-232 behind hardware safety interlocks.',
    failureMode: 'Excessive voltage ripple shifts deuteron energy across the D–T cross-section slope and introduces chromatic defocusing in the grounded MEBT quadrupole triplet.',
    specs: [
      {label: 'Make / Topology', value: 'FUG Cockcroft–Walton cascade'},
      {label: 'Rating', value: '300 kV, 50 mA (15 kW)'},
      {label: 'Conditioning Protocol', value: '10 kV steps, no-load then deck-loaded'},
      {label: 'Remote Interface', value: 'RS-232 + external HV interlocks'},
    ],
  },
  {
    id: 'ecris',
    figNumber: '#3',
    name: '2.45 GHz SILHI ECRIS & Extraction Solenoid',
    potentialLabel: '300 kV',
    summary: 'A Pantechnik SILHI 2.45 GHz Electron Cyclotron Resonance Ion Source paired with a 15–38 kV extraction gap and a 180–240 A focusing solenoid.',
    designChoice: 'Resonant microwave heating at 2.45 GHz (B = 87.5 mT) sustains a dense, filament-free deuterium plasma capable of 20 mA (14 mA mixed during commissioning) with a high monatomic D⁺ fraction and multi-hour stability.',
    failureMode: 'Mismatching solenoid current to extraction voltage shifts the plasma meniscus and over-focuses or clips the beam ahead of the 90° dipole; excessive D₂ gas flow swells molecular ion fractions and charge-exchange losses.',
    specs: [
      {label: 'Source Model', value: 'Pantechnik SILHI, 2.45 GHz'},
      {label: 'Design / Tested Current', value: '20 mA max / 14 mA mixed extracted'},
      {label: 'Extraction / MW / Gas', value: '15–38 kV · 100–400 W · 9–15 sccm'},
      {label: 'Solenoid Current', value: '180–240 A magnetic lens'},
    ],
  },
  {
    id: 'bending-magnet',
    figNumber: '#4',
    name: '90° Bending Magnet (Mass Analyzer)',
    potentialLabel: '300 kV',
    summary: 'A C-yoke dipole magnet on the HV deck that steers pure D⁺ by 90° into the main beamline while rejecting molecular D₂⁺ and D₃⁺ ions. Four top fiducials define the 2818 mm hall reference plane.',
    designChoice: 'Only monatomic D⁺ carries the full 250–300 keV per deuteron. Molecular D₂⁺ splits into two E/2 deuterons on impact, delivering full beam heat to the TiT film for a fraction of the neutron yield.',
    failureMode: 'Letting unseparated D₂⁺ and D₃⁺ enter the column wastes HVPS current, heats the TiT surface unnecessarily, drives tritium desorption, and cuts target lifetime.',
    specs: [
      {label: 'Species Separation', value: '14 mA mixed → 11 mA pure D⁺'},
      {label: 'Larmor Rigidity Ratio', value: 'R(D⁺) : R(D₂⁺) : R(D₃⁺) = 1 : √2 : √3'},
      {label: 'Reference Datum', value: '4 fiducials @ 2818 mm height'},
      {label: 'Laser Alignment', value: '0.1 mm accuracy for all magnets'},
    ],
  },
  {
    id: 'hv-support',
    figNumber: '#5',
    name: 'HV Deck Support Structure (7× Twin Insulators)',
    potentialLabel: '150 kV Graded',
    summary: 'Seven twin ribbed porcelain insulator columns and a PTFE stand lift the multi-ton HV deck 1205 mm above the concrete hall floor.',
    designChoice: 'Stacking two porcelain insulators per column around a zinc-steel mid-flange splits the 300 kV standoff into two graded 150 kV tiers, preventing electric-field crowding at the upper flange.',
    failureMode: 'Poor floor shimming loads brittle porcelain in tension; omitting the 150 kV mid-plane divider concentrates electric stress across the top insulator and triggers surface flashover.',
    specs: [
      {label: 'Columns', value: '7 twin porcelain insulators + PTFE stand'},
      {label: 'Floor-to-Deck Height', value: '1205 mm (floor-shimmed bases)'},
      {label: 'Voltage Grading', value: '0 V floor · 150 kV mid-flange · 300 kV top'},
      {label: 'Hall Anchors', value: '29 laser-surveyed floor anchor points'},
    ],
  },
  {
    id: 'bleeder-resistor',
    figNumber: '#6',
    name: 'HV Bleeder Resistor Column',
    potentialLabel: '150 kV Graded',
    summary: 'A high-resistance graded discharge column bridging the 300 kV deck, the 150 kV mid-plane ring, and earth ground.',
    designChoice: 'Sets a deterministic resistive divider that locks the mid-flange at 150 kV regardless of humidity-driven surface leakage, and drains stored electrostatic capacitance safely after shutdown.',
    failureMode: 'Without resistive grading, surface moisture unbalances the two porcelain halves; without a bleeder path, trapped deck capacitance stays lethal after the HVPS trips off.',
    specs: [
      {label: 'Function', value: '150 kV voltage division & safe discharge'},
      {label: 'Mounting', value: 'Vertical air-insulated column beside deck'},
    ],
  },
  {
    id: 'hv-deck',
    figNumber: '#7',
    name: '300 kV HV Deck & 6-in Corona Rings',
    potentialLabel: '300 kV',
    summary: 'An elevated 3584 × 3784 × 3857 mm metallic platform framed by 6-inch OD (2 mm wall) AISI 304 stainless-steel corona tubing at both 300 kV and 150 kV tiers.',
    designChoice: 'Large-radius (r = 76.2 mm) polished stainless tubes hold peak surface electric fields well below air breakdown (~30 kV/cm), shielding every cabinet edge, bolt head, and chiller corner inside a smooth equipotential envelope.',
    failureMode: 'Any exposed sharp corner at 300 kV initiates hissing corona discharge, ozone/NOₓ generation, parasitic HVPS current drain, and sudden air arcs to the hall walls.',
    specs: [
      {label: 'Envelope (W × L × H)', value: '3584 × 3784 × 3857 mm'},
      {label: 'Corona Tubing', value: 'AISI 304 SS, 6-in OD, 2 mm wall'},
      {label: 'Grading Tiers', value: '300 kV upper/lower cage + 150 kV mid ring'},
      {label: 'On-Deck Utilities', value: 'Distribution board, chiller, ECRIS, LEBT'},
    ],
  },
  {
    id: 'lebt-bds',
    figNumber: '#8',
    name: 'LEBT Beam Diagnostic System',
    potentialLabel: '300 kV',
    summary: 'An ultra-high-vacuum diagnostic chamber right after the 90° analyzer containing X–Y emittance slits, a wire beam profile monitor (BPM), and a retractable Faraday cup.',
    designChoice: 'Measuring pure D⁺ current, elliptical spot size (10.8 × 7.4 mm), and normalized RMS emittance (0.27 / 0.32 π·mm·mrad) at 37 keV lets operators verify beam optics before energizing the 300 kV column.',
    failureMode: 'Sending a mismatched, diverging beam into the NEC column scrapes internal electrodes, liberating secondary electrons that trigger X-ray bursts and high-voltage breakdown.',
    specs: [
      {label: 'Instruments', value: 'X–Y slit-wire scanner, BPM, Faraday cup'},
      {label: 'Optimized Beam Width', value: '10.8 mm (X) × 7.4 mm (Y) @ 9.6 mA'},
      {label: 'Normalized Emittance', value: '0.27 (X) / 0.32 (Y) π·mm·mrad @ 9 mA'},
      {label: 'Twiss (X / Y)', value: 'α = −1.63/−2.12 · β = 0.53/0.62'},
    ],
  },
  {
    id: 'lebt-quads',
    figNumber: '#9',
    name: 'LEBT Quadrupole Triplet Magnet',
    potentialLabel: '300 kV',
    summary: 'Three alternating-gradient quadrupole magnets on the floating deck that match the analyzed 35–38 keV D⁺ beam into the electrostatic acceleration column.',
    designChoice: 'Each quadrupole focuses in one transverse plane while defocusing in the orthogonal plane; combining three gives independent horizontal and vertical waist control to match the asymmetric dipole exit beam into a round column aperture.',
    failureMode: 'Poor matching creates an oversized or astigmatic envelope inside the 4-stage column, collapsing LEBT-to-MEBT transmission from 11 mA down to a fraction of design current.',
    specs: [
      {label: 'Configuration', value: 'Alternating-gradient triplet on HV deck'},
      {label: 'Role', value: 'Transverse phase-space matching to NEC column'},
      {label: 'LEBT Stability Test', value: '11 mA ± 1% over 8 hr continuous'},
    ],
  },
  {
    id: 'accel-column',
    figNumber: '#10',
    name: '300 kV NEC Electrostatic Acceleration Column',
    potentialLabel: '300 → 0 kV',
    summary: 'Four National Electrostatics Corp. (NEC) UHV acceleration tubes bolted in series, each rated 75 kV in ambient air, accelerating pure D⁺ from +300 kV down to 0 V ground.',
    designChoice: 'External air-side resistor ladders enforce a uniform potential step across all four 75 kV tubes, while contoured internal electrodes provide weak radial electrostatic focusing alongside axial acceleration at 10⁻⁷ mbar.',
    failureMode: 'An open grading resistor pushes an adjacent tube above 75 kV in air and triggers flashover; poor vacuum or beam scraping spawns back-streaming electrons that generate intense bremsstrahlung X-rays.',
    specs: [
      {label: 'Tubes', value: '4 × NEC electrostatic tubes (75 kV/tube in air)'},
      {label: 'Holding Voltage', value: '300 kV total in ambient air'},
      {label: 'Electrodes', value: 'Shaped UHV focusing/accelerating rings'},
      {label: 'Potential Grading', value: 'External air-side resistor divider strings'},
    ],
  },
  {
    id: 'mebt-bds',
    figNumber: '#11',
    name: 'MEBT Diagnostics, NPCT & Gate Valves',
    potentialLabel: '0 V Ground',
    summary: 'A grounded post-acceleration diagnostic tank housing a wire BPM, Faraday cup, non-interceptive DC current transformer (NPCT), and two pneumatic vacuum gate valves.',
    designChoice: 'Gate Valve #1 isolates the UHV acceleration column during MEBT work, while Gate Valve #2 seals off the radioactive tritium target chamber so depleted TiT targets can be swapped without venting the accelerator.',
    failureMode: 'Venting the NEC column during routine target swaps wipes out weeks of UHV/HV conditioning; omitting Gate Valve #2 allows tritium to migrate back into the MEBT pumps.',
    specs: [
      {label: 'Diagnostics', value: 'BPM, Faraday cup, NPCT current monitor'},
      {label: 'Vacuum Isolation', value: '2 pneumatic gate valves (column & target)'},
      {label: 'MEBT Stability Test', value: '8 mA ± 1% over 8 hr continuous'},
    ],
  },
  {
    id: 'mebt-quads',
    figNumber: '#12',
    name: 'MEBT Quadrupole Triplet Magnet',
    potentialLabel: '0 V Ground',
    summary: 'Three grounded quadrupole magnets commissioned across 100, 200, and 300 keV energy phases to control the beam spot on the tritium target.',
    designChoice: 'Because magnetic rigidity scales as √E, re-tuning the grounded triplet at each energy phase keeps a controlled elliptical footprint on the TiT track without peaking local heat flux.',
    failureMode: 'Over-focusing to a pinpoint cooks tritium out of the TiT layer in seconds; under-focusing clips the target aperture flange and activates copper hardware.',
    specs: [
      {label: 'Commissioning Phases', value: '100 keV → 200 keV → 300 keV'},
      {label: 'Power Supplies', value: 'Grounded Sigmaphi supplies via CompactRIO'},
    ],
  },
  {
    id: 'switching-magnet',
    figNumber: '#13',
    name: 'Switching Magnet',
    potentialLabel: '0 V Ground',
    summary: 'A grounded H-frame dipole magnet between the MEBT triplet and target gate valve that steers the accelerated beam onto the rotating TiT track or auxiliary ports.',
    designChoice: 'Provides fine horizontal steering onto the annular target track and opens expansion to secondary experimental beamlines (activation foils, test-blanket mock-ups, or detector calibrations).',
    failureMode: 'Power-supply ripple walks the beam off the active tritiated annulus onto the copper clamp ring, collapsing neutron yield and risking local overheating.',
    specs: [
      {label: 'Position', value: 'Between MEBT triplet and target gate valve'},
      {label: 'Alignment', value: 'Laser-tracked to 0.1 mm from 90° magnet datum'},
    ],
  },
  {
    id: 'tritium-target',
    figNumber: '#14',
    name: 'Rotating Water-Cooled Tritium Target (TiT)',
    potentialLabel: '0 V Ground',
    summary: 'A solid titanium-tritide (TiT, T/Ti ≥ 1.5) film on a chilled copper backing—commissioned first as a 48.6 Ci stationary 40 mm disc and then upgraded to a 270 Ci rotating target.',
    designChoice: 'At 250 keV and 8 mA, 2.0 kW into a 0.63 cm² spot generates ~32 MW/m² stationary. Spinning the 270 Ci target spreads that heat over a ~14.5× wider annular ring (~2.2 MW/m²), holding TiT below its ~200 °C thermal desorption cliff to sustain 1.44 × 10¹² n/s.',
    failureMode: 'Crossing ~200 °C drives tritium out of the titanium lattice into the vacuum pumps, permanently degrading yield and burdening the Tritium Handling & Recovery System (THRS).',
    specs: [
      {label: 'Stationary Test Target', value: '48.6 ± 2 Ci, 40 mm dia → 1.56 × 10¹¹ n/s'},
      {label: 'Rotating Target', value: '270 Ci TiT (T/Ti ≥ 1.5) → 1.44 × 10¹² n/s'},
      {label: 'Continuous / Design', value: '1.2 × 10¹² n/s avg · 5 × 10¹² n/s design'},
      {label: 'Cooling & Exhaust', value: 'High-velocity chilled water + THRS recovery'},
    ],
  },
  {
    id: 'vacuum-system',
    figNumber: 'V1–4',
    name: '4-Station UHV Vacuum System',
    potentialLabel: '3-Potential',
    summary: 'Four identical pumping stations—two on the 300 kV LEBT deck and two on the grounded MEBT/target line—each pairing a 700 L/s turbomolecular pump with a 15 m³/h oil-free scroll pump.',
    designChoice: 'Oil-free scroll backing prevents hydrocarbon vapors from carbon-fouling the TiT film or tracking across HV ceramics, while differential pumping clears neutral D₂ gas from the ECRIS before the column reaches 10⁻⁷ mbar.',
    failureMode: 'Elevated residual gas pressure inside the 300 kV column causes D⁺ charge exchange (neutral atoms fly straight past downstream magnets) and vacuum arcs.',
    specs: [
      {label: 'Pumping Stations', value: '4 × (700 L/s TMP + 15 m³/h oil-free scroll)'},
      {label: 'Base Pressure', value: '10⁻⁷ mbar prior to beam extraction'},
      {label: 'Gauges & Valves', value: 'Full-range + Pirani gauges, roughing valves'},
    ],
  },
  {
    id: 'control-system',
    figNumber: 'C1–3',
    name: '3-Potential Control & Optical-Fiber Architecture',
    potentialLabel: '3-Potential',
    summary: 'A Cosy Lab and NI CompactRIO control network spanning three isolated potentials—the +300 kV HV deck, 0 V hall ground, and control room—linked exclusively across the high-voltage gap by dielectric optical fiber.',
    designChoice: 'Copper Ethernet cannot survive a 300 kV potential jump. Bridging the HV-deck and ground Ethernet switches with optical fiber preserves full real-time telemetry and interlock control with zero galvanic path.',
    failureMode: 'Any metallic sensor wire or accidental ground loop crossing the 300 kV gap destroys control crates during a single high-voltage spark.',
    specs: [
      {label: 'Hardware Platform', value: 'NI CompactRIO + Sigmaphi PS + JXC918'},
      {label: 'Software / Integrator', value: 'Cosy Lab Beamline GUI + ECR GUI + Archive'},
      {label: 'HV Isolation Link', value: 'Dielectric optical-fiber Ethernet bridge'},
    ],
  },
  {
    id: 'neutron-diagnostics',
    figNumber: 'D1–3',
    name: 'Associated Alpha, Diamond & He-3 Diagnostics',
    potentialLabel: '0 V Ground',
    summary: 'Three cross-calibrated neutron monitors: an Associated Alpha Diagnostic (AAD) at 200 ± 1 cm and 150° backward, a close-in CVD diamond detector, and a moderated ³He proportional counter.',
    designChoice: 'Each D(T,n)⁴He fusion produces one forward fast neutron and one backward 2.69 MeV alpha particle in coincidence. Counting alphas inside the evacuated 150° drift tube yields an absolute neutron rate unaffected by hall room-scatter.',
    failureMode: 'Trusting uncalibrated moderated ³He counters alone introduces large systematic over-counting from neutrons reflecting off the 15 × 15 m concrete walls.',
    specs: [
      {label: 'AAD Geometry', value: '200 ± 1 cm from TiT, 150° backward'},
      {label: 'Fast Monitor', value: 'Cross-calibrated CVD diamond detector'},
      {label: 'Thermalized Monitor', value: 'Moderated ³He proportional counter + foils'},
    ],
  },
  {
    id: 'beamline-hardware',
    figNumber: 'G1–3',
    name: 'Laser-Aligned Pedestals & 3-Ground Bus',
    potentialLabel: '0 V Ground',
    summary: 'Floor-anchored pedestals laser-tracked to 0.1 mm across 29 hall coordinates, backed by three independent < 1 Ω grounding networks (System, Signal, and Redundant).',
    designChoice: 'Routing heavy 300 kV fault currents through System Ground while isolating low-voltage CompactRIO and diagnostic references on Signal Ground keeps arc transients from corrupting data or crashing PLCs.',
    failureMode: 'Sharing a single high-impedance ground allows one HVPS spark to bounce the signal reference by kilovolts, wiping out ADC front-ends.',
    specs: [
      {label: 'Hall Footprint', value: '15 m × 15 m × 9 m (29 floor anchors)'},
      {label: 'Laser Alignment', value: '0.1 mm tolerance relative to 90° magnet'},
      {label: 'Grounding', value: 'System, Signal & Redundant grounds, each < 1 Ω'},
    ],
  },
];

export const SUBSYSTEM_BY_ID = new Map(SUBSYSTEMS.map(s => [s.id, s]));

export const CHAPTERS: readonly WalkthroughChapter[] = [
  {
    id: 'bottleneck-1-stopping',
    step: 1,
    title: 'Why 250 keV — and Why 99.99% Becomes Heat',
    subtitle: 'The stopping-power race that governs every beam-target neutron source',
    focusId: 'tritium-target',
    lens: 'beam',
    highlightIds: ['ecris', 'accel-column', 'tritium-target'],
    summary:
      'When a fast deuteron enters solid titanium tritide (TiT), it plays a wildly lopsided game of odds. Thousands of soft Coulomb collisions with bound electrons (the amber stopping curve S(E)) brake the ion to a halt in roughly 2 µm—turning more than 99.99% of beam power into heat—while only about 1 in 20,000 deuterons strikes a tritium nucleus (the cyan cross-section curve σ_DT(E), peaking at 5.0 barns near 108 keV). Crucially, a 250 keV deuteron does not fuse only at 250 keV: it sweeps continuously from 250 keV down to rest, integrating the shaded cyan σ(E)/S(E) area straight across the resonance.',
    engineeringChoice:
      'IPR accelerates to 250–300 keV rather than stopping at the 108 keV peak. Entering well above resonance lets each deuteron punch cleanly through the ~0.28 µm tritium-depleted surface oxide layer and still traverse the full 108 keV peak on its way down, more than tripling thick-target yield compared with 100 keV.',
    failureMode:
      'Running too low in energy wastes most of the ion range inside the surface dead layer; pushing arbitrarily past ~300 keV dumps linearly growing beam heat (V·I) into the target while σ_DT(E) rolls off steeply, giving shrinking marginal neutrons per watt.',
    equationLatex:
      'Y_n = \\frac{I_{\\mathrm{D}^+}}{e}\\int_{0}^{E_0}\\frac{n_{\\mathrm{T}}\\,\\sigma_{\\mathrm{DT}}(E_{\\mathrm{cm}})}{|dE/dx|_{\\mathrm{TiT}}(E)}\\,dE',
    equationCaption:
      'Thick-target yield integrates σ_DT(E) / S(E) along the full slowing-down path from E₀ to rest—the shaded cyan area in the plot below.',
    chartId: 'sigma-stopping',
    embeddedControl: 'accel-kv',
    predictPrompt:
      'The D–T cross section peaks near 108 keV. Before sweeping accelerator voltage from 110 kV up to 250 kV, predict what happens to neutron yield: does it drop past the peak, plateau, or keep climbing?',
    defense: {
      prompt:
        'The D–T fusion cross section peaks near 108 keV and falls steadily above it. Why does raising beam energy from 110 keV to 250 keV still more than triple thick-target neutron yield?',
      options: [
        'Above 110 keV, electronic stopping S(E) drops nearly to zero, letting deuterons coast millimeters through titanium without heating it.',
        'A 250 keV deuteron still slows all the way through the 108 keV resonance, accumulating extra σ(E)/S(E) fusion probability across a deeper path past the surface dead layer.',
        'Higher-energy deuterons trigger (n,2n) cascade reactions in the titanium host that triple the outgoing neutron flux.',
      ],
      correctIndex: 1,
      explanation:
        'Thick-target fusion yield is a cumulative integral from E₀ down to rest. Starting at 250 keV clears the ~0.28 µm tritium-depleted surface layer and sweeps the deuteron through the entire 108 keV peak, adding the full shaded σ(E)/S(E) area.',
    },
  },
  {
    id: 'bottleneck-2-species',
    step: 2,
    title: 'Why Throw Away 3 mA? Mass Separation at 90°',
    subtitle: 'How magnetic rigidity filters heat-heavy molecular D₂⁺ and D₃⁺ before acceleration',
    focusId: 'bending-magnet',
    lens: 'beam',
    highlightIds: ['ecris', 'bending-magnet'],
    summary:
      'IPR’s 2.45 GHz Electron Cyclotron Resonance Ion Source (ECRIS) runs a dense, filament-free deuterium plasma at 87.5 mT and extracts 14 mA of mixed positive ions: roughly 78.6% monatomic D⁺, 16.4% molecular D₂⁺, and 5.0% D₃⁺. Inside the 90° C-yoke dipole magnet, every ion curves with a Larmor radius set by magnetic rigidity Bρ = √(2mE)/q. Tuned for D⁺, the magnet steers 11 mA of pure D⁺ onto the accelerator axis while heavier D₂⁺ (√2× wider radius) and D₃⁺ (√3× wider radius) under-bend into a water-cooled dump right on the deck.',
    engineeringChoice:
      'Because a D₂⁺ ion carries only +1e of charge, accelerating it across 250 kV gives 250 keV total—which splits immediately inside the target into two 125 keV deuterons (and D₃⁺ splits into three 83 keV deuterons). Those slower fragments sit far down the thick-target yield curve, dumping 100% of their electrical power as surface heat for a fraction of the neutrons per watt.',
    failureMode:
      'Bypassing the 90° analyzer pushes ~27% more beam power onto the TiT surface for only modest extra neutrons, wasting 300 kV HVPS current and accelerating thermal tritium outgassing.',
    equationLatex:
      'B\\rho = \\frac{\\sqrt{2 m E}}{q} \\;\\implies\\; \\rho_{\\mathrm{D}_2^+} = \\sqrt{2}\\,\\rho_{\\mathrm{D}^+},\\quad \\rho_{\\mathrm{D}_3^+} = \\sqrt{3}\\,\\rho_{\\mathrm{D}^+}',
    equationCaption:
      'At fixed extraction energy E and dipole field B, singly charged molecular ions have √2× and √3× larger Larmor radii and separate cleanly at 35 keV.',
    chartId: 'fig2-schematic',
    embeddedControl: 'mass-sep',
    predictPrompt:
      'Switch the 90° mass separator OFF so molecular D₂⁺ and D₃⁺ ride along with D⁺ into the target. Watch target heat power vs. beam fusion gain Q_beam—does efficiency rise or fall?',
    defense: {
      prompt:
        'A molecular D₂⁺ ion carries two deuteron nuclei instead of one. Why does IPR throw away 3 mA of D₂⁺ and D₃⁺ inside the 90° magnet rather than accelerating them onto the target?',
      options: [
        'D₂⁺ carries twice the electric charge of D⁺, so it over-bends into the inner vacuum wall before leaving the dipole.',
        'The molecular bond prevents deuterium nuclei inside D₂⁺ from approaching tritium nuclei in the titanium lattice.',
        'Its 250 keV kinetic energy splits to 125 keV per deuteron on impact, dumping full beam heat into the TiT film for far fewer neutrons per watt.',
      ],
      correctIndex: 2,
      explanation:
        'D₂⁺ carries +1e just like D⁺, so it gains 250 keV total and breaks into two 125 keV deuterons at the target surface—delivering far lower thick-target yield per watt of heating while draining HVPS current.',
    },
  },
  {
    id: 'bottleneck-3-hv',
    step: 3,
    title: 'Floating at +300 kV: Isolation, Grading & Breakdown',
    subtitle: 'Why the entire ion source sits on porcelain legs so the tritium target stays at earth ground',
    focusId: 'hv-deck',
    lens: 'potential',
    highlightIds: [
      'isolation-transformer',
      'hvps',
      'hv-support',
      'bleeder-resistor',
      'hv-deck',
      'accel-column',
      'control-system',
    ],
    summary:
      'Accelerating positive D⁺ ions across 300 kV requires a 300 kV potential drop between ion source and target. IPR lifts the entire 3.6 × 3.8 m source deck to +300 kV on seven twin ribbed porcelain columns using a 300 kV / 50 mA Cockcroft–Walton supply. Three oil-filled 350 kV isolation transformers feed 30 kVA of AC power up to the deck inside an equipotential 4-inch conduit, while dielectric optical fiber bridges Ethernet between the floating and grounded CompactRIO control racks with zero metallic path.',
    engineeringChoice:
      'Keeping the target at 0 V earth ground lets chilled cooling water, the rotary motor, the Tritium Handling & Recovery System (THRS), concrete shielding, and close-in detectors run safely without 300 kV clearances. Smooth 6-inch OD stainless corona rings (r = 76.2 mm), a 150 kV mid-plane bleeder divider, and four 75 kV resistor-graded NEC acceleration tubes keep open-air electric fields comfortably below air breakdown (~30 kV/cm).',
    failureMode:
      'A single exposed sharp corner at 300 kV or an ungraded ceramic stage concentrates field past ~30 kV/cm, triggering audible corona hiss, ozone production, and sudden air arcs; any stray copper wire crossing the HV gap destroys control electronics in one spark.',
    equationLatex:
      'E_{\\text{surf}} \\approx \\frac{V}{r\\,\\ln(R/r)} < 30\\,\\mathrm{kV/cm}, \\qquad V_{\\text{stage}} = \\frac{300\\,\\mathrm{kV}}{4\\text{ NEC tubes}} = 75\\,\\mathrm{kV}',
    equationCaption:
      'Large-radius 6-inch corona tubing tames peak air fields, while resistive ladders divide 300 kV evenly across the 150 kV deck mid-plane and four 75 kV NEC stages.',
    chartId: 'fig2-schematic',
    embeddedControl: 'hv-voltage',
    predictPrompt:
      'Ramp the HV deck voltage toward 300 kV and inspect the 3-potential topology below. Notice which subsystems float at +300 kV and which stay at 0 V ground—what single link carries control telemetry between them?',
    defense: {
      prompt:
        'Why does IPR float the ion source and LEBT at +300 kV on porcelain insulators instead of keeping the source grounded and biasing the tritium target to −300 kV?',
      options: [
        'Keeping the target at 0 V lets water cooling, rotary drives, the Tritium Handling & Recovery System (THRS), and nearby neutron diagnostics operate at earth ground.',
        'A negatively biased target at −300 kV would repel positive D⁺ ions before they could strike the TiT film.',
        'Dielectric optical fiber can only transmit telemetry downward from positive high voltage to earth ground.',
      ],
      correctIndex: 0,
      explanation:
        'Either polarity accelerates D⁺ identically, but floating the target at −300 kV would force pressurized water cooling, tritium exhaust lines, rotary shafts, and nearby experimental assemblies to survive 300 kV standoff.',
    },
  },
  {
    id: 'bottleneck-4-optics',
    step: 4,
    title: 'Focusing a Space-Charge Beam: Solenoid, Emittance & Twiss α',
    subtitle: 'Reading phase-space ellipses and matching a diverging D⁺ beam into the NEC column',
    focusId: 'lebt-bds',
    lens: 'beam',
    highlightIds: ['ecris', 'lebt-bds', 'lebt-quads', 'mebt-quads', 'vacuum-system'],
    summary:
      'A 10 mA, 35 keV D⁺ beam constantly pushes itself outward by space-charge repulsion while carrying finite phase-space spread from the ECR plasma—its normalized RMS emittance (ε_n,x = 0.27, ε_n,y = 0.32 π·mm·mrad). Right after the 90° dipole, IPR scans both transverse phase spaces (x, x′) and (y, y′). Three Twiss parameters describe each ellipse: β sets the beam width (σ = √(εβ)), γ = (1 + α²)/β sets the angular spread, and α = −½ dβ/ds sets its tilt. When α < 0, outer particles angle outward (x and x′ share the same sign), meaning the beam is diverging.',
    engineeringChoice:
      'Because IPR measures negative Twiss α in both planes (α_x = −1.63, α_y = −2.12) and an elliptical 10.8 × 7.4 mm profile, an alternating-gradient LEBT quadrupole triplet sits right downstream to refocus X and Y independently into the circular NEC column. Past the column, a grounded MEBT quadrupole triplet (re-tuned across 100, 200, and 300 keV) shapes the target spot inside a 10⁻⁷ mbar oil-free vacuum.',
    failureMode:
      'Mistuning the extraction solenoid against extraction voltage clips beam before the dipole; injecting an expanding, unmatched Twiss ellipse into the NEC column scrapes internal electrodes, spawning back-streaming electrons, bremsstrahlung X-rays, and HV trips.',
    equationLatex:
      '\\alpha \\equiv -\\frac{1}{2}\\frac{d\\beta}{ds} < 0\\;\\text{(diverging)}, \\qquad \\varepsilon_{\\text{norm}} = \\beta_r\\gamma_r\\sqrt{\\langle x^2\\rangle\\langle x^{\\prime 2}\\rangle - \\langle x x\'\\rangle^2}',
    equationCaption:
      'Negative Twiss α tilts the phase-space ellipse upward to the right (positive x–x′ correlation), marking a diverging beam that needs quadrupole refocusing.',
    chartId: 'emittance',
    embeddedControl: 'solenoid',
    predictPrompt:
      'Adjust the LEBT solenoid current across 180–240 A and observe the ECRIS beam-current response. Compare the two real Twiss ellipses below: which plane diverges more steeply?',
    defense: {
      prompt:
        'In the measured LEBT phase-space plots above, both planes have α < 0 (α_x = −1.63, α_y = −2.12) and tilt upward from bottom-left to top-right. What does that tilt tell you physically about the beam?',
      options: [
        'The beam is converging rapidly to a focus right inside the diagnostic tank, so the downstream LEBT quadrupoles should be turned off.',
        'Ions at positive displacement x also have positive outward angle x′, so the beam is diverging and needs the LEBT quadrupole triplet to refocus it into the column.',
        'The beam has split into two distinct charge states with opposite deflections inside the 90° analyzer.',
      ],
      correctIndex: 1,
      explanation:
        'Since α = −½ dβ/ds, negative α means dβ/ds > 0: particles farther from the axis point outward (positive x–x′ correlation), expanding the envelope until the LEBT quadrupole triplet turns it back inward.',
    },
  },
  {
    id: 'bottleneck-5-thermal',
    step: 5,
    title: 'The 200 °C Tritium Cliff: Stationary vs. Rotating Targets',
    subtitle: 'Cutting 32 MW/m² down to 2.2 MW/m²—and calibrating neutrons without room-scatter bias',
    focusId: 'tritium-target',
    lens: 'beam',
    highlightIds: ['tritium-target', 'neutron-diagnostics', 'mebt-bds'],
    summary:
      'At 250 keV and 8 mA, 2.0 kW of beam power lands on an elliptical 10.8 × 7.4 mm (0.63 cm²) spot—a fierce 32 MW/m² deposited inside just 2 µm of titanium tritide. Above ~200 °C, tritium thermally desorbs out of titanium while implanted deuterons dilute the stopping zone, capping IPR’s stationary 48.6 Ci target at 1.56 × 10¹¹ n/s. Spinning a water-cooled 270 Ci target at ~500 rpm sweeps the beam around an annular track 14.5× larger in area, slashing effective heat flux to 2.2 MW/m² and unlocking 1.44 × 10¹² n/s.',
    engineeringChoice:
      'To measure that 10¹² n/s output without concrete-wall room-scatter errors that skew moderated ³He counters, IPR places an Associated Alpha Diagnostic (AAD) inside a 200 cm vacuum drift tube at 150° backward. Every D(T,n)⁴He fusion sends one 2.69 MeV alpha backward in coincidence with a 15.15 MeV forward neutron; multiplying by the exact kinematic solid-angle anisotropy factor (A_aniso ≈ 1.21 at 250 keV) gives a drift-free absolute yield anchor.',
    failureMode:
      'Driving 8 mA into an unrotated TiT disc pushes the film past 200 °C within seconds, baking tritium straight into the vacuum pumps and Tritium Handling & Recovery System (THRS); neglecting the 150° kinematic anisotropy factor A_aniso underestimates true neutron yield by ~20%.',
    equationLatex:
      'q_{\\text{eff}} = \\frac{V I}{14.5\\,A_{\\text{spot}}} \\approx 2.2\\,\\mathrm{MW/m^2}, \\qquad Y_n = \\frac{4\\pi\\,R_\\alpha}{\\Delta\\Omega_{\\mathrm{AAD}}}\\,A_{\\text{aniso}}(150^\\circ)',
    equationCaption:
      'Rotation spreads 2.0 kW by 14.5× to stay under the 200 °C desorption cliff; 150° backward associated alphas (2.69 MeV, A_aniso ≈ 1.21) anchor absolute yield.',
    chartId: 'rotating-energy',
    embeddedControl: 'target-mode',
    predictPrompt:
      'Switch between Stationary 48.6 Ci TiT and Rotating 270 Ci TiT at 250 keV, 8 mA. Predict how much the effective surface heat flux drops—and watch the live operating dot jump on the energy-sweep validation chart.',
    defense: {
      prompt:
        'Why does IPR anchor its neutron calibration with an Associated Alpha Diagnostic at 150° backward inside a 200 cm vacuum tube instead of relying solely on a moderated ³He counter in the hall?',
      options: [
        'Charged alpha particles pass through concrete shielding more cleanly than 14 MeV neutrons, giving higher count rates outside the vault.',
        'At 150° backward, kinematic boost raises the alpha energy above 14 MeV so it stands cleanly above background gamma rays.',
        'Each fusion creates one alpha per neutron; counting 2.69 MeV alphas in a known vacuum solid angle (corrected by A_aniso ≈ 1.21) eliminates hall room-scatter bias.',
      ],
      correctIndex: 2,
      explanation:
        'Moderated ³He counters pick up neutrons scattering back off the 15 × 15 m concrete walls. Charged 2.69 MeV alphas travel straight down the evacuated drift tube with zero room return, yielding an absolute calibration once corrected for the 150° lab-to-CM Jacobian.',
    },
  },
  {
    id: 'bottleneck-6-sota',
    step: 6,
    title: 'Breaking Every Ceiling: Modern SOTA Architectures',
    subtitle: 'Six frontier replacements that shatter IPR’s thermal, voltage, power, and cross-section limits',
    focusId: 'tritium-target',
    lens: 'hardware',
    highlightIds: ['tritium-target', 'accel-column', 'hvps', 'ecris', 'bending-magnet'],
    summary:
      'Every bottleneck we traced in IPR’s 300 kV machine points directly to a modern architectural replacement. Supersonic T₂ gas targets (Phoenix/SHINE) and flowing liquid-lithium jets (IFMIF/Marathon) break the 200 °C solid-TiT thermal cliff and titanium’s high-Z stopping drag; CW RFQ linacs break the 300 kV open-air electrostatic voltage ceiling to exceed 100 mA CW; SiC resonant inverters inside pressurized SF₆/eco-gas tanks shrink the 15 × 15 m hall by 5×; Halbach permanent magnets remove multi-kW copper supplies from the floating deck; and spin-polarized D–T aligns nuclear spins into the J = 3/2⁺ resonance for +50% yield at identical beam heat.',
    engineeringChoice:
      'Every upgrade trades one physical ceiling for a new engineering burden: IPR hits an economical sweet spot (1.44 × 10¹² n/s measured, 5 × 10¹² n/s design) in a compact university-scale hall, whereas gas targets add closed-loop tritium recirculation and CW RFQs demand megawatt RF amplifiers and ±20 µm copper vane tolerances.',
    failureMode:
      'Cranking beam current blindly past 15–20 mA on a solid TiT target only accelerates film burnout; climbing from 10¹² to 10¹⁴–10¹⁷ n/s requires replacing the limiting subsystem rather than turning up the same knob.',
    equationLatex:
      'Y_{\\text{SOTA}} \\propto \\underbrace{I_{\\mathrm{D}^+}}_{\\text{RFQ }100+\\,\\mathrm{mA}} \\cdot \\underbrace{\\frac{\\sigma_{\\mathrm{DT}}^{\\text{pol}}}{\\sigma_{\\mathrm{DT}}}}_{1.5\\times\\text{ spin}} \\cdot \\underbrace{\\frac{S_{\\mathrm{TiT}}}{S_{\\mathrm{LiT}}}}_{\\sim 2\\times\\text{ low-}Z}',
    equationCaption:
      'Next-generation neutron sources attack all three levers in the thick-target integral independently: beam current, nuclear cross section, and target stopping power.',
    chartId: 'rotating-current',
    embeddedControl: 'sota-jump',
    predictPrompt:
      'Look at the dashed 8–15 mA extrapolation beyond IPR’s measured 1–8 mA points below—then open any of the 6 SOTA 3D models to see how frontier machines replace the limiting subsystem.',
    defense: {
      prompt:
        'Even with a 50 mA deuteron beam, why can a solid rotating TiT target not sustain the 10¹⁴+ n/s continuous output of a supersonic T₂ gas target or flowing liquid-lithium jet?',
      options: [
        'Solid TiT is capped by conductive heat removal below the ~200 °C tritium desorption cliff and rapid film depletion, whereas flowing gas or liquid-Li targets convect tens of kilowatts continuously without burning out.',
        'Solid titanium captures 14.1 MeV neutrons before they can escape the 2.5 µm active layer.',
        'A 50 mA deuteron beam cannot be bent by a 90° mass analyzer unless the downstream target is a fluid.',
      ],
      correctIndex: 0,
      explanation:
        'At tens of kilowatts of beam deposition, conductive cooling through a 2.5 µm TiT film exceeds the ~200 °C tritium desorption cliff and rapidly depletes the hydride; flowing gas or liquid-metal targets continuously renew the target medium and carry heat away convectively.',
    },
  },
];

export const WALKTHROUGH_CHAPTERS = CHAPTERS;
