import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';



test('retired reader URLs redirect to relevant retained content, including extensionless shared URLs',()=>{
 const rules=readFileSync('web-assets/_redirects','utf8').split('\n').filter(line=>line&&!line.startsWith('#')).map(line=>line.split(/\s+/));
 const targets={controls:'/start.html#current',transport:'/guide.html#collection',thermal:'/tutorial-03.html#flow',beam:'/?level=2&try=beamSource',collection:'/tutorial-04.html#sample',evidence:'/tutorial-06.html#questions'};
 assert.equal(rules.length,12);assert.equal(new Set(rules.map(rule=>rule[0])).size,rules.length);
 for(const [name,target]of Object.entries(targets))for(const suffix of ['.html',''])assert.deepEqual(rules.find(rule=>rule[0]===`/learn-${name}${suffix}`),[`/learn-${name}${suffix}`,target,'301']);
});

// Public build instructions must not depend on a private notebook checkout.
test('README links and verification commands resolve within the public checkout',()=>{
 const readme=readFileSync('README.md','utf8');
 const root=process.cwd();
 const links=[...readme.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(match=>match[1]!);
 for(const link of links){
  if(/^[a-z]+:/i.test(link)||link.startsWith('#'))continue;
  const path=resolve(root,link.split('#')[0]!);
  assert.ok(path.startsWith(root+'/'),`link escapes public checkout: ${link}`);
  assert.ok(existsSync(path),`missing public README link: ${link}`);
 }
 const python=readme.match(/python3 -m unittest discover -s tests -p (\S+)/);
 assert.ok(python,'README must identify an actual Python test module');
 assert.ok(existsSync(resolve('tests',python[1]!)), 'Python discovery pattern must name an existing test module');
 assert.ok(readFileSync(resolve('tests',python[1]!), 'utf8').includes('def test_'), 'Python module must contain tests');
 for(const match of readme.matchAll(/(?:python3?|node(?: --import tsx)?) (scripts\/[^\s`]+)/g)){
  assert.ok(existsSync(match[1]!),`missing public command: ${match[1]}`);
 }
});
