import {DEFAULT_TRISO,trisoTemperatures} from './triso-thermal.js';
import {DEFAULT_CYCLE,recuperatedCycle} from './reactor-cycle.js';

/** Company architecture and generic teaching models have separate provenance. */
export const ANTARES_SOURCES={
 reactor:'https://antaresindustries.com/',
 triso:'https://www.energy.gov/ne/articles/triso-particles-most-robust-nuclear-fuel-earth',
 beam:'https://www.sbir.gov/awards/216872',
} as const;
export const ANTARES_COMPONENTS=[
 {id:'shield',name:'Shielding and cradle',material:'Shield composition is not specified here.',
  purpose:'The shield reduces radiation outside the reactor. The cradle supports transport and installation.',
  question:'What happens when the shield thickness doubles?',control:'Shield thickness',unit:'mean free paths',min:0,max:6,step:.1,value:2,
  explanation:'The uncollided fraction follows exp(−x). Here x is thickness divided by the mean free path.',
  limit:'One-speed attenuation only. Scattering buildup, streaming, dose, and a real shield design are not calculated.'},
 {id:'drums',name:'Reactivity control drums',material:'Antares names graphite and boron carbide.',
  purpose:'Drum rotation changes the absorber orientation relative to the core. This changes neutron losses.',
  question:'When does neutron multiplication give growth, stability, or decay?',control:'Multiplication factor k',unit:'',min:.95,max:1.05,step:.005,value:1,
  explanation:'Each generation contains k times the previous population: N(g)/N(0) = kᵍ.',
  limit:'Specified k is not a drum-angle calculation. Delayed neutrons, feedback, and physical response time are excluded.'},
 {id:'core',name:'Graphite core and TRISO fuel',material:'Antares names TRISO fuel in prismatic graphite.',
  purpose:'Fission releases energy in the fuel. Graphite and fuel coatings have different functions.',
  question:'Does a lower conductivity require a larger temperature difference?',control:'Thermal conductivity',unit:'W/(m K)',min:5,max:150,step:5,value:50,
  explanation:'For a uniform slab, ΔT = q″L/κ. This lesson uses q″ = 10,000 W/m² and L = 1 mm.',
  limit:'Generic slab conduction. Defect-dependent conductivity needs a separate benchmark.'},
 {id:'pipes',name:'Sodium heat pipes',material:'Antares names sodium. Wall and wick materials are unspecified.',
  purpose:'Evaporation carries heat toward a colder region. Condensation releases heat. Liquid returns through the pipe.',
  question:'How does the required vapor flow change with heat transfer?',control:'Transferred heat',unit:'W',min:0,max:1000,step:25,value:500,
  explanation:'The illustrative vapor flow is ṁ = Q/hfg, with an assumed latent heat hfg = 4 MJ/kg.',
  limit:'Constant latent heat. Capillary, boiling, sonic, and startup limits are excluded.'},
 {id:'exchanger',name:'Primary heat exchanger',material:'Antares names a fin-and-tube exchanger. Alloys are unspecified.',
  purpose:'The exchanger transfers heat from the heat pipes to the power-conversion gas.',
  question:'How does thermal resistance change the temperature drop?',control:'Thermal resistance',unit:'K/W',min:.001,max:.02,step:.001,value:.005,
  explanation:'For a specified 1,000 W heat flow, ΔT = QR. The resistance represents the whole teaching element.',
  limit:'No fin geometry, gas flow, pressure loss, or Antares exchanger performance is calculated.'},
 {id:'cycle',name:'Nitrogen power conversion',material:'Antares names a closed, recuperated nitrogen Brayton cycle.',
  purpose:'A compressor, heater, turbine, and cooler circulate nitrogen. Part of the transferred heat becomes mechanical work.',
  question:'What upper bound follows from the hot and cold temperatures?',control:'Hot reservoir temperature',unit:'K',min:500,max:1200,step:25,value:900,
  explanation:'The reversible upper bound is η = 1 − Tc/Th, with Tc = 300 K. A real cycle has lower efficiency.',
  limit:'Carnot efficiency bound. Recuperation and component losses need additional models.'},
 {id:'power',name:'Power management',material:'Antares names a power-management and distribution node.',
  purpose:'Electrical equipment conditions generator output and supplies the connected load.',
  question:'Where does electrical energy go when conversion has losses?',control:'Assumed electrical efficiency',unit:'%',min:70,max:100,step:1,value:90,
  explanation:'For 1,000 W electrical input, delivered power is ηPin. The remaining power is loss.',
  limit:'An illustrative electrical ledger. It excludes reactor auxiliaries, grid dynamics, and net plant output.'},
] as const;
export type AntaresComponentId=typeof ANTARES_COMPONENTS[number]['id'];
export type AntaresLesson=typeof ANTARES_COMPONENTS[number];
export function antaresLesson(id:AntaresComponentId):AntaresLesson{
 const lesson=ANTARES_COMPONENTS.find(item=>item.id===id);
 if(!lesson)throw new RangeError('Unknown Antares component.');
 return lesson;
}
export function lessonValue(id:AntaresComponentId,input:number):number{
 const lesson=antaresLesson(id);
 if(!Number.isFinite(input)||input<lesson.min||input>lesson.max)throw new RangeError('Input outside the lesson domain.');
 switch(id){
  case 'shield':return Math.exp(-input);
  case 'drums':return input**20;
  case 'core':return 10000*.001/input;
  case 'pipes':return input/4e6*1e6;
  case 'exchanger':return 1000*input;
  case 'cycle':return (1-300/input)*100;
  case 'power':return 1000*input/100;
 }
}
export const LESSON_OUTPUT:Record<AntaresComponentId,string>={
 shield:'Uncollided fraction',drums:'Population ratio after 20 generations',core:'Slab temperature difference / K',
 pipes:'Vapor flow / mg/s',exchanger:'Temperature difference / K',cycle:'Reversible upper bound / %',power:'Delivered electrical power / W',
};
export function lessonCurve(id:AntaresComponentId){
 const lesson=antaresLesson(id);
 return Array.from({length:61},(_,i)=>{const x=lesson.min+(lesson.max-lesson.min)*i/60;return {x,y:lessonValue(id,x)};});
}

/** Physical roles in the explanatory cutaway, independent of worked scalar exercises. */
export const REACTOR_HEAT_PATH:Record<AntaresComponentId,string>={
 core:'Fission heats the TRISO fuel. Heat crosses the coatings and surrounding graphite before reaching the heat pipes.',
 pipes:'Sodium evaporates near the hot core and condenses at the cooler exchanger. The returning liquid closes the heat-transport loop.',
 exchanger:'The surrounding structure conducts heat to the pipes; the exchanger then transfers that heat into the nitrogen conversion loop.',
 cycle:'Heated nitrogen expands through a turbine. The compressor consumes part of that work; the cooler rejects the remaining heat to the surroundings.',
 power:'The generator and power electronics deliver electrical work to the load. Their losses join the heat that must be rejected.',
 drums:'Absorber orientation changes neutron losses and controls the fission heat source. The drums regulate heat generation rather than carrying it downstream.',
 shield:'Shielding absorbs escaping radiation, while the cradle supports the assembly. Heat deposited in surrounding structures also needs a path to cooling.',
};

export interface AntaresThermalChainInput {
  /** Total reactor thermal power (W). */
  thermalPowerW: number;
  /** Number of parallel sodium heat pipes cooling the core. */
  nHeatPipes: number;
  /** TRISO fuel particles served per sodium heat pipe. */
  particlesPerPipe: number;
  /** Nitrogen Brayton turbine inlet temperature (K). */
  turbineInletK: number;
  /** Brayton cold sink / compressor inlet temperature (K). */
  sinkTempK: number;
  /** Brayton compressor pressure ratio (> 1). */
  pressureRatio: number;
  /** Recuperator thermal effectiveness in [0, 1]. */
  recuperatorEffectiveness: number;
  /** Plant-level primary heat exchanger thermal resistance (K/W). */
  exchangerResistanceKW: number;
  /** Prismatic graphite web conductivity (W/(m·K)). */
  graphiteConductivityWmK: number;
  /** Effective graphite conduction path from compact to pipe wall (m). */
  graphiteWebM: number;
  /** Sodium heat-pipe outer diameter (m). */
  heatPipeOuterDiameterM: number;
  /** Sodium heat-pipe active evaporator length (m). */
  heatPipeActiveLengthM: number;
  /** Generator & power-electronics efficiency in (0, 1]. */
  generatorEfficiency: number;
}

export const DEFAULT_ANTARES_CHAIN: AntaresThermalChainInput = {
  thermalPowerW: 500_000,
  nHeatPipes: 100,
  particlesPerPipe: 100_000,
  turbineInletK: 1000,
  sinkTempK: 300,
  pressureRatio: 3,
  recuperatorEffectiveness: 0.75,
  exchangerResistanceKW: 0.0001,
  graphiteConductivityWmK: 50,
  graphiteWebM: 0.015,
  heatPipeOuterDiameterM: 0.025,
  heatPipeActiveLengthM: 1.0,
  generatorEfficiency: 0.92,
};

function positiveChainValue(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be positive and finite.`);
  }
}

/**
 * Coupled steady-state Core -> Sodium Heat-Pipe -> Recuperated N2 Brayton chain solver.
 * Couples trisoTemperatures() (TRISO radial conduction), sodium heat-pipe sonic & capillary
 * limits (Busse/Levy + Darcy sintered wick), and recuperatedCycle() (ideal-gas N2 Brayton).
 */
export function evaluateAntaresThermalChain(overrides: Partial<AntaresThermalChainInput> = {}) {
  const inp: AntaresThermalChainInput = { ...DEFAULT_ANTARES_CHAIN, ...overrides };
  positiveChainValue(inp.thermalPowerW, 'thermalPowerW');
  positiveChainValue(inp.nHeatPipes, 'nHeatPipes');
  positiveChainValue(inp.particlesPerPipe, 'particlesPerPipe');
  positiveChainValue(inp.turbineInletK, 'turbineInletK');
  positiveChainValue(inp.sinkTempK, 'sinkTempK');
  positiveChainValue(inp.graphiteConductivityWmK, 'graphiteConductivityWmK');
  positiveChainValue(inp.graphiteWebM, 'graphiteWebM');
  positiveChainValue(inp.heatPipeOuterDiameterM, 'heatPipeOuterDiameterM');
  positiveChainValue(inp.heatPipeActiveLengthM, 'heatPipeActiveLengthM');
  if (!Number.isFinite(inp.exchangerResistanceKW) || inp.exchangerResistanceKW < 0) {
    throw new RangeError('exchangerResistanceKW must be nonnegative.');
  }
  if (!Number.isFinite(inp.generatorEfficiency) || inp.generatorEfficiency <= 0 || inp.generatorEfficiency > 1) {
    throw new RangeError('generatorEfficiency must be in (0, 1].');
  }

  // 1. Recuperated N2 Brayton cycle sized to absorb exact reactor thermalPowerW
  const unitCycle = recuperatedCycle({
    ...DEFAULT_CYCLE,
    coldK: inp.sinkTempK,
    hotK: inp.turbineInletK,
    ratio: inp.pressureRatio,
    massKgS: 1,
    effectiveness: inp.recuperatorEffectiveness,
    sourceResistance: 0,
  });
  const massFlowKgS = inp.thermalPowerW / unitCycle.heatW;
  const cycle = recuperatedCycle({
    ...DEFAULT_CYCLE,
    coldK: inp.sinkTempK,
    hotK: inp.turbineInletK,
    ratio: inp.pressureRatio,
    massKgS: massFlowKgS,
    effectiveness: inp.recuperatorEffectiveness,
    sourceResistance: inp.exchangerResistanceKW,
  });

  // 2. Primary heat exchanger & sodium heat-pipe sonic / capillary operating limits
  const heatPerPipeW = inp.thermalPowerW / inp.nHeatPipes;
  const heatPipeVaporK = cycle.resistanceTemperatureK;
  const latentHeatJKg = Math.max(2.5e6, (4.58 - 8.2e-4 * heatPipeVaporK) * 1e6);
  const vaporPressurePa = 1.01325e5 * Math.exp(10.506 - 12120 / heatPipeVaporK);
  const gammaVapor = 5 / 3;
  const rSodiumVapor = 8.314462618 / 0.022989769; // J/(kg·K) monatomic Na vapor
  const vaporDensityKgM3 = vaporPressurePa / (rSodiumVapor * heatPipeVaporK);
  const vaporDiameterM = 0.72 * inp.heatPipeOuterDiameterM;
  const vaporAreaM2 = Math.PI * (vaporDiameterM / 2) ** 2;
  // Busse (1973) choked sonic heat-transfer limit
  const sonicLimitW =
    vaporAreaM2 * vaporDensityKgM3 * latentHeatJKg * Math.sqrt((gammaVapor * rSodiumVapor * heatPipeVaporK) / (2 * (gammaVapor + 1)));
  // Composite annular/screen sodium heat-pipe wick capillary limit (Darcy liquid return)
  const surfaceTensionNm = Math.max(0.04, 0.24 - 1e-4 * heatPipeVaporK);
  const poreRadiusM = 35e-6;
  const wickPermeabilityM2 = 1.5e-9;
  const wickAreaM2 = 0.18 * Math.PI * (inp.heatPipeOuterDiameterM / 2) ** 2;
  const liquidDensityKgM3 = 750;
  const liquidViscosityPaS = 1.8e-4;
  const effectiveLengthM = 1.2 * inp.heatPipeActiveLengthM;
  const capillaryLimitW =
    ((2 * surfaceTensionNm) / poreRadiusM) *
    ((liquidDensityKgM3 * wickPermeabilityM2 * wickAreaM2 * latentHeatJKg) / (liquidViscosityPaS * effectiveLengthM));
  const vaporFlowKgS = heatPerPipeW / latentHeatJKg;
  const sonicMargin = sonicLimitW / heatPerPipeW;
  const capillaryMargin = capillaryLimitW / heatPerPipeW;
  const limitingHeatPipeMargin = Math.min(sonicMargin, capillaryMargin);

  // 3. Graphite core web conduction + radial TRISO fuel particle profile
  const evaporatorAreaM2 = Math.PI * inp.heatPipeOuterDiameterM * inp.heatPipeActiveLengthM;
  const wallHeatFluxWm2 = heatPerPipeW / evaporatorAreaM2;
  const graphiteDropK = (wallHeatFluxWm2 * inp.graphiteWebM) / inp.graphiteConductivityWmK;
  const compactBoundaryK = heatPipeVaporK + graphiteDropK;
  const particleHeatW = heatPerPipeW / inp.particlesPerPipe;
  const triso = trisoTemperatures({
    ...DEFAULT_TRISO,
    heatW: particleHeatW,
    coolantK: compactBoundaryK,
  });

  // 4. Plant electrical output & DOE TRISO 1600 °C (1873 K) limit margin
  const netShaftPowerW = cycle.netW;
  const netElectricPowerW = Math.max(0, netShaftPowerW * inp.generatorEfficiency);
  const netElectricEfficiency = netElectricPowerW / inp.thermalPowerW;
  const trisoLimitMarginK = 1873 - triso.centerK;

  return {
    thermalPowerW: inp.thermalPowerW,
    massFlowKgS,
    netShaftPowerW,
    netElectricPowerW,
    rejectedHeatW: cycle.rejectedW,
    cycleEfficiency: cycle.efficiency,
    carnotBound: cycle.carnotBound,
    netElectricEfficiency,
    temperatures: {
      sinkK: inp.sinkTempK,
      turbineInletK: inp.turbineInletK,
      heatPipeVaporK,
      compactBoundaryK,
      trisoOuterK: triso.outerK,
      trisoKernelSurfaceK: triso.kernelSurfaceK,
      trisoCenterK: triso.centerK,
    },
    heatPipe: {
      heatPerPipeW,
      vaporFlowMgS: vaporFlowKgS * 1e6,
      vaporPressurePa,
      latentHeatMJkg: latentHeatJKg / 1e6,
      sonicLimitW,
      capillaryLimitW,
    },
    margins: {
      sonicMargin,
      capillaryMargin,
      limitingHeatPipeMargin,
      trisoLimitMarginK,
      materialLimitMarginK: cycle.materialMarginK,
    },
    triso,
    cycle,
  };
}

/** Evaluates both the scalar lesson output and the coupled Core -> Heat-Pipe -> Brayton chain for a lesson slider. */
export function coupledLessonReadout(id: AntaresComponentId, input: number) {
  const scalarValue = lessonValue(id, input);
  const overrides: Partial<AntaresThermalChainInput> = {};
  switch (id) {
    case 'core':
      overrides.graphiteConductivityWmK = input;
      break;
    case 'pipes':
      overrides.thermalPowerW = Math.max(10_000, input * 1000);
      break;
    case 'exchanger':
      overrides.exchangerResistanceKW = input / 50;
      break;
    case 'cycle':
      overrides.turbineInletK = Math.max(550, input);
      break;
    case 'power':
      overrides.generatorEfficiency = input / 100;
      break;
    case 'drums':
      overrides.thermalPowerW = DEFAULT_ANTARES_CHAIN.thermalPowerW * Math.max(0.2, Math.min(2.5, input ** 10));
      break;
    case 'shield':
      break;
  }
  return {
    id,
    input,
    scalarValue,
    chain: evaluateAntaresThermalChain(overrides),
  };
}
