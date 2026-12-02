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
