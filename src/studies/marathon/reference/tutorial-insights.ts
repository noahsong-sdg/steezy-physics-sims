import type { Component } from '../view/component-catalog.js';

export const TUTORIAL_SOURCE='https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf';
export const LITHIUM_PRESET_VALUES:Readonly<Record<string,string>>={
 'system':'centrifuge','centrifuge-closure':'corotating','composition-boundary':'central',
 'mass-a':'6','mass-b':'7','charge-a':'1','charge-b':'1','rotation':'30000',
 'ion-temperature':'1','electron-temperature':'5','axis-fraction':'50','radial-cut':'0.70',
};
export const LITHIUM_PRESET_NOTE='Li-6 / Li-7 corotating equilibrium preset with equal on-axis number fractions at Ti = 1 eV, Te = 5 eV, and Ω = 30,000 rad/s.';
type Insight={section:string;equation:string;meaning:string;observable:string;boundary:string;controls:string[]};
export const modelInsights:Record<string,Insight>={
 gyro:{section:'II A',equation:'Ωc = ZeB/m; ρ = √(2mE⊥)/(ZeB)',
  meaning:'Higher transverse kinetic energy widens the gyroradius; stronger axial magnetic fields tighten it.',
  observable:'Plots exact transverse cyclotron orbits at fixed perpendicular kinetic energy for both species.',
  boundary:'Single-particle transverse motion in uniform B; thermal spread, pitch-angle dispersion, and scattering are omitted.',controls:['mass-a','mass-b','charge-a','charge-b','parameter-magneticT','parameter-temperatureEV']},
 icr:{section:'II A',equation:'ωRF ≈ Ωc = ZeB/m; dK/dt = q E_RF · v',
  meaning:'A rotating RF electric field matched to a species cyclotron frequency pumps perpendicular energy over its residence time.',
  observable:'Tracks ion destinations, residence time, kinetic energy gain, and RF work as you sweep B or drive frequency.',
  boundary:'Prescribed circular RF field amplitude; antenna coupling, wave absorption, and Coulomb broadening are omitted.',controls:['field','rf-frequency','rf-amplitude','rf-handedness','tune-rf','parallel']},
 curved:{section:'II B',equation:'vd = (2E∥ + E⊥)/(qBR); Δy = vd L/v∥',
  meaning:'At equal energy and charge, both ions share the same drift speed, so the slower heavy ion spends longer in the bend and deflects further. At fixed bend angle L/R, R cancels.',
  observable:'Guiding-center vertical deflection against arc length, alongside ρ/R and gyroperiod validity ratios.',
  boundary:'Guiding-center limit (ρ ≪ R) in a vacuum curved guide; self-consistent polarization fields and slit optics are omitted.',controls:['parameter-magneticT','parameter-temperatureEV','parameter-beamEV','parameter-length','parameter-curvatureRadius']},
 centrifuge:{section:'II C',equation:'Equal Z: ln[(nB/nA)/(nB0/nA0)] = (mB−mA)Ω²r²/(2 e Ti[eV])',
  meaning:'Centrifugal separation competes with thermal spreading: doubling angular speed quadruples the exponent, while doubling ion temperature halves it.',
  observable:'Local radial composition versus cumulative cylindrical inventory under central or whole-cylinder boundary conditions, plus diamagnetic current in Gaussian branches.',
  boundary:'Static equilibrium at prescribed common ion rotation; relaxation dynamics, drive torque, instabilities, and continuous extraction are omitted.',controls:['rotation','ion-temperature','centrifuge-closure','composition-boundary','axis-fraction','radial-cut']},
 rotating:{section:'II D',equation:'φ = V[1−(r/a)²]; (m/q)c = B²a²/(8V)',
  meaning:'The cold stability cutoff sets a mass-to-charge threshold, while wall radius, axial transit time, and source temperature govern warm-ion survival.',
  observable:'Cold cutoff radius and transit benchmarks alongside sampled warm-ion trajectories and finite-pulse destination counts.',
  boundary:'Prescribed quadratic bulk potential with ideal wall/end boundaries; electrode penetration and collective modes are omitted.',controls:['field','voltage','energy','parallel','distribution','source-radius']},
 doublewell:{section:'II D',equation:'Ueff = (Pθ−qBr²/2)²/(2mr²) + qV[(r/a)⁴−κ(r/a)²]',
  meaning:'Mass, quartic potential shape, and canonical angular momentum determine which radial wells are energetically accessible.',
  observable:'Effective radial potential curves at fixed canonical angular momentum Pθ.',
  boundary:'Single-particle Hamiltonian barrier map; well populations depend on initial conditions and collisional transport.',controls:['parameter-voltage','parameter-quadraticShape','parameter-canonicalMomentum','parameter-plotInnerFraction']},
 'doublewell-dynamics':{section:'II D',equation:'Pθ = mrvθ + qBr²/2; collisions exchange species momentum and energy',
  meaning:'Without collisions each ion conserves canonical angular momentum Pθ; local binary collisions exchange momentum and energy between species.',
  observable:'Time-evolving radial populations, energy, and angular-momentum ledgers during a pulse or closed common-Ω benchmark.',
  boundary:'Prescribed quartic potential with DSMC-style local ion collisions; self-consistent electrons, neutrals, and discharge fields are omitted.',controls:['dw-collisions','dw-rotationMode','dw-initialState','dw-boundary','dw-particlesPerSpecies','dw-cellsAcross','dw-dt']},
};
export const globalTakeaways=[
 {title:'Mass and charge',equation:'Ωc ∝ Z/m; cold cutoff selects m/Z',meaning:'Equal m/Z shares the same cyclotron frequency and cold cutoff; identical Lorentz trajectories also require matching initial velocities at fixed charge states.',status:'interactive'},
 {title:'Neutral and molecular bypass',equation:'λCX = 1/(n₀ σCX); P(no event) = exp(−L/λCX)',meaning:'Elastic neutral scattering preserves ion identity, whereas charge exchange, recombination, molecular breakup, and dust transport create parallel loss channels.',status:'diagnostic'},
 {title:'Fields and mixing',equation:'E×B drift = E×B/B²; 2D RMS = √(4Dt)',meaning:'Applied electrode bias must penetrate plasma sheaths to establish bulk E×B rotation, while turbulent radial transport competes with centrifugal separation.',status:'unresolved'},
 {title:'Useful output requires a budget',equation:'Mass flow = Σs ms Γs A; Pdrive = Pions + Plosses',meaning:'Continuous throughput requires closing the full energy and particle budget across source ionization, collector acceptance, neutral drag, sheaths, and radiation.',status:'diagnostic'},
] as const;
export const coverage=[
 ...Object.entries(modelInsights).map(([mode,entry])=>({section:entry.section,mode,status:'interactive',controls:entry.controls,observable:entry.observable})),
 {section:'III A',mode:'fixed charges',status:'interactive',controls:['charge-a','charge-b'],observable:'Charge-state sensitivity at fixed Z.'},
 {section:'III B/F',mode:'elastic neutral collisions',status:'interactive',controls:['neutral-density','neutral-cross-section','neutral-mass'],observable:'Elastic neutral bath scattering in rotating and ICR modes.'},
 {section:'III D/H/I/J',mode:'independent failure estimates',status:'diagnostic',controls:['failure-lab'],observable:'Standalone charge-exchange, spreading, radiation, and sheath scaling estimates.'},
 {section:'III C/E/G/H',mode:'reaction, dust, fields and instability',status:'unresolved',controls:['failure-lab'],observable:'Out-of-scope physics: plasma chemistry, dust grains, field penetration, and turbulence.'},
 {section:'III K',mode:'inventory and finite pulse',status:'diagnostic',controls:['radial-cut','live-plots'],observable:'Static radial cuts and finite-pulse destination counts.'},
 {section:'II E–K',mode:'reference atlas',status:'reference',controls:['reference-atlas'],observable:'Schematic atlas of additional plasma separation mechanisms (II E–K).'},
];
const roles:Record<string,{source:string;coils:string;electrodes:string;collectors:string}>={
 gyro:{source:'Launches ions at fixed transverse kinetic energy.',coils:'Uniform axial magnetic field B sets cyclotron frequency and gyroradius.',electrodes:'Inactive in the pure magnetic gyro-orbit mode.',collectors:'Illustrative gyroradius-sensitive interception plane.'},
 icr:{source:'Injects a drifting ion pulse with specified initial velocity.',coils:'Uniform axial B tunes cyclotron resonance; static solenoids are not the RF antenna, which applies the rotating electric field separately.',electrodes:'Placeholder for biased collector assemblies used in physical ICR stages.',collectors:'Absorbs ions at the end plane and cylindrical wall.'},
 curved:{source:'Injects ions into the curved magnetic guide.',coils:'Curved solenoid field (B ∝ 1/R) drives vertical curvature and grad-B drifts.',electrodes:'Zero external radial electric bias in the pure magnetic bend.',collectors:'Displays vertically separated arrival positions at the guide exit.'},
 centrifuge:{source:'Conceptual metal-vapor arc cathode supplying the plasma column.',coils:'Axial magnetic field (modified by plasma diamagnetic current in the magnetic Gaussian branch).',electrodes:'Conceptual radial bias assembly establishing column rotation.',collectors:'Conceptual radial partition; the inventory cut divides the static column and does not extract ions.'},
 rotating:{source:'Injects a finite ion pulse with specified radius and velocity distribution.',coils:'Uniform axial magnetic field B.',electrodes:'Annular bias rings representing the prescribed quadratic bulk potential.',collectors:'Ideal cylindrical wall and end-plane particle absorbers.'},
 doublewell:{source:'Static potential view plotting total effective energy at fixed canonical angular momentum.',coils:'Uniform axial B sets the magnetic contribution to the canonical-momentum barrier.',electrodes:'Represents the shaped quartic radial potential profile.',collectors:'Reference boundary geometry for the radial well domain.'},
 'doublewell-dynamics':{source:'Finite ion pulse or closed common-Ω benchmark with equal particle weights.',coils:'Uniform axial magnetic field B.',electrodes:'Applies the quartic bulk potential directly across the chamber radius.',collectors:'Absorbs ions at open boundaries, or reflects radially in the closed periodic-z benchmark.'},
};
/** Semantic descriptions for the selected conceptual mechanism; no construction BOM inferred. */
export function modelComponents(mode:string):Component[]{
 const role=roles[mode];
 if(!role)return [];
 return [
  {id:'source',name:mode==='centrifuge'?'Conceptual arc source':'Ion source / initial state',purpose:role.source},
  {id:'coils',name:mode==='curved'?'Curved magnetic guide':'Magnetic-field system',purpose:role.coils},
  {id:'vessel',name:'Vacuum region and boundary',purpose:'Defines the cylindrical simulation chamber and absorbing wall boundary.'},
  {id:'electrodes',name:'Electric-field system',purpose:role.electrodes},
  {id:'collectors',name:'Collection / inventory region',purpose:role.collectors},
  {id:'insulators',name:'Electrical isolation',purpose:'Dielectric standoffs separating biased electrodes from the grounded vessel.'},
  {id:'fittings',name:'Flanges and diagnostics',purpose:'Vacuum ports, structural flanges, and diagnostic feedthroughs.'},
  {id:'seals',name:'Vacuum seals',purpose:'Chamber flange sealing interfaces.'},
  {id:'supports',name:'Supports',purpose:'Structural bed, coil saddles, and isolation pads.'},
 ].map(c=>({...c,material:'Illustrative steel, copper, and ceramic finishes (specific device materials unknown).',basis:'Shows conceptual component roles for this mode; does not give an as-built device or a verified parts list.',source:TUTORIAL_SOURCE}));
}
