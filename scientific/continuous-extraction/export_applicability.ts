/** Export the existing vapor-pressure function for an independent formula check. */
import {readFileSync} from 'node:fs';
import {lithiumVaporPressurePa} from '../../src/fuel-centrifuge.js';
const records=readFileSync('output/graduate-neutral-applicability-20261129/results.csv','utf8').trim().split('\n').slice(1);
const temperatures=[...records.map(line=>Number(line.split(',')[2])),500,298.14,1599.99,298.139,1600];
console.log(JSON.stringify(temperatures.map(temperature=>({temperature,pressure:lithiumVaporPressurePa(temperature)})),null,2));
