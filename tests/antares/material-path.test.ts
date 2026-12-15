import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {MATERIAL_QUESTIONS,materialEvidencePassed} from '../../src/studies/antares/antares-material-path.js';

test('curated investigations reference only shipped matched transport records',()=>{
 const records:Record<string,string>={l12extended:'antares-sic-transport-l12-480ps.json',l12final:'antares-sic-transport-l12-1920ps.json',l12vacancy1920:'antares-sic-transport-l12-carbon-vacancy-1920ps.json'};
 for(const question of MATERIAL_QUESTIONS)for(const [id]of question.records){
  assert.ok(Object.hasOwn(records,id));
  assert.ok(existsSync(new URL(`../../web-assets/data/${records[id]}`,import.meta.url)));
 }
});

test('evidence credit requires a finite-cell claim and controlled follow-up',()=>{
 assert.equal(materialEvidencePassed('finite','controlled'),true);
 for(const [claim,followup]of [['bulk','controlled'],['finite','blocks'],['','controlled'],['finite','']])assert.equal(materialEvidencePassed(claim,followup),false);
});
