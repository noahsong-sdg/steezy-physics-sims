import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessonReaders,numberedTutorials,rotationReader,introReader} from '../../src/studies/marathon/course/lesson-catalog.js';
import {lessons,tutorialPractice,practiceDestination,COURSE_EDITION,restoreState} from '../../src/studies/marathon/course/marathon-course.js';

test('one catalog owns the existing seven reader routes and Markdown sources',()=>{
 assert.deepEqual(lessonReaders.map(reader=>reader.path),['/start.html','/guide.html','/tutorial-03.html','/tutorial-04.html','/tutorial-05.html','/tutorial-06.html','/tutorial-07.html']);
 assert.equal(new Set(lessonReaders.map(reader=>reader.path)).size,lessonReaders.length);
 assert.equal(new Set(lessonReaders.map(reader=>reader.number)).size,lessonReaders.length);
 assert.equal(introReader.markdownSource,null);
 assert.equal(rotationReader.markdownSource,'docs/UNDERSTANDING-MASS-SPINNER-02.md');
 for(const reader of lessonReaders){
  if(reader.markdownSource){
   const source=readFileSync(reader.markdownSource,'utf8');
   for(const topic of reader.topics)assert.ok(source.includes(topic.heading),`${reader.markdownSource}: ${topic.id}`);
  }
 }
 assert.deepEqual(numberedTutorials.map(reader=>reader.number),['03','04','05','06','07']);
});

test('each existing practice ID has exactly one reading and preserves its destination',()=>{
 const ids=lessonReaders.flatMap(reader=>reader.practiceIds);
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual([...ids].sort(),[...lessons.map(lesson=>lesson.id),'review'].sort());
 assert.deepEqual(tutorialPractice,lessonReaders.map(reader=>({path:reader.path,ids:reader.practiceIds})));
 for(const reader of lessonReaders)for(const id of reader.practiceIds)assert.equal(practiceDestination(id),`${reader.path}#practice-${id}`);
 assert.equal(practiceDestination('unknown-old-id'),'/start.html#practice-systems');
});

test('records saved before catalog migration retain answers and reject stale editions',()=>{
 const existing=JSON.stringify({edition:COURSE_EDITION,answers:{systems:{choice:0,value:'300'},heat:{choice:0,value:'20'}},notes:{architecture:'Keep this learner note.'}});
 const restored=restoreState(existing).state;
 assert.deepEqual(restored.answers,{systems:{choice:0,value:'300'},heat:{choice:0,value:'20'}});
 assert.equal(restored.notes.architecture,'Keep this learner note.');
 assert.deepEqual(restoreState(JSON.stringify({...JSON.parse(existing),edition:'retired-edition'})).state.answers,{});
});
