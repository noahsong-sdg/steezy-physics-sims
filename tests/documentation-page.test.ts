import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';



test('retired reader URLs redirect to relevant retained content, including extensionless shared URLs',()=>{
 const rules=readFileSync('web-assets/_redirects','utf8').split('\n').filter(line=>line&&!line.startsWith('#')).map(line=>line.split(/\s+/));
 const targets={controls:'/start.html#current',transport:'/guide.html#collection',thermal:'/tutorial-03.html#flow',beam:'/?level=2&try=beamSource',collection:'/tutorial-04.html#sample',evidence:'/tutorial-06.html#questions'};
 assert.equal(rules.length,12);assert.equal(new Set(rules.map(rule=>rule[0])).size,rules.length);
 for(const [name,target]of Object.entries(targets))for(const suffix of ['.html',''])assert.deepEqual(rules.find(rule=>rule[0]===`/learn-${name}${suffix}`),[`/learn-${name}${suffix}`,target,'301']);
});
