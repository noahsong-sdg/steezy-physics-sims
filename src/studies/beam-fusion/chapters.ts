/**
 * Complete technical curriculum for the IPR 14-MeV D-T Accelerator Neutron Generator
 * (S. Vala et al., Fusion Engineering and Design 217, 2025, 115158):
 *  - 18 inspectable 3D CAD subsystems (all 14 numbered Fig. 1 items + 4 cross-cutting architectures)
 *  - 10 guided walkthrough chapters ("Follow a Deuteron") with engineering choices, failure modes,
 *    KaTeX equations, empirical paper charts, and 1-question Socratic Defense checks.
 */
import type {StageLens} from './accelerator-stage.js';

export type ChartId =
  | 'solenoid-sweep'
  | 'mw-power-sweep'
  | 'gas-flow-sweep'
  | 'beam-profile'
  | 'emittance-phase'
  | 'stationary-yield'
  | 'rotating-energy'
  | 'rotating-current';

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
  readonly defense: DefenseQuestion;
}

export const SUBSYSTEMS: readonly SubsystemSpec[] = [
  {
    id: 'isolation-transformer',
    figNumber: '#1',
    name: '350 kV Isolation Transformer Bank',
    potentialLabel: '300 kV',
    summary: 'Three oil-filled high-voltage isolation transformers (two 7.5 kVA + one 15 kVA = 30 kVA total) delivering standard AC domestic power up to the 300 kV floating HV deck.',
    designChoice: 'Floating all ECRIS, LEBT magnet supplies, CompactRIO electronics, and water chiller at 300 kV avoids running a 300 kV motor-generator shaft. Cables exit the common HV secondary terminal inside a 4-inch metallic conduit held at exact deck equipotential.',
    failureMode: 'Any potential difference between the conduit, common terminal, and HV deck sparks across the AC insulation; inadequate standoff oil/porcelain margin flashes over during 300 kV conditioning.',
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
    summary: 'FUG cascade voltage-multiplying DC high-voltage power supply that lifts the entire HV deck and ion source up to +300 kV relative to earth ground.',
    designChoice: 'A Cockcroft–Walton diode–capacitor multiplier delivers low voltage ripple, tight regulation, and high reliability at 50 mA continuous load (15 kW DC), remotely controlled via RS-232 with hardware interlocks.',
    failureMode: 'High voltage ripple modulates ion energy across the D–T cross-section resonance and causes chromatic defocusing inside the MEBT quadrupole triplet.',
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
    summary: 'Pantechnik SILHI 2.45 GHz Electron Cyclotron Resonance Ion Source paired with a 15–38 kV extraction gap and 180–240 A focusing solenoid.',
    designChoice: 'At 2.45 GHz, electron cyclotron resonance occurs at B = 87.5 mT, generating a dense, filament-free, long-life deuterium plasma yielding up to 20 mA (14 mA mixed in commissioning) with high monatomic D⁺ fraction.',
    failureMode: 'Mistuning solenoid current against extraction voltage shifts the plasma meniscus and over-focuses or clips the beam before the 90° magnet; excess gas flow spikes molecular D₂⁺/D₃⁺ and charge-exchange losses.',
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
    summary: 'C-yoke dipole magnet on the HV deck that bends pure D⁺ by 90° into the main beamline while rejecting molecular D₂⁺ and D₃⁺ ions. Its 4 top fiducials define the 2818 mm hall reference plane.',
    designChoice: 'Only monatomic D⁺ gets the full 250–300 keV per deuteron. Molecular D₂⁺ splits its energy in half upon hitting the TiT lattice (E/2 per D), contributing almost no D–T fusion while dumping heat and outgassing tritium.',
    failureMode: 'Accelerating unseparated D₂⁺/D₃⁺ wastes HVPS current, heats the TiT surface unnecessarily, accelerates tritium depletion, and degrades target lifetime.',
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
    summary: 'Seven twin ribbed porcelain insulator columns plus a PTFE stand holding the multi-ton HV deck 1205 mm above the hall floor.',
    designChoice: 'Splitting each column into two stacked porcelain insulators joined by a zinc-steel middle flange divides the 300 kV standoff cleanly into two 150 kV stages, cutting electric-field crowding near the floor and deck corners.',
    failureMode: 'Uneven floor shimming stresses brittle porcelain in tension; skipping the 150 kV mid-plane divider concentrates electric field at the top flange and triggers surface flashover.',
    specs: [
      {label: 'Columns', value: '7 twin porcelain insulators + PTFE stand'},
      {label: 'Floor-to-Deck Height', value: '1205 mm (floor shims tapped)'},
      {label: 'Voltage Grading', value: '0 V floor · 150 kV mid-flange · 300 kV top'},
      {label: 'Hall Anchors', value: '29 drilled coordinate points (Fig. 3)'},
    ],
  },
  {
    id: 'bleeder-resistor',
    figNumber: '#6',
    name: 'HV Bleeder Resistor Column',
    potentialLabel: '150 kV Graded',
    summary: 'High-resistance graded discharge column bridging the 300 kV deck, 150 kV mid-plane, and earth ground.',
    designChoice: 'Provides a deterministic resistive path that pins the 150 kV mid-flange potential against stray leakage currents and safely drains stored electrostatic capacitance on the HV deck during shutdown.',
    failureMode: 'Without bleeder grading, surface humidity variations make the two porcelain halves share voltage unevenly; stored charge after HVPS trip remains lethal to personnel.',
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
    summary: 'Elevated 3584 × 3784 × 3857 mm metallic platform enclosed in 6-inch OD (2 mm wall) AISI 304 stainless-steel corona tubing at both 300 kV and 150 kV levels.',
    designChoice: 'Large-radius (r = 76.2 mm) polished stainless tubes cap the surface electric field well below air breakdown (~30 kV/cm), enclosing every sharp cabinet corner, bolt, and chiller edge inside a smooth Faraday-like 300 kV envelope.',
    failureMode: 'Any exposed sharp edge at 300 kV initiates audible corona discharge, ozone/NOₓ production, HVPS current drain, and sudden air arcs to the hall walls.',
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
    summary: 'UHV diagnostic tank immediately downstream of the 90° bending magnet housing X–Y emittance slits, a wire beam profile monitor (BPM), and a retractable Faraday cup.',
    designChoice: 'Characterizing pure D⁺ current, elliptical profile (10.8 × 7.4 mm), and normalized RMS emittance (0.27 / 0.32 π mm·mrad) before the 300 kV acceleration column lets operators match beam Twiss parameters before high-energy losses can activate hardware.',
    failureMode: 'Injecting a mismatched or diverging low-energy beam into the NEC column scrapes the internal accelerating electrodes, triggering secondary electron emission and HV breakdown.',
    specs: [
      {label: 'Instruments', value: 'X–Y slit-wire scanner, BPM, Faraday cup'},
      {label: 'Optimized Beam Width', value: '10.8 mm (X) × 7.4 mm (Y) @ 9.6 mA'},
      {label: 'Normalized Emittance', value: '0.27 (X) / 0.32 (Y) π mm·mrad @ 9 mA'},
      {label: 'Twiss (X / Y)', value: 'α = −1.63/−2.12 · β = 0.53/0.62'},
    ],
  },
  {
    id: 'lebt-quads',
    figNumber: '#9',
    name: 'LEBT Quadrupole Triplet Magnet',
    potentialLabel: '300 kV',
    summary: 'Three alternating-gradient quadrupole magnets on the HV deck matching the analyzed 35–38 keV D⁺ beam into the electrostatic acceleration column.',
    designChoice: 'Because a single quadrupole focuses in one transverse plane while defocusing in the other, a triplet provides independent X and Y waist control to match the asymmetric beam exiting the 90° sector dipole into the circular column aperture.',
    failureMode: 'Poor quadrupole matching produces an oversized or astigmatic waist inside the 4-stage column, dropping transmission from LEBT (11 mA) to MEBT (8 mA) sharply.',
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
    summary: 'Four National Electrostatics Corp. (NEC) UHV acceleration tubes bolted in series, each rated 75 kV in air, dropping the beam from +300 kV down to earth ground.',
    designChoice: 'Multiple external air-side resistor strings enforce a uniform potential gradient across all four 75 kV tubes, while shaped internal electrodes provide simultaneous electrostatic acceleration and weak radial focusing under 10⁻⁷ mbar UHV.',
    failureMode: 'Uneven resistor grading over-volts one tube above 75 kV in air; poor vacuum or beam scraping spawns back-streaming electrons that generate intense bremsstrahlung X-rays and trip the HVPS.',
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
    summary: 'Grounded post-acceleration diagnostic tank with BPM, Faraday cup, non-interceptive DC current transformer (NPCT), and two vacuum gate valves.',
    designChoice: 'Gate Valve #1 isolates the UHV acceleration column from MEBT maintenance, while Gate Valve #2 isolates the radioactive tritium target chamber so TiT targets can be swapped without venting the entire accelerator.',
    failureMode: 'Venting the column during target replacement ruins weeks of UHV/HV conditioning; tritium back-migration without Gate Valve #2 contaminates the MEBT pumps.',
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
    summary: 'Three grounded quadrupole magnets commissioned across 100, 200, and 300 keV phases to focus the accelerated D⁺ beam onto the tritium target.',
    designChoice: 'Magnetic rigidity scales as √E, so the MEBT triplet is re-tuned in three energy phases (100 → 200 → 300 keV) to keep a controlled spot diameter on the TiT target without peaking the local heat flux.',
    failureMode: 'Over-focusing to a pinpoint spot melts or thermally outgasses tritium from the TiT layer in seconds; under-focusing scrapes the target aperture flange.',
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
    summary: 'Grounded H-frame dipole magnet downstream of the MEBT triplet that steers the accelerated beam cleanly onto the rotating tritium target or auxiliary beam ports.',
    designChoice: 'Allows fine horizontal steering and future multi-port experimental lines (e.g., cross-section foils, TBM mock-ups, or isotope irradiation stations) from a single accelerator.',
    failureMode: 'Stray magnetic ripple shifts the beam off the active rotating TiT track onto the copper clamping ring, collapsing neutron yield.',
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
    summary: 'Solid titanium-tritide (TiT, T/Ti ≥ 1.5) target on a water-cooled copper backing—commissioned first as a 48.6 Ci stationary 40 mm disc and then upgraded to a 270 Ci rotating target.',
    designChoice: 'At 250 keV and 8 mA, the beam deposits 2.0 kW into a ~0.63 cm² spot (~32 MW/m² stationary!). Rotating the 270 Ci target spreads heat over a continuous ring (~14× larger area), keeping TiT below its ~200 °C thermal outgassing cliff and unlocking 1.4 × 10¹² n/s.',
    failureMode: 'Exceeding ~200 °C thermally desorbs tritium from TiT into the vacuum pumps, permanently killing target yield and creating a tritium exhaust burden for the THRS.',
    specs: [
      {label: 'Stationary Test Target', value: '48.6 ± 2 Ci, 40 mm dia → 1.56 × 10¹¹ n/s'},
      {label: 'Rotating Target', value: '270 Ci TiT (T/Ti ≥ 1.5) → 1.4 × 10¹² n/s'},
      {label: 'Continuous / Design', value: '1.2 × 10¹² n/s avg · 5 × 10¹² n/s design'},
      {label: 'Cooling', value: 'High-velocity chilled water through Cu backing'},
    ],
  },
  {
    id: 'vacuum-system',
    figNumber: 'V1–4',
    name: '4-Station UHV Vacuum System',
    potentialLabel: '3-Potential',
    summary: 'Four identical pumping stations (2 on the 300 kV LEBT deck, 2 on the grounded MEBT/target line), each pairing a 700 L/s turbomolecular pump with a 15 m³/h oil-free scroll pump.',
    designChoice: 'Oil-free scroll roughing prevents hydrocarbon back-streaming that would carbon-foul the TiT surface and degrade HV insulators; differential pumping across LEBT removes neutral D₂ gas from the ECRIS before the 300 kV column reaches 10⁻⁷ mbar.',
    failureMode: 'High residual gas pressure in the column causes D⁺ charge exchange (creating neutral atoms that miss downstream magnets) and high-voltage vacuum arcs.',
    specs: [
      {label: 'Pumping Stations', value: '4 × (700 L/s TMP + 15 m³/h oil-free scroll)'},
      {label: 'Base Pressure', value: '10⁻⁷ mbar prior to beam extraction'},
      {label: 'Gauges & Valves', value: 'Full-range + Pirani gauges, roughing isolation valves'},
    ],
  },
  {
    id: 'control-system',
    figNumber: 'C1–3',
    name: '3-Potential Control & Optical-Fiber Architecture',
    potentialLabel: '3-Potential',
    summary: 'Cosy Lab / NI CompactRIO control network split across three reference potentials—300 kV HV Deck, 0 V Hall Ground, and Control Room PC—bridged solely by dielectric optical fiber (Fig. 2).',
    designChoice: 'Standard copper Ethernet cannot cross a 300 kV potential jump. Running TCP/IP over optical fiber between the HV Deck Ethernet switch and Ground Ethernet switch gives full real-time control of ECRIS, Sigmaphi supplies, Faraday cups, and interlocks with zero galvanic path.',
    failureMode: 'Any metallic sensor cable or ground loop crossing the HV gap destroys control electronics during a single 300 kV spark.',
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
    summary: 'Three cross-calibrated neutron yield diagnostics: an Associated Alpha Diagnostic (AAD) at 200 ± 1 cm and 150° backward, a close-in diamond detector, and a ³He proportional counter.',
    designChoice: 'Every D(T,n)⁴He reaction creates one 14.1 MeV neutron and one ~3.5 MeV alpha particle nearly back-to-back. Counting alphas in a known tiny solid angle at 150° gives an absolute, scatter-free neutron yield calibration independent of room return!',
    failureMode: 'Relying solely on moderated ³He counters without AAD calibration introduces large systematic errors from neutrons back-scattering off the 15 × 15 m concrete hall walls.',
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
    summary: 'Anchored beamline pedestals aligned to 0.1 mm via laser tracker across 29 floor coordinates, plus three separate < 1 Ω grounding systems (System, Signal, Redundant).',
    designChoice: 'Separating heavy HV fault return currents (System Ground) from sensitive low-voltage CompactRIO/diagnostic references (Signal Ground), each below 1 Ω, prevents 300 kV arc transients from corrupting measurements or crashing PLCs.',
    failureMode: 'Sharing one high-impedance ground lets a single HVPS spark lift the signal-ground reference by kilovolts, frying ADC cards.',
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
    id: 'overview',
    step: 1,
    title: 'Architecture of a 14-MeV Beam-Driven Source',
    subtitle: 'Why accelerate a 300 keV deuteron beam into a solid tritium target?',
    focusId: 'hv-deck',
    lens: 'hardware',
    highlightIds: ['hv-deck', 'ecris', 'accel-column', 'tritium-target'],
    summary: 'Unlike a tokamak that heats bulk plasma to ~15 keV, an accelerator neutron generator invests all its energy in a directed 100–300 keV D⁺ beam aimed straight into a cold solid titanium-tritide (TiT) target. The D–T fusion cross section peaks near 110 keV lab energy, letting a lab-scale 11-meter machine in a 15 × 15 m hall reach 1.4 × 10¹² n/s continuously (5 × 10¹² n/s design).',
    engineeringChoice: 'IPR floats the entire ion source and Low Energy Beam Transport (LEBT) at +300 kV so the massive rotating tritium target, cooling water, shielding, and experimental test-blanket mock-ups stay safely at 0 V earth ground.',
    failureMode: 'Flipping the polarity (putting the target at −300 kV) would force high-pressure cooling water, tritium recovery lines, rotary shaft motors, and nearby neutron detectors to survive 300 kV insulation.',
    equationLatex: '\\mathrm{D}^+ + \\mathrm{T} \\longrightarrow \\,^4\\mathrm{He}\\;(3.5\\,\\mathrm{MeV}) + n\\;(14.1\\,\\mathrm{MeV}) \\qquad Q = 17.59\\,\\mathrm{MeV}',
    equationCaption: 'D–T fusion kinematics: 80% of the 17.6 MeV reaction energy exits in the 14.1 MeV fast neutron.',
    defense: {
      prompt: 'Why does IPR float the ion source and LEBT at +300 kV instead of floating the tritium target at −300 kV?',
      options: [
        'Keeping the target at 0 V lets water cooling, tritium handling (THRS), rotary drives, and close-in neutron diagnostics operate at earth ground.',
        'Negatively charged targets repel positive D⁺ ions.',
        'Porcelain insulators only hold positive DC polarity.',
      ],
      correctIndex: 0,
      explanation: 'At 0 V ground, the target can be water-cooled, rotated, shielded, and surrounded by detectors and Test Blanket Modules without 300 kV high-voltage clearances.',
    },
  },
  {
    id: 'hv-power',
    step: 2,
    title: '300 kV HVPS & 350 kV Isolation Transformers',
    subtitle: 'Getting 30 kVA of ordinary AC wall power up onto a +300 kV island',
    focusId: 'isolation-transformer',
    lens: 'potential',
    highlightIds: ['isolation-transformer', 'hvps'],
    summary: 'The FUG 300 kV / 50 mA Cockcroft–Walton cascade HVPS lifts the entire HV deck to +300 kV DC. Simultaneously, equipment sitting on that deck (microwave magnetron, magnet supplies, water chiller, CompactRIO) needs ~30 kVA of regular AC power. Three oil-filled 350 kV isolation transformers (two 7.5 kVA + one 15 kVA) pass AC across the 300 kV magnetic gap.',
    engineeringChoice: 'The HVPS 300 kV output connects directly to the common secondary terminal of the three transformers, and their AC cables travel into the HV deck inside a 4-inch metallic conduit held at identical 300 kV equipotential—eliminating any voltage stress between pipe and wires.',
    failureMode: 'If the 4-inch conduit were grounded instead of tied to the common 300 kV terminal, the AC cables inside would instantly punch through their 600 V jacket insulation.',
    equationLatex: 'P_{\\text{HVPS,max}} = V_{\\text{deck}} \\cdot I_{\\max} = 300\\,\\mathrm{kV} \\times 50\\,\\mathrm{mA} = 15\\,\\mathrm{kW}',
    equationCaption: 'Maximum HVPS DC power (15 kW) alongside 30 kVA AC isolation transformer capacity for on-deck subsystems.',
    defense: {
      prompt: 'Why are the HVPS output, the transformer common terminal, the 4-inch metallic pipe, and the HV deck all bonded together at equipotential?',
      options: [
        'To increase the step-up voltage ratio of the isolation transformers.',
        'To eliminate potential differences along the AC power run so internal cables cannot spark to the conduit.',
        'To act as a magnetic shield for the 90° bending magnet.',
      ],
      correctIndex: 1,
      explanation: 'Inside an equipotential 300 kV conduit, the AC cables only see their normal 230/400 V line-to-line voltage rather than 300 kV to the pipe wall.',
    },
  },
  {
    id: 'hv-deck',
    step: 3,
    title: 'HV Deck, 7 Twin Insulators & Corona Rings',
    subtitle: 'Holding 300 kV in open air without audible corona or flashover',
    focusId: 'hv-support',
    lens: 'potential',
    highlightIds: ['hv-support', 'hv-deck', 'bleeder-resistor'],
    summary: 'The 3584 × 3784 × 3857 mm HV deck floats 1205 mm above the hall floor on seven twin ribbed porcelain insulator columns plus a PTFE stand. Every sharp rack edge is surrounded by 6-inch OD (2 mm wall) AISI 304 stainless-steel corona tubing.',
    engineeringChoice: 'Each support column uses two porcelain insulators separated by a zinc-steel mid-flange tied to a second 150 kV corona ring and a bleeder resistor divider. Splitting 300 kV into two graded 150 kV tiers prevents field pile-up near the top corners.',
    failureMode: 'A sharp 1 mm cabinet edge at 300 kV creates local electric fields exceeding the ~30 kV/cm breakdown threshold of air—producing hissing corona, ozone, HVPS trips, and destructive arcs during the 10 kV commissioning steps.',
    equationLatex: 'E_{\\text{surface}} \\approx \\frac{V}{r\\,\\ln(R/r)} < E_{\\text{air}} \\approx 30\\,\\mathrm{kV/cm} \\qquad (r = 76.2\\,\\mathrm{mm})',
    equationCaption: 'Increasing conductor radius r with 6-inch OD stainless tubing slashes peak surface electric field below air ionization.',
    defense: {
      prompt: 'What is the purpose of the zinc-steel middle flanges and mid-level stainless tubing halfway up the 7 support insulators?',
      options: [
        'They act as a 150 kV voltage divider tier so both insulator halves share the 300 kV standoff evenly.',
        'They carry chilled cooling water up to the ECRIS magnetron.',
        'They serve as the return path for the 14-MeV neutron shielding.',
      ],
      correctIndex: 0,
      explanation: 'Grading the support stack with a 150 kV mid-plane and bleeder resistor prevents electric-field crowding across the upper ceramic insulator.',
    },
  },
  {
    id: 'ecris',
    step: 4,
    title: '2.45 GHz ECRIS & Extraction Optics',
    subtitle: 'Creating a dense, filament-free deuterium plasma and matching the extraction lens',
    focusId: 'ecris',
    lens: 'beam',
    highlightIds: ['ecris'],
    summary: 'The Pantechnik SILHI 2.45 GHz ECRIS injects 100–400 W of microwave power into 9–15 sccm of deuterium gas inside a resonant magnetic trap (B_ECR = 87.5 mT). A 15–38 kV extraction gap pulls up to 20 mA of mixed deuterium ions directly into a 180–240 A focusing solenoid.',
    engineeringChoice: 'Because ECR ionization has no hot filament to sputter away in plasma, it supports multi-hour continuous operation (±1% over 8 hours). Notice in Fig. 5 how higher extraction voltage shifts the optimal solenoid current upward (from 205 A at 25 kV to ≥ 235 A at 38 kV) because faster ions have higher magnetic rigidity!',
    failureMode: 'At 25 kV, pushing the solenoid past 210 A over-focuses the beam ahead of the bending magnet entrance, causing beam current to plunge from 8.2 mA down to 3.1 mA (Fig. 5).',
    equationLatex: 'B_{\\text{ECR}} = \\frac{2\\pi f_{\\text{MW}}\\,m_e}{e} = \\frac{2\\pi (2.45\\,\\mathrm{GHz})\\,m_e}{e} \\approx 87.5\\,\\mathrm{mT}',
    equationCaption: 'Electron cyclotron resonance condition at 2.45 GHz; solenoid focal length scales as f ∝ V_ext / I_sol².',
    chartId: 'solenoid-sweep',
    defense: {
      prompt: 'In Fig. 5, why does the peak beam current shift to higher solenoid current (205 A → 235 A) as extraction voltage rises from 25 kV to 38 kV?',
      options: [
        'Higher extraction voltage makes the deuterons faster and magnetically stiffer, requiring stronger solenoid B-field for the same focal length.',
        'Higher extraction voltage cools the solenoid copper windings.',
        'Higher extraction voltage converts D⁺ into D₃⁺, which needs less focusing.',
      ],
      correctIndex: 0,
      explanation: 'Magnetic solenoid focusing power scales as B² / V_ext, so raising extraction voltage V_ext requires proportionally higher solenoid current I_sol ∝ √V_ext to keep the waist at the 90° magnet.',
    },
  },
  {
    id: 'mass-analyzer',
    step: 5,
    title: '90° Bending Magnet: Separating D⁺ from D₂⁺ & D₃⁺',
    subtitle: 'Why throwing away 3 mA of beam current actually makes the neutron generator better',
    focusId: 'bending-magnet',
    lens: 'beam',
    highlightIds: ['bending-magnet'],
    summary: 'The raw 14 mA beam leaving the ECRIS contains three ion species: D⁺, D₂⁺, and D₃⁺. Passing through the 90° dipole magnet bends monatomic D⁺ onto the main axis (11 mA pure D⁺), while heavier D₂⁺ and D₃⁺ have √2× and √3× larger Larmor radii and dump harmlessly into the outer chamber wall.',
    engineeringChoice: 'A D₂⁺ ion accelerated across 250 kV arrives with 250 keV total—which splits to only 125 keV per deuteron inside the TiT solid. Because thick-target D–T yield drops steeply with energy, D₂⁺ and D₃⁺ dump 100% of their heat into the target for a tiny fraction of the neutron yield while driving tritium outgassing.',
    failureMode: 'Omitting mass separation heats the TiT surface with low-yield molecular ions, cuts neutron yield per watt of target heat, and forces premature target failure. The magnet also carries 4 precision fiducials that set the 2818 mm hall reference plane.',
    equationLatex: 'R = \\frac{m v}{q B} = \\frac{\\sqrt{2 m E}}{q B} \\implies R_{\\mathrm{D}_2^+} = \\sqrt{2}\\,R_{\\mathrm{D}^+},\\quad R_{\\mathrm{D}_3^+} = \\sqrt{3}\\,R_{\\mathrm{D}^+}',
    equationCaption: 'At fixed extraction voltage E and dipole field B, molecular ions under-bend cleanly onto wider orbits.',
    chartId: 'gas-flow-sweep',
    defense: {
      prompt: 'Why does IPR intentionally dump D₂⁺ and D₃⁺ inside the 90° magnet on the HV deck instead of accelerating them onto the TiT target?',
      options: [
        'Each deuteron inside D₂⁺/D₃⁺ carries only E/2 or E/3 energy—yielding far fewer neutrons per watt while heating and outgassing the TiT target.',
        'D₂⁺ and D₃⁺ cannot be accelerated by an electrostatic column.',
        'Molecular deuterium absorbs 14.1 MeV neutrons before they exit the hall.',
      ],
      correctIndex: 0,
      explanation: 'At 250 kV, a D₂⁺ ion splits into two 125 keV deuterons whose combined thick-target neutron yield is far lower per watt of heat deposited than pure 250 keV D⁺, AND dumping them at 35 keV on the HV deck saves 300 kV HVPS load.',
    },
  },
  {
    id: 'lebt-optics',
    step: 6,
    title: 'LEBT Diagnostics, Emittance & Quadrupole Matching',
    subtitle: 'Measuring X–Y beam profile & phase space before the 300 kV jump',
    focusId: 'lebt-bds',
    lens: 'beam',
    highlightIds: ['lebt-bds', 'lebt-quads'],
    summary: 'Right after the 90° analyzer, the LEBT diagnostic tank measures pure D⁺ current (Faraday cup), transverse intensity profile (wire BPM: 10.8 mm X × 7.4 mm Y elliptical spot at 9.6 mA), and 2D phase-space emittance via slit-wire scanning (ε_n,x = 0.27, ε_n,y = 0.32 π mm·mrad at 9 mA). The LEBT quadrupole triplet then matches the beam into the NEC column.',
    engineeringChoice: 'Measuring normalized emittance and Twiss parameters (α, β, γ) at 37 keV lets operators verify beam quality and tune the triplet before turning on 300 kV—preventing electrode scraping inside the expensive NEC column.',
    failureMode: 'High emittance or a mismatched Twiss ellipse causes halo ions to strike the internal NEC electrodes, causing secondary-electron avalanches and conditioning trips.',
    equationLatex: '\\varepsilon_{\\text{norm}} = \\beta_r \\gamma_r\\,\\varepsilon_{\\text{rms}} = \\beta_r \\gamma_r\\,\\sqrt{\\langle x^2\\rangle\\langle x^{\\prime 2}\\rangle - \\langle x x\'\\rangle^2}',
    equationCaption: 'Normalized RMS emittance is conserved during ideal acceleration: IPR measures 0.27 (X) and 0.32 (Y) π mm·mrad.',
    chartId: 'emittance-phase',
    defense: {
      prompt: 'In Figs. 12–13, IPR measures α_x = −1.63 and α_y = −2.12 (both negative) at the LEBT slit-wire scanner. What does negative Twiss α tell you physically about the beam?',
      options: [
        'The beam is diverging (expanding in radius as it travels downstream) and needs the LEBT quadrupole triplet to refocus it into the column.',
        'The beam is traveling backward toward the ECRIS.',
        'The beam has zero energy spread.',
      ],
      correctIndex: 0,
      explanation: 'Since α = −½ dβ/ds, negative α means dβ/ds > 0—the beam envelope is expanding after leaving the 90° magnet, which is why the LEBT quadrupole triplet sits right downstream to refocus it.',
    },
  },
  {
    id: 'accel-column',
    step: 7,
    title: '300 kV NEC Acceleration Column',
    subtitle: 'Four 75 kV UHV tubes in series with shaped electrodes & resistor ladders',
    focusId: 'accel-column',
    lens: 'potential',
    highlightIds: ['accel-column'],
    summary: 'Exiting the HV deck, the pure D⁺ beam traverses four National Electrostatics Corp. (NEC) electrostatic acceleration tubes in series. Each tube holds 75 kV in ambient air (300 kV total) under 10⁻⁷ mbar UHV, accelerating deuterons from +300 kV down to 0 V ground.',
    engineeringChoice: 'Multiple external air-side resistor strings enforce a uniform potential drop across every ceramic ring, while the internal metal electrodes are contoured to provide radial electrostatic focusing alongside axial acceleration.',
    failureMode: 'If one external resistor degrades or opens, its adjacent tube sees > 75 kV and flashes over in air; residual pressure above 10⁻⁶ mbar triggers dark currents and X-ray bursts.',
    equationLatex: 'E_{\\text{final}} = q\\,V_{\\text{deck}} = 4 \\times (75\\,\\mathrm{keV}) = 300\\,\\mathrm{keV}, \\qquad \\bar{E}_z \\approx \\frac{300\\,\\mathrm{kV}}{110\\,\\mathrm{cm}} \\approx 2.7\\,\\mathrm{kV/cm}',
    equationCaption: 'Four 75 kV NEC stages keep the average air-side gradient well within conservative continuous-duty holding margins.',
    defense: {
      prompt: 'Why does the acceleration column wrap multiple resistor strings in air around the 4 NEC tubes instead of just applying 300 kV at one end and 0 V at the other?',
      options: [
        'To force a uniform potential step across every ceramic insulator and electrode gap, preventing any single gap from exceeding its 75 kV breakdown limit.',
        'To heat the ceramic tubes so deuterium gas will not condense on them.',
        'To generate an azimuthal magnetic field that bends the beam.',
      ],
      correctIndex: 0,
      explanation: 'Without resistive grading, stray capacitances to the hall floor and deck cause huge non-uniform voltage drops across the end stages, triggering surface flashover.',
    },
  },
  {
    id: 'mebt-vacuum',
    step: 8,
    title: 'MEBT Optics, 4× TMP Vacuum & 3-Potential Controls',
    subtitle: 'Transporting 8 mA at 10⁻⁷ mbar across three isolated electrical worlds',
    focusId: 'control-system',
    lens: 'vacuum',
    highlightIds: ['mebt-bds', 'mebt-quads', 'switching-magnet', 'vacuum-system', 'control-system'],
    summary: 'At earth ground, the accelerated beam passes Gate Valve #1, the MEBT diagnostics & NPCT current monitor, the grounded MEBT quadrupole triplet (commissioned at 100, 200, and 300 keV), the switching magnet, and Gate Valve #2. Four 700 L/s TMP + 15 m³/h oil-free scroll pump stations hold 10⁻⁷ mbar, orchestrated by NI CompactRIO crates on both sides of an optical-fiber Ethernet bridge (Fig. 2).',
    engineeringChoice: 'Two pneumatic gate valves partition the beamline into three vacuum zones (LEBT/column, MEBT, tritium target), while three separate < 1 Ω grounding networks (System, Signal, Redundant) prevent HV spark currents from entering signal electronics.',
    failureMode: 'Venting the column during a tritium target change ruins HV conditioning; tying signal ground to HV fault ground destroys CompactRIO modules during an arc.',
    equationLatex: 'P_{\\text{base}} = \\frac{Q_{\\text{outgas}}}{S_{\\text{eff}}} \\le 10^{-7}\\,\\mathrm{mbar} \\qquad (4 \\times 700\\,\\mathrm{L/s\\;TMP} + 15\\,\\mathrm{m}^3/\\mathrm{h\\;scroll})',
    equationCaption: 'Oil-free differential pumping removes ECRIS neutral deuterium before it can enter the 300 kV acceleration gap.',
    chartId: 'mw-power-sweep',
    defense: {
      prompt: 'Why are two separate gate valves placed in the MEBT (one after the acceleration column, one right before the tritium target)?',
      options: [
        'So the radioactive TiT target can be replaced without venting the MEBT or the HV-conditioned acceleration column, and the column stays isolated from MEBT work.',
        'To pulse the 300 keV deuterium beam at 2.45 GHz.',
        'To block 14.1 MeV neutrons from traveling backward into the HV deck.',
      ],
      correctIndex: 0,
      explanation: 'Swapping a depleted 270 Ci TiT target is routine maintenance—isolating it behind Gate Valve #2 preserves both the 10⁻⁷ mbar column vacuum and tritium containment.',
    },
  },
  {
    id: 'rotating-target',
    step: 9,
    title: 'Stationary vs. Rotating Tritium Target (TiT)',
    subtitle: 'Beating the ~200 °C thermal outgassing cliff to climb from 10¹¹ to 1.4 × 10¹² n/s',
    focusId: 'tritium-target',
    lens: 'beam',
    highlightIds: ['tritium-target'],
    summary: 'Deuterons lose > 99.99% of their energy to electronic stopping (heat!) inside the first ~2–3 µm of the TiT layer before ever fusing. IPR first commissioned a stationary 48.6 Ci / 40 mm target (1.56 × 10¹¹ n/s at 200 keV, 3 mA), then upgraded to a water-cooled rotating 270 Ci TiT target—reaching 1.4 × 10¹² n/s at 250 keV and 8 mA!',
    engineeringChoice: 'At 250 keV × 8 mA = 2.0 kW into an elliptical 10.8 × 7.4 mm spot (~0.63 cm²), stationary heat flux exceeds 31 MW/m²—instantly driving TiT past its ~200 °C tritium desorption threshold. Rotating the target sweeps the beam around an annulus (~14× larger cooling area), cutting effective heat flux to ~2.2 MW/m².',
    failureMode: 'Pushing beam energy arbitrarily high does not help indefinitely: stopping range grows while σ_DT(E) falls past its ~110 keV resonance, so non-fusion heating dominates above ~250–300 keV.',
    equationLatex: 'Y_n = \\frac{I_{\\mathrm{D}^+}}{e}\\int_{0}^{E_0} \\frac{n_{\\mathrm{T}}\\,\\sigma_{\\mathrm{DT}}(E_{\\mathrm{cm}})}{|dE/dx|_{\\mathrm{TiT}}(E)}\\,dE \\approx 1.4 \\times 10^{12}\\,\\mathrm{n/s}\\;\\text{at}\\;250\\,\\mathrm{keV},\\;8\\,\\mathrm{mA}',
    equationCaption: 'Thick-target fusion yield integral: linear in D⁺ current I and rising with E₀ until the D–T cross-section rolloff.',
    chartId: 'rotating-current',
    defense: {
      prompt: 'At 250 keV and 8 mA (2.0 kW), why is a rotating water-cooled TiT target mandatory instead of keeping the 40 mm stationary target?',
      options: [
        'Spreading 2.0 kW over a rotating ring cuts surface heat flux by ~14×, keeping TiT below its ~200 °C tritium thermal-outgassing cliff.',
        'Centrifugal force increases the D–T nuclear cross section by 10×.',
        'Rotation converts 14.1 MeV neutrons into thermal neutrons.',
      ],
      correctIndex: 0,
      explanation: 'Over 99.99% of beam energy becomes surface heat in the first few microns; without rotating the target, 31 MW/m² bakes tritium straight out of the titanium lattice.',
    },
  },
  {
    id: 'diagnostics',
    step: 10,
    title: 'Associated Alpha, Diamond & He-3 Neutron Diagnostics',
    subtitle: 'How to measure 10¹² n/s absolutely without room-scatter bias',
    focusId: 'neutron-diagnostics',
    lens: 'beam',
    highlightIds: ['neutron-diagnostics', 'tritium-target'],
    summary: 'Evaluating a neutron generator requires absolute, drift-free yield metrology. IPR combines three independent techniques: an Associated Alpha Diagnostic (AAD) 200 ± 1 cm from the TiT target at 150° backward, a close-in cross-calibrated diamond detector, and a ³He proportional counter plus foil activation.',
    engineeringChoice: 'Because every D–T fusion emits one 14.1 MeV neutron and one ~3.5 MeV ⁴He alpha particle back-to-back, counting charged alphas inside the evacuated AAD drift tube gives an absolute neutron rate immune to room-scattered neutrons bouncing off concrete walls!',
    failureMode: 'Uncalibrated thermal neutron detectors over-count room-return albedo neutrons; placing the AAD too close saturates the silicon detector with back-scattered deuterons.',
    equationLatex: 'Y_n = \\frac{4\\pi\\,R_{\\alpha}}{\\Delta\\Omega_{\\mathrm{AAD}}\\,A_{\\text{aniso}}(\\theta=150^\\circ)}, \\qquad \\Delta\\Omega_{\\mathrm{AAD}} = \\frac{A_{\\text{det}}}{(200\\,\\mathrm{cm})^2}',
    equationCaption: 'Associated Alpha calibration: absolute neutron yield directly from alpha count rate R_α and geometry alone.',
    chartId: 'rotating-energy',
    defense: {
      prompt: 'Why is the Associated Alpha Diagnostic (AAD) placed inside a 200 cm vacuum tube at 150° backward rather than measuring neutrons directly in air?',
      options: [
        'Every D–T fusion creates one alpha per neutron; counting alphas in a known vacuum solid angle gives an absolute yield immune to room-scattered neutrons.',
        'Alpha particles travel farther in air than 14.1 MeV neutrons.',
        'The 150° backward angle is the only angle where D–T neutrons are emitted.',
      ],
      correctIndex: 0,
      explanation: 'Charged 3.5 MeV alphas stop in a few cm of air—hence the 200 cm vacuum tube—and cannot scatter around the room, providing a rock-solid absolute anchor to cross-calibrate diamond and ³He neutron counters.',
    },
  },
];
