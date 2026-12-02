import {setupFusionLaboratory,type FusionLaboratoryOptions} from './fusion-ui.js';
import {setupNeutronGeometry} from './neutron-geometry-ui.js';
import {setupCoupledTarget,type CoupledTargetOptions} from './coupled-target-ui.js';
import {setupNeutronTransport} from './neutron-transport-ui.js';

export interface MarathonModelsOptions {
 active?:boolean;coalesceInputs?:boolean;
 onSource?:FusionLaboratoryOptions['onUpdate'];
 onState?:CoupledTargetOptions['onUpdate'];
 onStatus?:CoupledTargetOptions['onStatus'];
 transformPlots?:CoupledTargetOptions['transformPlots'];
 requestTarget?:CoupledTargetOptions['request'];
}
/** The live source feeds the depth solver and its first-flight neutron ledger. */
export function setupMarathonModels({active=true,coalesceInputs=false,onState=()=>{},onStatus=()=>{},onSource=()=>{},transformPlots,requestTarget}:MarathonModelsOptions={}){
 const node=(id:string)=>document.getElementById(id)!;
 const geometry=setupNeutronGeometry(node('neutron-geometry'));
 const targetHost=document.createElement('div'),neutronHost=document.createElement('div');
 targetHost.id='coupled-target';neutronHost.id='neutron-transport';node('fusion-response').after(targetHost,neutronHost);
 const neutrons=setupNeutronTransport(neutronHost,{active,deferWhenClosed:true});
 const target=setupCoupledTarget(targetHost,{active,request:requestTarget,transformPlots,
  onStatus(value){neutrons.setPending?.(value.phase==='pending');onStatus(value);},
  onMaterialMode(){const select=node('fusion-stopping-model') as HTMLSelectElement;select.value='geant4-bragg';select.dispatchEvent(new Event('change',{bubbles:true}));},
  onUpdate(value){neutrons.update(value?{sourceRateS:value.state.neutronRateS,sourceEnergyMeV:value.state.neutronMeanEnergyMeV}:null);onState(value);},
 });
 const source=setupFusionLaboratory({active,coalesceInputs,exposureHost:target.durationHost,onUpdate(value){onSource(value);geometry.update(value);target.update(value);}});
 return {source,target,neutrons,geometry,setActive(value:boolean){source.setActive(value);target.setActive(value);neutrons.setActive(value);}};
}
