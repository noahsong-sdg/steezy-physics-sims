import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {blockStudy,graduateTransportStudy,graduateTransportTheory} from '../src/apps/antares/antares-graduate-study.js';
import {derivationMarkup} from '../src/apps/antares/antares-derivations.js';
test('block averaging preserves the mean and exposes correlated groups',()=>{
 const values=[1,1,1,1,3,3,3,3,1,1,1,1,3,3,3,3];
 const frames=blockStudy(values,1),blocks=blockStudy(values,4);
 assert.equal(frames.mean,2);assert.equal(blocks.mean,2);
 assert.equal(blocks.means.length,4);assert.ok(blocks.standardError>frames.standardError);
 assert.equal(blockStudy([2,2,2,2],1).standardError,0);
 for(const [v,w] of [[values,3],[values,8],[[1,2,NaN,4],1],[[],1]] as const)assert.throws(()=>blockStudy(v,w));
});
test('the study retains evidence boundaries and every new equation opens',()=>{
 const html=graduateTransportTheory()+graduateTransportStudy();
 const doc=new JSDOM(html).window.document;
 for(const b of doc.querySelectorAll<HTMLElement>('[data-antares-derivation]'))assert.match(derivationMarkup(b.dataset.antaresDerivation!),/math/);
 assert.match(html,/assumed series/);assert.match(html,/not uncertainty for the selected MD record/);
 assert.match(html,/independent reviewer/);assert.match(html,/no range is qualified/);
});
