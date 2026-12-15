import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {modelComponents} from '../../src/studies/marathon/reference/tutorial-insights.js';
import {fusionComponents} from '../../src/studies/marathon/view/component-catalog.js';
import {blanketComponents} from '../../src/studies/marathon/beam/blanket-reference.js';
const manifest=JSON.parse(readFileSync('web-assets/renders/manifest.json','utf8'));

test('every model has a real rendered resource and camera-projected, catalogued inspection points',()=>{
 for(const mode of Object.keys(manifest.assets)){
  const asset=manifest.assets[mode];assert.ok(asset,mode);
  assert.ok(existsSync('web-assets'+asset.image));assert.ok(existsSync('web-assets'+asset.png));
  const bytes=readFileSync('web-assets'+asset.png);assert.equal(bytes.readUInt32BE(16),1600);assert.equal(bytes.readUInt32BE(20),900);
  const records=mode==='blanket'?blanketComponents:mode==='beam-target'?fusionComponents:modelComponents(mode);
  assert.ok(asset.hotspots.length>=4);
  for(const pin of asset.hotspots){
   assert.ok(records.some(c=>c.id===pin.id),mode+': '+pin.id);
   assert.ok(pin.xPct>0&&pin.xPct<100&&pin.yPct>0&&pin.yPct<100);
  }
 }
});
