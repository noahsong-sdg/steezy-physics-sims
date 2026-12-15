import test from 'node:test';
import assert from 'node:assert/strict';

import {equationPlots} from '../../src/studies/marathon/course/equation-plots.js';

test('the plant account gives export, break-even, import and converter heat rejection',()=>{
 const values=(internal:number,efficiency=40,thermal=1000)=>equationPlots['plant-electricity'].values(internal,{efficiency,thermal});
 assert.deepEqual(values(150),[400,250,600]);assert.deepEqual(values(400),[400,0,600]);assert.deepEqual(values(450),[400,-50,600]);
 for(const thermal of [0,1000,2000])for(const efficiency of [0,40,100]){
  const [gross,net,reject]=values(150,efficiency,thermal) as number[];assert.equal(gross+reject,thermal);assert.equal(net+150,gross);
 }
});
