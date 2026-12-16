/**
 * Modern & State-of-the-Art Beam-Driven D-T Accelerator Alternatives,
 * 3D Sub-Assembly Metadata for Interactive CAD Inspection,
 * Complete 5-Stage Commissioning Protocol, and Global Frontier Comparison.
 */

export type SotaId =
  | 'gas-target'
  | 'liquid-lit'
  | 'rfq-linac'
  | 'sic-hvps'
  | 'halbach-pm'
  | 'spin-polarized';

export interface SotaCameraPose {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

export interface SotaComponentInfo {
  readonly id: string;
  readonly num: string;
  readonly name: string;
  readonly specBadge: string;
  readonly pinPos: readonly [number, number, number];
  readonly camera: SotaCameraPose;
  readonly summary: string;
  readonly engineeringRole: string;
}

export interface SotaAlternative {
  readonly id: SotaId;
  readonly shortName: string;
  readonly name: string;
  readonly archetype: string;
  readonly replacesSubsystem: string;
  readonly replacesId: string;
  readonly yieldRangeNS: string;
  readonly trl: string;
  readonly bottleneckSolved: string;
  readonly newTradeoff: string;
  readonly physicsSummary: string;
  readonly exampleFacilities: string;
  readonly modelUrl: string;
  readonly renderWebp: string;
  readonly renderPng: string;
  readonly overviewCamera: SotaCameraPose;
  readonly legendHtml: string;
  readonly components: readonly SotaComponentInfo[];
}

export interface FrontierFacility {
  readonly name: string;
  readonly architecture: string;
  readonly energyKeV: number;
  readonly currentMA: number;
  readonly yieldNS: number;
  readonly color: string;
  readonly highlight?: boolean;
}

export interface CommissioningStage {
  readonly stage: number;
  readonly title: string;
  readonly focusId: string;
  readonly protocol: string;
  readonly measuredResult: string;
  readonly keyCriterion: string;
}

export const SOTA_ALTERNATIVES: readonly SotaAlternative[] = [
  {
    id: 'gas-target',
    shortName: 'Supersonic T₂ Gas Target',
    name: 'Differential-Pumped Supersonic T₂ Gas Target',
    archetype: 'Target Architecture (SHINE / Phoenix)',
    replacesSubsystem: '#14 Rotating Solid TiT Target',
    replacesId: 'tritium-target',
    yieldRangeNS: '10¹³ – 5 × 10¹³ n/s',
    trl: 'Commercial / Pilot (TRL 8–9)',
    bottleneckSolved: 'Completely eliminates the ~200 °C solid titanium-tritide thermal outgassing cliff and target lifetime burnout (~tens of hours in solid TiT). A flowing tritium gas target cannot melt or permanently deplete.',
    newTradeoff: 'Requires multi-stage high-throughput differential turbomolecular/Roots pumping with closed-loop tritium gas recirculation, huge tritium inventory management, and an extended (~10–30 cm) axial neutron emission zone rather than a point source.',
    physicsSummary: 'Beam power (10–30+ kW) is carried away convectively by supersonic T₂ gas flowing through a heat exchanger rather than conducted through a 2 µm Ti film on Cu.',
    exampleFacilities: 'SHINE Chrysalis (99Mo production), Phoenix Nuclear Labs, ETH/PSI gas targets',
    modelUrl: '/models/sota-gas-target.glb',
    renderWebp: '/renders/sota-gas-target.webp',
    renderPng: '/renders/sota-gas-target.webp',
    overviewCamera: {position: [-4.4, 3.95, -6.2], target: [0.15, 1.38, 0.05]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#38bdf8"></i>D⁺ beam (30–50 mA)</span>
      <span><i class="bf-swatch" style="background:#818cf8"></i>Mach-3 T₂ Laval jet</span>
      <span><i class="bf-swatch" style="background:#bae6fd"></i>25 cm axial 14.1 MeV zone</span>
    `,
    components: [
      {
        id: 'beam-inlet', num: '1', name: 'Fast Gate Valve & Beam Inlet', specBadge: '10⁻⁷ mbar UHV',
        pinPos: [-1.52, 2.35, 0.0], camera: {position: [-2.8, 2.5, -2.8], target: [-1.5, 1.85, 0.0]},
        summary: 'Pneumatic fast-closing UHV isolation valve and corrugated bellows protecting the upstream accelerator if the gas-target pressure spikes.',
        engineeringRole: 'Closes in milliseconds on pressure excursion while preserving laser-aligned beam entrance into Stage 1.',
      },
      {
        id: 'diff-pumping', num: '2', name: '3-Stage Differential Pumping & Roots', specBadge: '10⁻⁷ → 10 mbar',
        pinPos: [-0.45, 2.28, 0.0], camera: {position: [-1.4, 2.6, -4.4], target: [-0.35, 1.45, 0.2]},
        summary: 'Three conical copper skimmer apertures backed by 3× 700 L/s turbomolecular pumps and twin Roots booster blowers bridge a 10⁸× pressure drop with zero solid foil window.',
        engineeringRole: 'Skims escaping T₂ gas back into the closed recirculation loop before it can reach the high-voltage accelerator.',
      },
      {
        id: 'laval-chamber', num: '3', name: 'Supersonic Laval Nozzle & T₂ Cell', specBadge: 'Mach-3 · 10–30 kW',
        pinPos: [0.70, 2.48, 0.0], camera: {position: [0.65, 2.3, -2.5], target: [0.70, 1.85, 0.0]},
        summary: 'Windowless target plenum with copper converging-diverging Laval throat, sapphire viewport, and supersonic catch diffuser.',
        engineeringRole: 'Convects 10–30+ kW of deuteron beam heat away in flowing T₂ gas—immune to solid TiT thermal outgassing or burnout.',
      },
      {
        id: 't2-recirc', num: '4', name: 'Closed-Loop T₂ Gas Heat Exchanger', specBadge: '30 kW Finned HX',
        pinPos: [0.76, 1.38, 0.92], camera: {position: [2.6, 2.4, 3.6], target: [0.76, 0.95, 0.92]},
        summary: 'Horizontal shell-and-tube finned stainless gas cooler with overhead dry fan cooling hot T₂ from the diffuser before re-injection into the Laval plenum.',
        engineeringRole: 'Closes the tritium mass loop so multi-gram tritium inventory circulates continuously with zero exhaust loss.',
      },
      {
        id: 'getter-trap', num: '5', name: 'U-Bed Getter & LN₂ Cold Trap', specBadge: 'Safe T₂ Storage',
        pinPos: [0.48, 2.28, -1.06], camera: {position: [-1.4, 2.5, -3.5], target: [0.45, 1.5, -1.06]},
        summary: 'Secondary-contained uranium getter beds and cryogenic LN₂ trap purify T₂ and safely lock tritium as solid metal hydride during shutdown.',
        engineeringRole: 'Strips outgassed impurities and provides passive sub-atmospheric tritium storage.',
      },
      {
        id: 'shield-diag', num: '6', name: 'Axial Borated-PE Shield & 150° AAD', specBadge: 'Extended Source',
        pinPos: [1.68, 2.52, 0.0], camera: {position: [3.2, 2.7, -3.8], target: [1.2, 1.75, 0.0]},
        summary: 'Interlocking borated-PE neutron backstop wall paired with 150° Associated Alpha and ³He monitors calibrated for the ~25 cm axial emission zone.',
        engineeringRole: 'Attenuates > 10¹³ n/s fast neutron flux while monitoring absolute yield.',
      },
    ],
  },
  {
    id: 'liquid-lit',
    shortName: 'Liquid-Lithium Jet Target',
    name: 'Regenerating LiT / Flowing Liquid-Lithium Target',
    archetype: 'High-Power Target (Marathon / IFMIF)',
    replacesSubsystem: '#14 Rotating Solid TiT Target',
    replacesId: 'tritium-target',
    yieldRangeNS: '10¹⁴ – 10¹⁷ n/s',
    trl: 'R&D / Prototype (TRL 5–7)',
    bottleneckSolved: 'Replaces high-Z titanium (Z=22, high electronic stopping loss per T atom) with low-Z lithium (Z=3) and flowing/regenerated surface renewal—boosting neutron yield per incident deuteron by ~2× while removing > 50 MW/m².',
    newTradeoff: 'Liquid lithium has high chemical reactivity, vapor pressure limits in UHV (~250–300 °C), MHD pumping complexity, and requires online tritium extraction/refueling loops.',
    physicsSummary: 'Lower stopping cross section S_Li(E) < S_Ti(E) lets each deuteron traverse ~2× more tritium nuclei before slowing below the 110 keV D–T resonance peak.',
    exampleFacilities: 'IFMIF/DONES liquid-Li jet (40 MeV, 125 mA D⁺), Marathon Fusion beam-target concepts',
    modelUrl: '/models/sota-liquid-lit.glb',
    renderWebp: '/renders/sota-liquid-lit.webp',
    renderPng: '/renders/sota-liquid-lit.webp',
    overviewCamera: {position: [-4.6, 3.85, -6.0], target: [0.0, 1.38, 0.05]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#38bdf8"></i>D⁺ beam (high power)</span>
      <span><i class="bf-swatch" style="background:#2dd4bf"></i>15–20 m/s curved Li jet</span>
      <span><i class="bf-swatch" style="background:#f97316"></i>EM Lorentz pump coils</span>
    `,
    components: [
      {
        id: 'beam-inlet', num: '1', name: 'Final Quadrupole & Fast Shutter', specBadge: 'UHV Li Barrier',
        pinPos: [-1.52, 2.30, 0.0], camera: {position: [-2.8, 2.4, -3.0], target: [-1.4, 1.85, 0.0]},
        summary: 'Final focusing quadrupole magnet, expansion bellows, and fast-acting shutter valve protecting the upstream beamline from lithium vapor.',
        engineeringRole: 'Spreads the high-power deuteron footprint uniformly onto the curved liquid-lithium curtain.',
      },
      {
        id: 'li-jet-chamber', num: '2', name: 'Curved Backplate & Li Jet Chamber', specBadge: '15–20 m/s · >50 MW/m²',
        pinPos: [-0.12, 2.38, 0.0], camera: {position: [-0.6, 2.25, -2.4], target: [-0.12, 1.85, 0.0]},
        summary: 'Vacuum target chamber with sight-glass port, tungsten jet nozzle, concave stainless backplate, and lower quench sump.',
        engineeringRole: 'Centrifugal pressure along the concave backplate suppresses boiling in vacuum even above 50 MW/m².',
      },
      {
        id: 'em-pump', num: '3', name: 'Electromagnetic Lorentz Pump', specBadge: 'Zero Moving Seals',
        pinPos: [-0.28, 1.15, 0.78], camera: {position: [1.4, 1.9, 3.3], target: [-0.28, 0.78, 0.78]},
        summary: 'Flat stainless liquid-metal duct wrapped in heavy copper induction saddle coils and laminated yokes driving liquid Li purely via J × B Lorentz forces.',
        engineeringRole: 'Eliminates mechanical shaft seals that would catastrophically corrode or leak hot alkali metal.',
      },
      {
        id: 'li-hx-loop', num: '4', name: 'Liquid-Li Plate HX & Surge Tank', specBadge: 'Primary Heat Loop',
        pinPos: [0.82, 1.55, 0.80], camera: {position: [2.6, 2.5, 3.6], target: [0.82, 1.10, 0.80]},
        summary: 'Finned liquid-metal-to-oil heat exchanger with overhead cooler fan and vertical expansion surge tank.',
        engineeringRole: 'Rejects megawatt-scale beam deposition while holding Li bulk temperature near 250 °C (low vapor pressure).',
      },
      {
        id: 'tritium-regen', num: '5', name: 'Cold Trap & Online LiT Extraction', specBadge: 'Continuous Renewal',
        pinPos: [0.32, 2.25, -0.98], camera: {position: [-1.4, 2.4, -3.5], target: [0.32, 1.55, -0.98]},
        summary: 'Cooled impurity cold trap and multi-stage tritium/LiT regeneration column tapping a bypass stream off the quench sump.',
        engineeringRole: 'Removes nitrogen/oxygen corrosion products and maintains steady tritium loading inside low-Z lithium.',
      },
      {
        id: 'shield-diag', num: '6', name: 'Tungsten + Borated-PE Backstop', specBadge: '2× Yield per D⁺',
        pinPos: [0.84, 2.55, 0.0], camera: {position: [2.6, 2.7, -3.8], target: [0.65, 1.75, 0.0]},
        summary: 'Layered inner tungsten gamma/fast-neutron attenuator backed by interlocking borated-PE blocks and radiation-hard diamond detector.',
        engineeringRole: 'Handles 10¹⁴–10¹⁷ n/s forward-peaked neutron flux.',
      },
    ],
  },
  {
    id: 'rfq-linac',
    shortName: 'CW RFQ Linac',
    name: 'CW Radio-Frequency Quadrupole (RFQ) Accelerator',
    archetype: 'RF Acceleration (IFMIF / LIPAc / SARAF)',
    replacesSubsystem: '#2 HVPS + #7 HV Deck + #10 NEC Column',
    replacesId: 'accel-column',
    yieldRangeNS: '10¹⁵ – 10¹⁸ n/s',
    trl: 'Commissioned Prototype (TRL 7–8)',
    bottleneckSolved: 'Breaks free of the ~300–500 kV air-insulated electrostatic breakdown ceiling and eliminates the 3.8 m floating HV deck, 7 porcelain columns, and 350 kV isolation transformers—scaling D⁺ current from 10 mA to > 100 mA CW.',
    newTradeoff: 'Massive RF power amplifiers (MW-class solid-state/tetrode), tight vane machining tolerances (~20 µm), water-cooled copper RF cavity thermal tuning, and much higher capital cost ($10M–$100M+ vs. ~$1–2M electrostatic).',
    physicsSummary: 'Simultaneously bunches, focuses (strong alternating-gradient RF electric quadrupole), and accelerates high space-charge beams using oscillating RF fields rather than static DC hold-off.',
    exampleFacilities: 'IFMIF/EVEDA LIPAc (9 MeV, 125 mA D⁺), SARAF Phase II, FRANZ',
    modelUrl: '/models/sota-rfq-linac.glb',
    renderWebp: '/renders/sota-rfq-linac.webp',
    renderPng: '/renders/sota-rfq-linac.webp',
    overviewCamera: {position: [0.45, 4.10, -9.2], target: [0.15, 1.48, 0.15]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#f43f8e"></i>Grounded 100 kV ECRIS</span>
      <span><i class="bf-swatch" style="background:#f97316"></i>4-Vane RF standing wave</span>
      <span><i class="bf-swatch" style="background:#38bdf8"></i>100+ mA CW D⁺ micro-bunches</span>
    `,
    components: [
      {
        id: 'compact-lebt', num: '1', name: 'Grounded 100 kV ECRIS & Solenoid LEBT', specBadge: 'No 300 kV HV Deck',
        pinPos: [-2.15, 2.35, 0.0], camera: {position: [-3.4, 2.5, -3.5], target: [-2.15, 1.85, 0.0]},
        summary: 'Compact ECR ion source on a small 100 kV ceramic break followed by twin focusing solenoids matching a high-current space-charge-compensated beam into the RFQ.',
        engineeringRole: 'Replaces the entire 3.8 m floating 300 kV HV deck and 7 porcelain insulator columns.',
      },
      {
        id: 'rfq-cavity', num: '2', name: '4-Vane Copper RFQ Resonator Tank', specBadge: '±20 µm Vane Mod.',
        pinPos: [-0.25, 2.32, 0.0], camera: {position: [-0.25, 2.15, -2.8], target: [-0.25, 1.85, 0.0]},
        summary: '4-segment bolted stainless-clad copper resonator shown with cutaway window exposing the 4 modulated quadrupole copper vanes inside.',
        engineeringRole: 'Simultaneously bunches DC beam, focuses space charge via strong RF electric quadrupole, and accelerates to MeV energies without static DC hold-off.',
      },
      {
        id: 'rf-couplers', num: '3', name: 'MW RF Couplers & 8× Slug Tuners', specBadge: '175 MHz CW RF',
        pinPos: [0.35, 2.58, 0.0], camera: {position: [0.5, 3.2, -3.6], target: [0.35, 2.15, 0.35]},
        summary: 'Twin high-power rectangular waveguide couplers with alumina RF windows plus 8 motorized top slug tuners locking cavity resonant frequency.',
        engineeringRole: 'Maintains field flatness and resonant phase under heavy CW beam loading.',
      },
      {
        id: 'rf-amplifiers', num: '4', name: 'Twin MW Solid-State RF Amplifiers', specBadge: 'MW-Class CW',
        pinPos: [0.28, 2.25, 1.58], camera: {position: [2.2, 2.8, 4.6], target: [0.28, 1.35, 1.58]},
        summary: 'Dual louvered RF amplifier cabinets with magnetic circulators and directional couplers feeding the RFQ cavity.',
        engineeringRole: 'Primary capital & wall-plug driver of RF linac architectures vs. simple DC HVPS.',
      },
      {
        id: 'cooling-vac', num: '5', name: 'Thermal-Tuning Water & 4× TMP Ports', specBadge: 'CW Heat Removal',
        pinPos: [0.58, 1.25, 0.0], camera: {position: [1.8, 1.7, -3.6], target: [0.3, 1.35, 0.0]},
        summary: 'Dual copper water-cooling headers holding cavity temperature to ±0.1 °C (thermal frequency tuning) plus 4 underside high-conductance TMPs.',
        engineeringRole: 'Removes hundreds of kW of RF wall dissipation while maintaining UHV inside the vane gap.',
      },
      {
        id: 'mebt-girder', num: '6', name: 'Laser-Aligned Girder & MEBT Exit', specBadge: '100+ mA Output',
        pinPos: [2.32, 2.28, 0.0], camera: {position: [3.6, 2.4, -3.4], target: [2.32, 1.85, 0.0]},
        summary: 'Rigid twin-beam steel girder truss stand supporting the multi-ton RFQ cavity and exit MEBT quadrupole matching doublet.',
        engineeringRole: 'Prevents sag or thermal misalignment across the 4-meter accelerator body.',
      },
    ],
  },
  {
    id: 'sic-hvps',
    shortName: 'SiC HVPS + SF₆ Tank',
    name: 'Solid-State SiC/GaN High-Frequency Resonant HVPS + SF₆ Tank',
    archetype: 'Modern Compact Power Electronics',
    replacesSubsystem: '#1 Oil Transformers + #2 Cockcroft–Walton + #7 Open-Air Deck',
    replacesId: 'hvps',
    yieldRangeNS: '10¹² – 10¹³ n/s (5× smaller footprint)',
    trl: 'Commercial (TRL 8–9)',
    bottleneckSolved: 'Shrinks the 15 × 15 m open-air HV hall clearance (required by air breakdown ~30 kV/cm) by 4–5× using pressurized SF₆/N₂ (or C4F7N eco-gas) insulation and 50–100 kHz SiC MOSFET resonant inverters with < 0.01% ripple and sub-microsecond arc crowbar.',
    newTradeoff: 'Pressurized vessel access slows hands-on ECRIS/LEBT maintenance compared to IPR’s walk-up open-air deck; SF₆ carries strict greenhouse-gas handling regulations (pushing modern designs toward C4F7N/CO₂ mixtures).',
    physicsSummary: 'Stored electrostatic energy scales as ½ C V²; higher switching frequency shrinks multiplier capacitance C by ~50×, drastically reducing arc damage energy during vacuum sparks.',
    exampleFacilities: 'Modern Pelletron/Dynamitron upgrades, compact medical-isotope D–T accelerators',
    modelUrl: '/models/sota-sic-hvps.glb',
    renderWebp: '/renders/sota-sic-hvps.webp',
    renderPng: '/renders/sota-sic-hvps.webp',
    overviewCamera: {position: [0.35, 3.85, -8.6], target: [0.20, 1.55, 0.20]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#34d399"></i>100 kHz SiC inverter feed</span>
      <span><i class="bf-swatch" style="background:#fb923c"></i>Pressurized 300 kV grading hoops</span>
      <span><i class="bf-swatch" style="background:#38bdf8"></i>Compact grounded D⁺ exit</span>
    `,
    components: [
      {
        id: 'pressure-vessel', num: '1', name: 'Pressurized SF₆ / C₄F₇N ASME Vessel', specBadge: '5× Hall Shrink',
        pinPos: [-0.30, 2.88, 0.0], camera: {position: [-0.5, 2.7, -4.4], target: [-0.30, 1.85, 0.0]},
        summary: 'Horizontal ASME steel pressure tank (4–6 bar eco-gas) with 24-bolt end dome, safety relief stack, Bourdon gauge, and wide cutaway acrylic inspection window.',
        engineeringRole: 'Raises dielectric breakdown strength > 3× over air, replacing the entire 15 × 15 m open-air exclusion hall.',
      },
      {
        id: 'internal-hv', num: '2', name: 'Internal +300 kV Dome & Grading Hoops', specBadge: '50× Lower ½CV²',
        pinPos: [0.15, 2.15, 0.0], camera: {position: [0.15, 2.15, -2.7], target: [-0.05, 1.85, 0.0]},
        summary: 'Polished stainless HV dome housing a compact ECRIS, 12 concentric equipotential grading hoops, planar-ferrite HF multiplier, and coaxial ceramic accelerator tube.',
        engineeringRole: 'High-frequency drive shrinks multiplier capacitance by ~50× so vacuum sparks release negligible arc energy.',
      },
      {
        id: 'sic-inverter', num: '3', name: '100 kHz SiC Resonant Inverter Rack', specBadge: '<0.01% Ripple',
        pinPos: [-0.72, 2.45, 1.48], camera: {position: [-1.4, 2.7, 4.4], target: [-0.72, 1.45, 1.48]},
        summary: 'Water-cooled SiC MOSFET resonant power rack feeding high-frequency AC through a ribbed ceramic feedthrough into the internal multiplier.',
        engineeringRole: 'Enables sub-microsecond electronic arc crowbar—eliminating bulky 50 Hz oil transformers and open Cockcroft–Walton stacks.',
      },
      {
        id: 'gas-cart', num: '4', name: 'SF₆ / C₄F₇N Eco-Gas Recovery Cart', specBadge: 'Closed Gas Loop',
        pinPos: [0.48, 2.02, 1.48], camera: {position: [1.8, 2.3, 4.2], target: [0.48, 1.15, 1.48]},
        summary: 'Mobile gas-handling skid with high-pressure storage bottles, recovery compressor, and manifold valves for evacuating the tank before maintenance.',
        engineeringRole: 'Mitigates greenhouse-gas emissions and handles modern C₄F₇N/CO₂ zero-SF₆ eco-gas blends.',
      },
      {
        id: 'compact-beamline', num: '5', name: 'Grounded Exit Beamline & Quads', specBadge: 'Direct Target Mount',
        pinPos: [1.55, 2.25, 0.0], camera: {position: [2.8, 2.3, -3.2], target: [1.55, 1.85, 0.0]},
        summary: 'Short grounded exit duct with compact quadrupole doublet and dedicated TMP ready to couple straight into a shielded target vault.',
        engineeringRole: 'Delivers the same 300 keV D⁺ beam inside a fraction of a standard lab bay.',
      },
      {
        id: 'support-skid', num: '6', name: 'Unified Seismic Steel Baseframe', specBadge: 'Turnkey Skid',
        pinPos: [0.0, 0.42, -1.0], camera: {position: [2.4, 2.5, -5.8], target: [0.2, 1.1, 0.2]},
        summary: 'Single factory-aligned structural steel skid integrating vessel saddles, inverter cabinet, and exit optics.',
        engineeringRole: 'Cuts hall civil engineering and floor-anchor alignment from months to days.',
      },
    ],
  },
  {
    id: 'halbach-pm',
    shortName: 'Halbach PM Magnetics',
    name: 'All-Permanent-Magnet Halbach ECRIS & Quadrupoles',
    archetype: 'Zero-Power Floating Magnetics',
    replacesSubsystem: '#3 Solenoid + #9 LEBT Quads + Floating Magnet PS',
    replacesId: 'ecris',
    yieldRangeNS: '10¹² – 10¹³ n/s (lower deck kVA)',
    trl: 'Demonstrated (TRL 7–8)',
    bottleneckSolved: 'Eliminates multi-kW floating Sigmaphi DC magnet power supplies and heavy water-chiller heat loads on the 300 kV HV deck—slashing isolation transformer rating from 30 kVA down to < 8 kVA.',
    newTradeoff: 'Fixed magnetic field removes live knob tuning of solenoid current (Fig. 5) unless paired with mechanical rotating-ring Halbach trimmers; rare-earth NdFeB/SmCo magnets suffer radiation demagnetization if placed near the 14-MeV target.',
    physicsSummary: 'SmCo₅ / Nd₂Fe₁₄B Halbach rings effortlessly produce the 87.5 mT (2.45 GHz) ECR resonance zone and 10–30 T/m LEBT quadrupole gradients with zero ohmic copper dissipation.',
    exampleFacilities: 'CEA Saclay permanent-magnet SILHI (Ref. [33] in Vala et al.), PKU PMECR',
    modelUrl: '/models/sota-halbach-pm.glb',
    renderWebp: '/renders/sota-halbach-pm.webp',
    renderPng: '/renders/sota-halbach-pm.webp',
    overviewCamera: {position: [0.15, 3.85, -8.6], target: [-0.15, 1.42, -0.10]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#f43f8e"></i>87.5 mT PM ECR plasma</span>
      <span><i class="bf-swatch" style="background:#38bdf8"></i>Halbach B-flux + D⁺ beam</span>
      <span><i class="bf-swatch" style="background:#fbbf24"></i>Rotating mechanical trim rings</span>
    `,
    components: [
      {
        id: 'mini-hv-feed', num: '1', name: 'Downsized 8 kVA Isolation & Mini-Deck', specBadge: '−75% Deck Power',
        pinPos: [-1.82, 1.65, -1.15], camera: {position: [-3.4, 2.4, -4.0], target: [-1.65, 1.15, -0.75]},
        summary: 'Single compact 8 kVA isolation transformer and miniature 4-insulator floating platform replacing IPR’s triple 30 kVA transformers and 3.8 m deck.',
        engineeringRole: 'Zero copper magnet losses on the HV deck slash isolation power and chiller load by > 70%.',
      },
      {
        id: 'halbach-ecris', num: '2', name: '12-Wedge SmCo₅ Halbach ECRIS', specBadge: '87.5 mT · 0 Watts',
        pinPos: [-1.48, 2.28, 0.0], camera: {position: [-1.8, 2.35, -2.5], target: [-1.48, 1.85, 0.0]},
        summary: 'Three axial rings of 12 alternating-polarity SmCo₅/NdFeB Halbach wedges generating the 2.45 GHz electron cyclotron resonance profile with zero electrical current.',
        engineeringRole: 'Eliminates twin water-cooled copper solenoids and their floating DC power supplies.',
      },
      {
        id: 'trim-rings', num: '3', name: 'Rotatable Halbach Trim Rings', specBadge: 'Mechanical B-Tune',
        pinPos: [-1.37, 2.38, 0.30], camera: {position: [-0.9, 2.45, -2.3], target: [-1.45, 1.85, 0.0]},
        summary: 'Twin concentric outer magnet rings rotated by a low-power worm-gear servo to fine-tune axial mirror field without copper coils.',
        engineeringRole: 'Restores the solenoid-tuning knob (Vala et al. Fig. 5) mechanically with milliwatt stepper power.',
      },
      {
        id: 'mw-launcher', num: '4', name: 'Solid-State 2.45 GHz WR340 Launcher', specBadge: 'Compact RF Feed',
        pinPos: [-2.12, 2.22, 0.0], camera: {position: [-3.2, 2.3, -2.3], target: [-2.05, 1.85, 0.0]},
        summary: 'Miniature solid-state 2.45 GHz microwave source with 3-stub tuner and quartz vacuum window.',
        engineeringRole: 'Replaces bulky magnetron + HV anode supply on the floating platform.',
      },
      {
        id: 'pm-analyzer', num: '5', name: 'Permanent-Magnet 90° Mass Analyzer', specBadge: 'Zero-Power Dipole',
        pinPos: [-0.48, 2.32, 0.0], camera: {position: [-0.6, 2.5, -2.8], target: [-0.48, 1.85, 0.0]},
        summary: 'C-yoke dipole energized by gold-anodized NdFeB pole blocks with an angled copper D₂⁺/D₃⁺ Faraday dump.',
        engineeringRole: 'Separates pure D⁺ from molecular ions passively with zero ohmic drift.',
      },
      {
        id: 'halbach-quads', num: '6', name: '16-Wedge Halbach Quadrupole Triplet', specBadge: '10–30 T/m · 0 W',
        pinPos: [1.02, 2.24, 0.0], camera: {position: [1.2, 2.4, -3.3], target: [1.02, 1.85, 0.0]},
        summary: 'Three 16-segment all-permanent-magnet quadrupole rings on precision kinematic flexure stands—zero copper coils, zero cooling hoses.',
        engineeringRole: 'Delivers strong LEBT focusing upstream of the radiation zone (safe from 14-MeV demagnetization).',
      },
    ],
  },
  {
    id: 'spin-polarized',
    shortName: 'Spin-Polarized D–T',
    name: 'Spin-Polarized Deuteron Beam + Polarized Tritium Target',
    archetype: 'Frontier Nuclear Physics (2026 SOTA)',
    replacesSubsystem: 'Cross-Section Enhancement (ECRIS + Target)',
    replacesId: 'bending-magnet',
    yieldRangeNS: '+50% Yield at Identical Beam Power',
    trl: 'Frontier R&D (TRL 3–4)',
    bottleneckSolved: 'Breaks the classical thick-target heat-flux ceiling: aligning D⁺ (spin 1) and T (spin ½) into the J = 3/2⁺ resonant state boosts σ_DT(E) by 1.5×—delivering 50% more 14.1 MeV neutrons per watt of target heating AND steering neutron angular distribution via sin²θ / cos²θ!',
    newTradeoff: 'Requires an atomic-beam polarized ion source (much lower current today than a 20 mA SILHI ECRIS) and cryogenic hyperpolarized solid/gas tritium targets that resist beam-induced depolarization.',
    physicsSummary: 'Because the 107 keV D–T resonance proceeds through a ⁵He (Jπ = 3/2⁺) state, parallel nuclear spins suppress the non-resonant J = 1/2⁺ channel, raising σ_DT by 50% and making emission anisotropic.',
    exampleFacilities: 'DIII-D / Marathon Fusion SPF theory (arXiv:2610.11080), JLab/FZJ polarized fuel R&D',
    modelUrl: '/models/sota-spin-polarized.glb',
    renderWebp: '/renders/sota-spin-polarized.webp',
    renderPng: '/renders/sota-spin-polarized.webp',
    overviewCamera: {position: [0.10, 4.15, -9.6], target: [-0.15, 1.55, 0.0]},
    legendHtml: `
      <span><i class="bf-swatch" style="background:#fbbf24"></i>Parallel D⁺ / T nuclear spins</span>
      <span><i class="bf-swatch" style="background:#38bdf8"></i>+50% J = 3/2⁺ resonance</span>
      <span><i class="bf-swatch" style="background:#4ade80"></i>Anisotropic sin²θ neutron donut</span>
    `,
    components: [
      {
        id: 'abs-dissociator', num: '1', name: 'ABS RF Dissociator & 80 K Nozzle', specBadge: 'Cold Atomic D⁰',
        pinPos: [-2.32, 2.38, 0.0], camera: {position: [-3.5, 2.4, -3.2], target: [-2.32, 1.85, 0.0]},
        summary: 'Glass RF discharge tube dissociates D₂ molecules into neutral D⁰ atoms cooled to ~80 K through a cryogenic skimmer nozzle.',
        engineeringRole: 'Slow, cold neutral atoms maximize Stern–Gerlach magnetic separation acceptance.',
      },
      {
        id: 'sextupoles', num: '2', name: 'Twin Stern–Gerlach Sextupoles', specBadge: 'Electron-Spin Filter',
        pinPos: [-1.39, 2.28, 0.0], camera: {position: [-1.7, 2.35, -3.1], target: [-1.39, 1.85, 0.0]},
        summary: 'Two 6-pole permanent-magnet sextupole arrays focus mⱼ = +½ electron-spin atoms onto the axis while defocusing mⱼ = −½ states into the TMP pumps.',
        engineeringRole: 'Prepares a pure electron-spin-selected atomic beam prior to nuclear hyperfine transfer.',
      },
      {
        id: 'rf-transitions', num: '3', name: 'WFT / MFT / SFT RF Cavities', specBadge: 'Nuclear Spin Flip',
        pinPos: [-0.43, 2.25, 0.0], camera: {position: [-0.43, 2.25, -2.5], target: [-0.43, 1.85, 0.0]},
        summary: 'Three resonant copper RF cavities (Weak-, Medium-, and Strong-Field Transitions) swap electron polarization cleanly into nuclear vector/tensor spin states.',
        engineeringRole: 'Selects pure m_I = +1 deuteron nuclear spin with > 85% polarization.',
      },
      {
        id: 'ionizer-wien', num: '4', name: 'Ionizer Solenoid & Wien Spin-Rotator', specBadge: 'E × B Spin Precess',
        pinPos: [0.55, 2.28, 0.0], camera: {position: [0.6, 2.35, -2.8], target: [0.55, 1.85, 0.0]},
        summary: 'Electron-impact ionizer converts polarized D⁰ → D⁺ inside a strong holding solenoid, followed by a crossed E × B Wien filter and guide coils.',
        engineeringRole: 'Rotates the deuteron spin quantization axis cleanly to match the target holding field without depolarizing the beam.',
      },
      {
        id: 'cryo-target', num: '5', name: '4 K Hyperpolarized Tritium Cryostat', specBadge: '4 K Pulse-Tube + NMR',
        pinPos: [1.82, 2.95, 0.0], camera: {position: [1.5, 2.7, -3.2], target: [1.82, 2.05, 0.0]},
        summary: 'Multi-layer stainless liquid-He cryostat with finned top pulse-tube cold head, cutaway optical port, NMR polarization monitor, and 4 K polarized T cell.',
        engineeringRole: 'Maintains high nuclear tritium polarization against beam-induced relaxation.',
      },
      {
        id: 'helmholtz-diag', num: '6', name: 'SC Helmholtz Coils & sin²θ Detectors', specBadge: 'Steered Neutrons',
        pinPos: [1.82, 2.15, -0.72], camera: {position: [2.8, 2.7, -3.8], target: [1.82, 1.85, 0.0]},
        summary: 'Twin superconducting Helmholtz holding-field coils plus an azimuthal detector ring comparing 90° equatorial (green) vs. 0° polar (amber) neutron flux.',
        engineeringRole: 'Proves the +50% J = 3/2⁺ cross-section boost and anisotropic sin²θ steering of 14.1 MeV neutrons.',
      },
    ],
  },
];

export const SOTA_BY_ID = new Map<SotaId, SotaAlternative>(SOTA_ALTERNATIVES.map(s => [s.id, s]));

/** Global accelerator neutron-source frontier from sealed tubes (10^10) to IFMIF (10^18 n/s), grounded in Vala et al. Sec. 1. */
export const FRONTIER_FACILITIES: readonly FrontierFacility[] = [
  {name: 'Sodern / Adelphi / VNIIA', architecture: 'Compact sealed D–T tube', energyKeV: 120, currentMA: 0.5, yieldNS: 5e10, color: '#64748b'},
  {name: 'FNG (Frascati)', architecture: '300 kV electrostatic + solid TiT', energyKeV: 300, currentMA: 1.0, yieldNS: 1.1e11, color: '#94a3b8'},
  {name: 'IPR Stationary (Fig. 16)', architecture: '200 kV + 48.6 Ci TiT', energyKeV: 200, currentMA: 3.0, yieldNS: 1.56e11, color: '#fb923c'},
  {name: 'IPR Rotating (Fig. 20)', architecture: '250 kV + 270 Ci rotating TiT', energyKeV: 250, currentMA: 8.0, yieldNS: 1.44e12, color: '#38bdf8', highlight: true},
  {name: 'IPR Design Target', architecture: '300 kV + 20 mA + rotating TiT', energyKeV: 300, currentMA: 20.0, yieldNS: 5.0e12, color: '#22d3ee', highlight: true},
  {name: 'Phoenix / SHINE', architecture: '300 kV + supersonic T₂ gas target', energyKeV: 300, currentMA: 50.0, yieldNS: 4.0e13, color: '#a78bfa'},
  {name: 'IFMIF / DONES', architecture: '40 MeV CW RFQ+DTL + liquid Li jet', energyKeV: 40000, currentMA: 125.0, yieldNS: 1.0e17, color: '#f472b6'},
];

/** Complete 5-stage commissioning & installation sequence from Vala et al. Sections 3–4. */
export const COMMISSIONING_STAGES: readonly CommissioningStage[] = [
  {
    stage: 1,
    title: 'Hall Survey, 29 Floor Anchors & 0.1 mm Laser Alignment',
    focusId: 'beamline-hardware',
    protocol: 'Mark corner reference cross in 15 × 15 × 9 m hall (Fig. 3), level-check floor, drill 29 anchor coordinates, shim 7 porcelain insulator flanges, set 2818 mm plane from 90° magnet’s 4 fiducials, laser-track every magnet to 0.1 mm and align chambers via center-line cross wires.',
    measuredResult: '0.1 mm magnet alignment; System, Signal & Redundant grounds each < 1 Ω.',
    keyCriterion: 'All 4 fiducials per magnet coplanar within 0.1 mm before vacuum pump-down.',
  },
  {
    stage: 2,
    title: 'UHV Pump-Down & ECRIS / LEBT Commissioning (Figs. 5–13)',
    focusId: 'ecris',
    protocol: 'Evacuate beamline to 10⁻⁷ mbar with 4 × 700 L/s TMP + oil-free scroll pumps. Place temporary Faraday cup after 90° bending magnet, map pole gap with Tesla meter, sweep solenoid (180–240 A), extraction (15–38 kV), MW power (100–400 W), and D₂ flow (9–15 sccm).',
    measuredResult: '14 mA mixed → 11 mA pure D⁺; elliptical 10.8 × 7.4 mm spot; εₙ = 0.27 / 0.32 π mm·mrad.',
    keyCriterion: 'Clean D⁺ species purity & matched diverging Twiss parameters (α = −1.63 / −2.12).',
  },
  {
    stage: 3,
    title: '300 kV HVPS & Full-Deck High-Voltage Conditioning',
    focusId: 'hvps',
    protocol: 'Ramp FUG 300 kV / 50 mA Cockcroft–Walton HVPS independently in 10 kV steps under no-load to 300 kV. Then bond to isolation transformers, HV deck, and 4 × 75 kV NEC column and repeat 10 kV steps up to 300 kV listening for corona hiss or micro-arcs; verify interlocks & RS-232 remote control.',
    measuredResult: 'Arc-free, corona-free 300 kV standoff across deck, 150 kV mid-flanges & NEC column.',
    keyCriterion: 'Zero audible corona or HVPS trip across full 300 kV rating.',
  },
  {
    stage: 4,
    title: '3-Phase Acceleration & 8-Hour Integrated Stability Test',
    focusId: 'accel-column',
    protocol: 'Accelerate pure D⁺ through the NEC column and tune MEBT quadrupole triplet sequentially at 100 keV, 200 keV, and 300 keV. Run continuous integrated beam stability test across LEBT and MEBT.',
    measuredResult: '11 mA (LEBT) and 8 mA (MEBT) held within ±1% for 8 hours continuous operation.',
    keyCriterion: '±1% beam current stability over 8 hours without HV trips or thermal drift.',
  },
  {
    stage: 5,
    title: 'Stationary (48.6 Ci) → Rotating (270 Ci) TiT Neutron Tests (Figs. 15–20)',
    focusId: 'tritium-target',
    protocol: 'First irradiate stationary 48.6 Ci / 40 mm water-cooled TiT target at 100–200 keV and 0.75–3 mA monitored by AAD (200 cm, 150°). Upgrade to rotating 270 Ci TiT target for 125–250 keV and 1–8 mA runs monitored by cross-calibrated ³He & diamond detectors.',
    measuredResult: '1.56 × 10¹¹ n/s stationary → 1.44 × 10¹² n/s peak (1.2 × 10¹² n/s continuous avg) rotating.',
    keyCriterion: 'Cross-calibrated AAD / ³He / diamond consistency & sustained 10¹² n/s output.',
  },
];
