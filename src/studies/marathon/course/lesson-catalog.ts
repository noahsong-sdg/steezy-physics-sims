/** Keep anchors and action IDs stable for existing links.
 * Readers put their action links beside the related Markdown instructions. */
export type GuideTopic = {id:string;heading:string;diagram?:string|readonly string[];actions:readonly (readonly [string,string])[]};
export interface LessonReader {
 number:string;title:string;path:string;markdownSource:string|null;
 practiceIds:readonly string[];topics:readonly GuideTopic[];
}
export const guideTopics=[
 {id:'goal',heading:'What do we want to calculate?',diagram:'goal',actions:[['spin','Replay spin-up']]},
 {id:'drive',heading:'1. How does electricity turn the gas?',diagram:'drive',actions:[['look','Show gas & drive'],['current','Adjust current']]},
 {id:'momentum',heading:'2. What sets the rotation speed?',diagram:'spin',actions:[['currentExperiment','Try the current experiment'],['endSpin','Show end-of-run speeds'],['spin','Replay spin-up'],['momentum','Show angular momentum'],['inertia','Show gas inertia'],['current','Adjust current'],['collisions','Adjust collisions'],['drag','Adjust wall drag']]},
 {id:'composition',heading:'3. Why does rotation separate masses?',diagram:['turning','density-scan','composition'],actions:[['composition','Show end-of-run composition'],['axis','Probe axis'],['wall','Probe wall'],['density','Show species density']]},
 {id:'bias',heading:'4. How strong is the separation?',diagram:'bias',actions:[['temperature','Compare 2× temperature'],['rotation','Compare 2× rotation'],['equilibrium','Open equilibrium calculator']]},
 {id:'energy',heading:'5. Where does the energy go?',actions:[['work','Show drive work'],['thermal','Open thermal controls'],['thermalPlot','Show temperature']]},
 {id:'collection',heading:'6. How long does separation take?',actions:[['collection','Show end-of-run cuts'],['cut','Probe collection curve'],['diffusion','Adjust diffusivity'],['duration','Adjust run duration']]},
 {id:'limits',heading:'Which model parts are necessary, and what is missing?',actions:[['pin','Pin this run as A']]},
 {id:'views',heading:'What do the menu options mean?',diagram:'views',actions:[]},
 {id:'path',heading:'What comes next?',actions:[]},
] as const satisfies readonly GuideTopic[];
export type GuideTopicId = typeof guideTopics[number]['id'];
/** These tutorials continue Tutorial 2. They do not add simulation modes. */
export const numberedTutorials = [
 {number:'03',path:'/tutorial-03.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-03.md',practiceIds:['heat'],title:'Heating and cooling',topics:[
  {id:'budget',heading:'Why add a temperature model?',diagram:'energy',actions:[['work','Show drive work'],['thermal','Open thermal controls'],['thermalPlot','Show temperature']]},
  {id:'flow',heading:'Where does the heat go?',diagram:'heat-flow',actions:[['thermalProfile','Show temperature profile'],['gasEnergy','Show species energy']]},
  {id:'electron-energy',heading:'Does constant electron energy mean constant temperature?',actions:[]},
  {id:'limits',heading:'Can a field change decrease resistive heating?',diagram:'magnetic',actions:[['magneticLeverage','Show magnetic leverage'],['lithiumSurfaces','Show lithium surfaces']]},
 ]},
 {number:'04',path:'/tutorial-04.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-04.md',practiceIds:['collection'],title:'Purity and recovery',topics:[
  {id:'sample',heading:'How much light isotope did you keep?',diagram:'inventory-cut',actions:[['collection','Show end-of-run cuts'],['cut','Probe collection curve']]},
  {id:'continuous',heading:'What changes during continuous collection?',actions:[]},
  {id:'process-study',heading:'Can a separator deliver useful product at acceptable power?',actions:[]},
  {id:'stages',heading:'Why use more than one stage?',diagram:'stages',actions:[['cascade','Show stages reference'],['stageControls','Adjust stages']]},
  {id:'pumping',heading:'How much gas can enter a process?',diagram:'pumping',actions:[['pumping','Show pumping reference'],['pumpControls','Adjust pump speed']]},
 ]},
 {number:'05',path:'/tutorial-05.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-05.md',practiceIds:['blanket'],title:'Fusion fuel cycle',topics:[
  {id:'chronology',heading:'How does the plant start and keep operating?',diagram:'plant-cycle',actions:[]},
  {id:'jobs',heading:'What are the three processes?',actions:[]},
  {id:'architecture',heading:'Must the power plant use a tokamak?',actions:[]},
  {id:'extraction',heading:'How does new tritium leave the blanket?',diagram:'tritium-extraction',actions:[]},
  {id:'electricity',heading:'When does the plant supply net electricity?',actions:[]},
  {id:'inventory',heading:'How much fuel stays in processing equipment?',diagram:'inventory',actions:[['fuelInventory','Show D–T fuel inventory'],['inventoryControls','Open fuel inventory controls']]},
  {id:'design',heading:'Does this give the total fuel inventory?',diagram:'scope',actions:[['modelInfo','Open model assumptions']]},
 ]},
 {number:'06',path:'/tutorial-06.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-06.md',practiceIds:['evidence','review'],title:'Model accuracy',topics:[
  {id:'questions',heading:'What does a test show?',actions:[['modelInfo','Open qualification and evidence']]},
  {id:'sensitivity',heading:'Which input can change the result?',actions:[['pin','Pin accepted run A'],['diffusion','Adjust diffusivity'],['newRun','New run'],['separationPlot','Show separation over time']]},
  {id:'data-window',heading:'Can a partial rate pass every numerical check?',actions:[]},
  {id:'prediction',heading:'Which predictions have sufficient evidence?',diagram:'diagnostic',actions:[['modelInfo','Open measured-reference assessment']]},
 ]},
 {number:'07',path:'/tutorial-07.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-07.md',practiceIds:['beam','neutrons','activation'],title:'Beam-driven neutron source',topics:[
  {id:'source',heading:'Why does the source use a beam?',actions:[['beamSource','Open the source example']]},
  {id:'stopping',heading:'Why do most ions heat the target?',actions:[]},
  {id:'current',heading:'What changes when beam current increases?',actions:[['beamSource','Open the source example']]},
  {id:'loading',heading:'Why does output change during a pulse?',actions:[['beamTarget','Open the target example']]},
  {id:'coolant',heading:'How does heat reach the coolant?',actions:[]},
  {id:'limits',heading:'What does this source tell us about a power plant?',actions:[]},
  {id:'operating-study',heading:'Which target uncertainty controls the operating conclusion?',actions:[]},
  {id:'test-missing-states-and-charged-decay-heat',heading:'Test missing states and charged decay heat',actions:[]},
  {id:'check-product-data-and-scattered-beta-heat',heading:'Check product data and scattered beta heat',actions:[]},
 ]},
] as const satisfies readonly LessonReader[];

export const introReader = {number:'01',title:'Fusion and its fuel supply',path:'/start.html',markdownSource:null,practiceIds:['systems'],topics:[]} as const satisfies LessonReader;
export const rotationReader = {number:'02',title:'Rotation and separation',path:'/guide.html',markdownSource:'docs/UNDERSTANDING-MASS-SPINNER-02.md',practiceIds:['rotation','drive'],topics:guideTopics} as const satisfies LessonReader;
/** One owner for each reader's public URL, source, practice destination and topic anchors. */
export const lessonReaders:readonly LessonReader[]=[introReader,rotationReader,...numberedTutorials];
