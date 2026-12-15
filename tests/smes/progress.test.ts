import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECK_INPUTS, emptySmesProgress, gradeLesson, lessonValue, loadSmesProgress, parseSmesProgress, saveSmesProgress } from '../../src/studies/smes/smes-progress.js';
test('saved pass flags are recomputed from changed-case model answers', () => {
  const raw = emptySmesProgress();
  raw.lessons.forEach((lesson, i) => { lesson.passed = true; lesson.answer = String(lessonValue(i, CHECK_INPUTS[i])); lesson.errorAnswer = 'second'; lesson.experimentRun = true; lesson.snapshot = CHECK_INPUTS[i]; });
  assert.ok(parseSmesProgress(raw).lessons.every(lesson => lesson.passed));
  raw.lessons[0].answer = '8';
  assert.equal(parseSmesProgress(raw).lessons[0].passed, false);
  assert.equal(gradeLesson(0, '', 'second'), false);
});
test('stale model revision retains notes while resetting checks and scenario', () => {
  const raw = { ...emptySmesProgress(), version: 0 };
  raw.lessons[0].notes = 'Keep this measurement idea'; raw.lessons[0].passed = true; raw.lessons[0].answer = '24';
  const loaded = parseSmesProgress(raw);
  assert.equal(loaded.lessons[0].notes, raw.lessons[0].notes);
  assert.equal(loaded.lessons[0].answer, ''); assert.equal(loaded.lessons[0].passed, false);
});
test('unavailable and malformed storage leaves a usable empty session', () => {
  const unavailable = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(loadSmesProgress(unavailable).lessons.length, 8);
  assert.equal(saveSmesProgress(emptySmesProgress(), unavailable), false);
  assert.equal(saveSmesProgress(emptySmesProgress(), null), false);
  assert.equal(loadSmesProgress({ getItem: () => '{' }).lesson, 0);
});
test('schema rejects invalid scenarios, snapshots and fabricated passed state', () => {
  const raw = emptySmesProgress();
  raw.scenario.fcHz = NaN; raw.scenario.sMin = 2; raw.lesson = 20;
  raw.lessons[0].snapshot = NaN; raw.lessons[0].experimentRun = true; raw.lessons[0].passed = true;
  const loaded = parseSmesProgress(raw);
  assert.equal(loaded.scenario.fcHz, .2); assert.equal(loaded.scenario.sMin, .59); assert.equal(loaded.lesson, 0);
  assert.equal(loaded.lessons[0].passed, false); assert.equal(loaded.lessons[0].snapshot, null);
});

test('session notes survive when storage access is denied', () => {
  const progress = emptySmesProgress(); progress.lessons[3].notes = 'Current floor changes voltage.';
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  saveSmesProgress(progress, blocked);
  assert.equal(loadSmesProgress(blocked).lessons[3].notes, progress.lessons[3].notes);
});

test('finite but unsupported experiment snapshots reset rather than reaching the model', () => {
  const progress = emptySmesProgress();
  for (const lesson of progress.lessons) { lesson.snapshot = -1; lesson.experimentRun = true; }
  assert.ok(parseSmesProgress(progress).lessons.every(lesson => lesson.snapshot === null && !lesson.experimentRun));
});

test('stale field values recover the selected architecture field boundary', () => {
  for (const [architectureId, fieldT] of [['nbti-solenoid', 5.5], ['ni-pancake', 25]] as const) {
    const raw = emptySmesProgress(); raw.scenario.architectureId = architectureId; raw.scenario.fieldT = 3;
    assert.equal(parseSmesProgress(raw).scenario.fieldT, fieldT);
  }
});

test('quota failure keeps session authority until successful recovery, then observes other tabs', () => {
 const fresh = emptySmesProgress(); fresh.lessons[0].notes = 'fresh'; fresh.scenario.fcHz = .3;
 fresh.lessons[0].experimentRun = true; fresh.lessons[0].snapshot = CHECK_INPUTS[0];
 fresh.lessons[0].answer = String(lessonValue(0, CHECK_INPUTS[0])); fresh.lessons[0].errorAnswer = 'second';
 let saved = JSON.stringify(emptySmesProgress());
 const storage = {getItem: () => saved, setItem: (_key: string, value: string) => {saved = value;}};
 assert.equal(saveSmesProgress(fresh, {setItem() {throw Error('quota');}}), false);
 assert.deepEqual(loadSmesProgress(storage), parseSmesProgress(fresh));
 assert.equal(saveSmesProgress(loadSmesProgress(storage), storage), true);
 const other = emptySmesProgress(); other.lessons[0].notes = 'other tab'; saved = JSON.stringify(other);
 assert.deepEqual(loadSmesProgress(storage), other);
});
