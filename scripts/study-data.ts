import assert from 'node:assert/strict';
import type {Study,StudyManifest} from './public-study.js';
type RecordData=Record<string,unknown>;
function object(value:unknown):RecordData {assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Expected study object');return value as RecordData;}
function array(value:unknown):unknown[]{assert.ok(Array.isArray(value)&&value.length,'Expected nonempty study array');return value as unknown[];}
function number(value:unknown){assert.ok(typeof value==='number'&&Number.isFinite(value),'Expected finite study number');}
function rows(value:unknown,fields:string[]){for(const row of array(value)){const record=object(row);for(const field of fields)number(record[field]);}}
function strings(value:RecordData,fields:string[]){for(const field of fields)assert.ok(typeof value[field]==='string'&&value[field],'Missing study label');}
export function validateStudyData(study:Study,files:Map<string,Buffer>,manifest:StudyManifest){
 const read=(name:string):RecordData=>object(JSON.parse(files.get(name)!.toString()));
 if(study==='smes'){
  const data=read('public-study.json');
  const tables:Record<string,string[]>={CORNER_ROWS:['fcHz','energyMJ','peakMW','gridRippleMW','largestSiteMW','toroidM','supercapM','lfpM'],
   TAPE_PRICE_STOPS:['priceUSDm','totalM'],BUILT_MAGNET_ROWS:['energyMJ','bottomUpM','breakEvenM','lowM','medianM','highM'],
   FIELD_SCALING_ROWS:['fieldT','radiusM','coldW','wall4mmKW','wall12mmKW','striatedKW','electricityM'],NI_TAU_ROWS:['tauS','x','lossPercent','undeliveredPercent','requiredMJ']};
  for(const [key,fields]of Object.entries(tables))rows(data[key],fields);
  for(const row of array(data.CORNER_ROWS))assert.equal(typeof object(row).compliant10MW,'boolean');
  for(const row of array(data.MAGNET_ARCHITECTURES)){
   const record=object(row);strings(record,['id','family','label','kind','conductor','attraction','whyItLost','svgFamily']);
   assert.ok(record.kind==='costed'||record.kind==='feasibility');
   for(const key of ['centralM','ercotM','builtMedianM','fieldT','tempK','energyMJ'])if(record[key]!==null)number(record[key]);
   if(record.fieldRangeT!==null){assert.equal(array(record.fieldRangeT).length,2);array(record.fieldRangeT).forEach(number);}
  }
  for(const row of array(data.DECISION_MEASUREMENTS))strings(object(row),['label','threshold','detail']);
  const frontier=object(data.FRONTIER_600);number(frontier.sampleCount);assert.equal(array(frontier.priceBins).length,4);
  rows(frontier.rows,['facilityMW','pooled','low','median']);
  for(const row of array(frontier.rows)){assert.equal(array(object(row).bottomUp).length,4);array(object(row).bottomUp).forEach(number);}
  for(const key of ['bottomUp','low','median'])number(object(frontier.all)[key]);
  for(const key of ['lowM','medianM','highM','cheaperPercent','samples'])number(object(data.NBTI_MINUS_SUPERCAP)[key]);
  number(data.SOURCE_RACK_HZ);
  let previous=-1;
  for(const row of array(data.LOAD_SEGMENTS)){
   const pair=array(row);assert.equal(pair.length,2);pair.forEach(number);
   const start=pair[0] as number;assert.ok(Number.isInteger(start)&&start>previous&&start<1_200_000);previous=start;
  }
  assert.equal((data.LOAD_SEGMENTS as number[][])[0]![0],0);
  for(const [key,width]of [['GRID_BAND_SOS',6],['GRID_BAND_ZI',2]] as const){assert.equal(array(data[key]).length,2);for(const row of array(data[key])){assert.equal(array(row).length,width);array(row).forEach(number);}}
 }else{
  const explorer=read('explorer_results.json');assert.equal(explorer.schema,1);
  for(const key of ['years','lpp_availability','single_availability','redundant_availability','redundancy_threshold'])number(explorer[key]);
  const sources=object(explorer.sources);
  assert.deepEqual(Object.keys(sources).sort(),['export_explorer.py','fab_economics.py','fel_physics.py','optics_fe.py']);
  for(const [key,value]of Object.entries(sources))assert.equal(value,manifest.producer.sources[key],'Explorer producer digest differs from admitted manifest');
  const grid=object(explorer.rows);assert.equal(Object.keys(grid).length,1280);
  for(let n=1;n<=20;n++)for(let p=300;p<=1800;p+=100)for(const wl of [13.5,6.7])for(const cavity of ['Nb','Nb3Sn']){
   const row=object(grid[`${n}/${p}/${wl}/${cavity}`]);
   for(const key of ['lpp_hw','erl_MW','lpp_MW','source_kW','cryo_MW','strehl','absorbed_W','scanner_year_hours'])number(row[key]);
   assert.equal(array(row.erl_hw).length,2);array(row.erl_hw).forEach(number);
  }
  const presentation=read('presentation_results.json');assert.equal(presentation.schemaVersion,1);
  const geometry=object(presentation.geometry);assert.equal(Object.keys(geometry).length,40);
  for(let n=1;n<=20;n++)for(const wl of [13.5,6.7])for(const key of ['nGrazingMirrors','rGrazing','rNormal','etaBeamline'])number(object(geometry[`${n}/${wl}`])[key]);
  const checks=array(presentation.checks);assert.equal(checks.length,8);
  assert.deepEqual(checks.map(check=>object(check).id).sort(),['X1','X2','X3','X4','X5','X6','X7','X8']);
  for(const check of checks){const row=object(check);assert.ok(row.status==='Pass'||row.status==='Fail');assert.ok(Object.keys(object(row.evidence)).length);}
  const optics=read('optics_results.json');for(const key of ['radial_conduction_rel_err','linearity_rel_err','cryo_si_bump_reduction_vs_sic'])number(object(optics.verification)[key]);
  array(optics.beamline_scaling);array(optics.mirror_sweeps);
  const saved=read('xlight_results.json');object(saved.verifications);object(saved.breakeven_scanners);array(saved.optics_summary);
  for(const key of ['sweep_13p5_600W','sweep_13p5_1200W','sweep_6p7_600W'])for(const row of array(saved[key])){const record=object(row);number(record.n_scanners);object(record.lpp);}
 }
}
