import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons,evidence,COURSE_EDITION,restoreState,emptyState,calculationPass,lessonPass,tutorialPractice,practiceDestination} from '../../src/studies/marathon/course/marathon-course.js';


test('course covers the system and requires distinct evidence and model limits',()=>{
 assert.equal(lessons.length,10);assert.equal(new Set(lessons.map(l=>l.id)).size,10);
 for(const l of lessons){assert.ok(l.steps.length>=3);assert.ok(l.limit);assert.ok(l.lab.steps.length>=3);
  for(const key of l.sources){assert.match(evidence[key].url,/^https:\/\//);assert.ok(evidence[key].supports);assert.ok(evidence[key].limit);}
 }
 assert.equal(lessons.find(l=>l.id==='beam')!.calculation.answer,.003*200000);
 assert.equal(lessons.find(l=>l.id==='heat')!.calculation.answer,200000*.002/20);
 assert.equal(lessons.find(l=>l.id==='activation')!.calculation.answer,80/2**3);
 const activation=lessons.find(lesson=>lesson.id==='activation')!;
 assert.ok(activation.sources.includes('endf'));
 assert.equal(activation.lab.href,'/tutorial-07.html#activation-data-closure');
});

test('stale progress cannot award completion and invalid numeric answers cannot pass',()=>{
 assert.equal(restoreState(JSON.stringify({edition:'old',answers:{systems:{choice:0,value:'300'}}})).state.answers.systems,undefined);
 assert.match(restoreState('{').message,/unreadable/);
 const l=lessons[0];for(const value of ['', ' ', 'NaN', 'Infinity', '2990'])assert.equal(calculationPass(l,value),false);
 const state=emptyState();state.answers[l.id]={choice:1,value:'300'};assert.equal(lessonPass(l,state),false);
 state.answers[l.id].choice=0;assert.equal(lessonPass(l,state),true);
 const restored=restoreState(JSON.stringify({edition:COURSE_EDITION,answers:{systems:{choice:99,value:300},obsolete:{choice:0,value:'1'}},notes:{claim:'<script>text</script>'}})).state;
 assert.deepEqual(restored.answers,{systems:{}});assert.equal(restored.notes.claim,'<script>text</script>');
});
test('tutorial practice maps every course lesson once to its stable reader destination',()=>{
 const ids=tutorialPractice.flatMap(tutorial=>tutorial.ids);
 assert.equal(new Set(ids).size,11);
 for(const lesson of lessons)assert.equal(ids.filter(id=>id===lesson.id).length,1);
 assert.equal(practiceDestination('heat'),'/tutorial-03.html#practice-heat');
 assert.equal(practiceDestination('review'),'/tutorial-06.html#practice-review');
});


 test('saved course records validate unknown fields without accepting stale completion',()=>{
 for(const raw of ['null','42','[]',JSON.stringify({edition:'old',answers:{systems:{choice:0,value:'300'}}})]){
  const restored=restoreState(raw);assert.deepEqual(restored.state,emptyState());assert.match(restored.message,/unreadable/);
 }
 for(const answers of [null,42,[],{systems:true},{systems:'bad'},{systems:{choice:'0',value:300}}]){
  const restored=restoreState(JSON.stringify({edition:COURSE_EDITION,answers,notes:{claim:42}})).state;
  assert.equal(lessonPass(lessons[0],restored),false);assert.deepEqual(restored.notes,{});
 }
 const restored=restoreState(JSON.stringify({edition:COURSE_EDITION,answers:{systems:{choice:0,value:'300'}},notes:{claim:'x'.repeat(11000)}})).state;
 assert.equal(lessonPass(lessons[0],restored),true);assert.equal(restored.notes.claim.length,10000);
});
