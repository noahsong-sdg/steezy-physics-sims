import {setupNeutronTransport,type SourceNeutronState} from '../../src/studies/marathon/beam/neutron-transport-ui.js';
let ui:ReturnType<typeof setupNeutronTransport>,accepted:ReturnType<typeof ui.read>;
export function mount(closed=false){document.body.innerHTML='<main aria-label="Neutron fixture"></main>';ui=setupNeutronTransport(document.querySelector('main')!,{deferWhenClosed:closed});if(!closed)for(const details of document.querySelectorAll('details'))if(details.querySelector('summary')?.textContent!=='Angular refinement')details.open=true;accepted=null;}
export function update(value:SourceNeutronState|null={sourceRateS:2e10,sourceEnergyMeV:14.1}){ui.update(value);}
export function pending(value:boolean){ui.setPending(value);}
export function remember(){accepted=ui.read();}
export function state(){return {result:ui.read(),sameResult:ui.read()===accepted,chartCount:document.querySelectorAll('svg').length};}
