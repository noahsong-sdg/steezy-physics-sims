/** Export declared rotor inputs for the separate resonance-column study. */
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {DEFAULT_FUEL_CENTRIFUGE, FUEL_PAIRS} from '../src/fuel-centrifuge.js';
const config=DEFAULT_FUEL_CENTRIFUGE;
if(config.pair!=='lithium')throw new Error('This study requires the lithium default.');
const source='src/fuel-centrifuge.ts';
const result={source,sourceSHA256:createHash('sha256').update(readFileSync(source)).digest('hex'),
 radiusM:config.radiusM,lengthM:config.lengthM,gasK:config.gasK,pressurePa:config.pressurePa,
 ionFraction:config.ionFraction,heavyFraction:1-config.lightFraction,heavyMassU:FUEL_PAIRS.lithium.masses[1],
 interpretation:'Declared uniform rotor reference; not measured device conditions.'};
writeFileSync('docs/reviews/graduate-lithium-column-20261130/inputs.json',JSON.stringify(result,null,2)+'\n');
console.log('Exported the declared lithium rotor inputs.');
