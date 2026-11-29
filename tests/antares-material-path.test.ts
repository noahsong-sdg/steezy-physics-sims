import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {MATERIAL_QUESTIONS,materialEvidencePassed,mountMaterialPath} from '../src/antares-material-path.js';

function fixture(){
 const values=[...new Set(MATERIAL_QUESTIONS.flatMap(q=>q.records.map(([id])=>id)))];
 const dom=new JSDOM(`<section><label for="transport-select">Compare completed records</label><select id="transport-select">${values.map(value=>`<option value="${value}">${value}</option>`).join('')}</select><button id="transport-reference-atoms">Recorded atoms</button><button id="transport-vacancy-atoms">Vacancy atoms</button></section>`);
 const document=dom.window.document,section=document.querySelector('section')!,select=document.querySelector('select')!;
 return {dom,document,section,select,path:mountMaterialPath(section,select)};
}

test('guided comparisons use existing records and retain the complete raw selector',()=>{
 const source=readFileSync(new URL('../src/antares-transport-ui.ts',import.meta.url),'utf8');
 const options=[...source.matchAll(/<option value="([^"]+)">/g)].map(match=>match[1]);
 for(const question of MATERIAL_QUESTIONS){
  assert.equal(question.records.length,2);assert.notEqual(question.records[0][0],question.records[1][0]);
  for(const [value] of question.records)assert.ok(options.includes(value),`${value} must remain an existing completed record`);
  assert.ok(question.limit.length>0);
 }
 const recordSelect=source.slice(source.indexOf('<select id="transport-select">'),source.indexOf('</select>'));
 assert.equal([...recordSelect.matchAll(/<option /g)].length,23);
});

test('guided controls route through the existing select change and respect an active load',()=>{
 const {document,select,path}=fixture(),changes:string[]=[];
 select.addEventListener('change',()=>changes.push(select.value));
 document.querySelector<HTMLButtonElement>('[data-material-question="defects"]')!.click();
 document.querySelector<HTMLButtonElement>('[data-material-record="l12vacancy1920"]')!.click();
 assert.deepEqual(changes,['l12vacancy1920']);assert.equal(select.value,'l12vacancy1920');
 assert.match(document.querySelector('#material-active-record')!.textContent!,/l12vacancy1920/);
 assert.equal(document.querySelector('[data-material-record="l12vacancy1920"]')!.getAttribute('aria-pressed'),'true');
 path.setLoading(true);
 assert.match(document.querySelector('#material-active-record')!.textContent!,/Loading/);
 const perfect=document.querySelector<HTMLButtonElement>('[data-material-record="l12final"]')!;
 assert.equal(perfect.disabled,true);perfect.click();assert.deepEqual(changes,['l12vacancy1920']);
 path.setLoading(false);perfect.click();assert.deepEqual(changes,['l12vacancy1920','l12final']);
 assert.equal(document.querySelector('[data-material-question="defects"]')!.getAttribute('aria-pressed'),'true');
});

test('evidence credit needs both a limited claim and a controlled follow-up and is revoked after a wrong answer',()=>{
 assert.equal(materialEvidencePassed('finite','controlled'),true);
 for(const pair of [['bulk','controlled'],['finite','blocks'],['','controlled'],['finite','']])assert.equal(materialEvidencePassed(...pair as [string,string]),false);
 const {dom,document}=fixture(),events:{id:string;passed:boolean}[]=[];
 document.addEventListener('antares-learning-check',event=>events.push((event as CustomEvent<{id:string;passed:boolean}>).detail));
 const claim=document.querySelector<HTMLSelectElement>('#material-claim')!,followup=document.querySelector<HTMLSelectElement>('#material-followup')!;
 const change=(select:HTMLSelectElement,value:string)=>{select.value=value;select.dispatchEvent(new dom.window.Event('change'));};
 change(claim,'finite');assert.equal(events.at(-1)!.passed,false);
 change(followup,'controlled');assert.deepEqual(events.at(-1),{id:'materials-evidence',passed:true});
 change(claim,'bulk');assert.equal(events.at(-1)!.passed,false);
 assert.match(document.querySelector('#material-evidence-feedback')!.textContent!,/do not establish a bulk defect effect/);
});

test('process steps distinguish snapshots, calculated estimates, and qualification limits',()=>{
 const {document}=fixture();let atomViews=0;
 document.querySelector('#transport-reference-atoms')!.addEventListener('click',()=>atomViews++);
 document.querySelector<HTMLButtonElement>('#material-process-inspect')!.click();assert.equal(atomViews,1);
 document.querySelector<HTMLButtonElement>('[data-material-step="3"]')!.click();
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/2A/);
 document.querySelector<HTMLButtonElement>('[data-material-step="4"]')!.click();
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/does not qualify bulk conductivity/);
 assert.equal(document.querySelectorAll('.material-process [aria-pressed="true"]').length,1);
});

test('the atom action names reference-only snapshots and opens the selected vacancy record',()=>{
 const {document,select,path}=fixture();let reference=0,vacancy=0;
 document.querySelector('#transport-reference-atoms')!.addEventListener('click',()=>reference++);
 document.querySelector('#transport-vacancy-atoms')!.addEventListener('click',()=>vacancy++);
 const action=document.querySelector<HTMLButtonElement>('#material-process-inspect')!;
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/not the selected record/);
 assert.equal(action.textContent,'View 480 ps reference atoms');action.click();
 assert.equal(reference,1);assert.equal(vacancy,0);
 document.querySelector<HTMLButtonElement>('[data-material-question="defects"]')!.click();
 document.querySelector<HTMLButtonElement>('[data-material-record="l12vacancy1920"]')!.click();
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/selected 1920 ps carbon-vacancy record/);
 assert.equal(action.textContent,'View selected record atoms');action.click();
 assert.equal(reference,1);assert.equal(vacancy,1);
 select.value='l12extended';path.setLoading(false);
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/selected 480 ps reference record/);action.click();
 assert.equal(reference,2);assert.equal(vacancy,1);
 document.querySelector<HTMLButtonElement>('[data-material-step="3"]')!.click();
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/half the reservoir power for each path/);
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/A is the cross-sectional area/);
 assert.match(document.querySelector('#material-process-reading')!.textContent!,/∇T is the interior temperature gradient/);
 assert.equal(action.textContent,'Examine this evidence');
});
