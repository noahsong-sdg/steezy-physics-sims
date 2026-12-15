import {setupLaboratory,showLaboratory,reducedConfig} from '../../src/studies/marathon/view/laboratory.js';
import {geometry} from '../../src/studies/marathon/reference/geometries.js';
import {transport} from '../../src/studies/marathon/reference/transport.js';
export {showLaboratory,reducedConfig,geometry,transport};
export function create(){
 document.body.innerHTML='<section id="reduced-controls"></section><select id="system"></select><section id="method-directory"></section><section id="method-guide"></section><select id="diffusion-closure"><option value="coulomb-heavy-light">Coulomb</option></select><output id="frequency-readout"></output>';
 setupLaboratory(()=>{});
}
