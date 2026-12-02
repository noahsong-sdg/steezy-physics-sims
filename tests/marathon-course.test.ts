import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  lessons,
  evidence,
  COURSE_EDITION,
  COURSE_KEY,
  restoreState,
  emptyState,
  calculationPass,
  lessonPass,
} from '../src/marathon-course.js';
import { setupMarathonCourse } from '../src/marathon-course-ui.js';

test('course covers the system and requires distinct evidence and model limits', () => {
  assert.equal(lessons.length, 10);
  assert.equal(new Set(lessons.map((l) => l.id)).size, 10);
  for (const l of lessons) {
    assert.ok(l.steps.length >= 3);
    assert.ok(l.limit);
    assert.ok(l.lab.steps.length >= 3);
    for (const key of l.sources) {
      assert.match(evidence[key].url, /^https:\/\//);
      assert.ok(evidence[key].supports);
      assert.ok(evidence[key].limit);
    }
  }
  assert.equal(lessons.find((l) => l.id === 'beam')!.calculation.answer, 0.003 * 200000);
  assert.equal(lessons.find((l) => l.id === 'heat')!.calculation.answer, (200000 * 0.002) / 20);
  assert.equal(lessons.find((l) => l.id === 'activation')!.calculation.answer, 80 / 2 ** 3);
});

test('evidence practice separates historical failures and activation data applicability', () => {
  assert.match(lessons.find((l) => l.id === 'evidence')!.example, /historical failures/);
  const activation = lessons.find((l) => l.id === 'activation')!;
  assert.ok(activation.sources.includes('endf'));
  assert.equal(activation.lab.href, '/tutorial-07.html#activation-data-closure');
  assert.match(activation.lab.steps.join(' '), /source and geometry/);
});

test('stale progress cannot award completion and invalid numeric answers cannot pass', () => {
  assert.equal(
    restoreState(
      JSON.stringify({ edition: 'old', answers: { systems: { choice: 0, value: '300' } } }),
    ).state.answers.systems,
    undefined,
  );
  assert.match(restoreState('{').message, /unreadable/);
  const l = lessons[0];
  for (const value of ['', ' ', 'NaN', 'Infinity', '2990'])
    assert.equal(calculationPass(l, value), false);
  const state = emptyState();
  state.answers[l.id] = { choice: 1, value: '300' };
  assert.equal(lessonPass(l, state), false);
  state.answers[l.id].choice = 0;
  assert.equal(lessonPass(l, state), true);
  const restored = restoreState(
    JSON.stringify({
      edition: COURSE_EDITION,
      answers: { systems: { choice: 99, value: 300 }, obsolete: { choice: 0, value: '1' } },
      notes: { claim: '<script>text</script>' },
    }),
  ).state;
  assert.deepEqual(restored.answers, { systems: {} });
  assert.equal(restored.notes.claim, '<script>text</script>');
});

test('learner predicts, calculates, revisits, exports progress state and writes an ungraded review', () => {
  const dom = new JSDOM('<main></main>', { url: 'https://example.org/marathon-course.html' });
  const d = dom.window.document;
  const course = setupMarathonCourse(d.querySelector('main')!);
  const form = d.querySelector('form')!;
  assert.equal(form.querySelector('[role=status]')!.textContent, '');
  (form.querySelector('input[value="0"]') as HTMLInputElement).checked = true;
  (d.querySelector('#course-number') as HTMLInputElement).value = '300';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.match(d.querySelector('main')!.textContent!, /1 of 10 tutorial checks passed/);
  assert.match(form.textContent!, /Calculation passed/);
  const saved = dom.window.localStorage.getItem(COURSE_KEY)!;
  assert.equal(lessonPass(lessons[0], restoreState(saved).state), true);
  dom.window.location.hash = 'review';
  dom.window.dispatchEvent(new dom.window.HashChangeEvent('hashchange'));
  const notes = d.querySelector('textarea')!;
  notes.value = '<b>My test</b>';
  notes.dispatchEvent(new dom.window.Event('input'));
  assert.equal(course.getState().notes.architecture, '<b>My test</b>');
  assert.equal(d.querySelector('b'), null);
  assert.match(d.querySelector('article')!.textContent!, /need human review/);
  dom.window.close();
});

test('unavailable browser storage keeps the course usable and reports its session limit', () => {
  const dom = new JSDOM('<main></main>', { url: 'https://example.org/marathon-course.html' });
  Object.defineProperty(dom.window, 'localStorage', {
    get() {
      throw new Error('blocked');
    },
  });
  const host = dom.window.document.querySelector('main')!;
  setupMarathonCourse(host);
  assert.match(host.textContent!, /storage is unavailable/);
  assert.ok(host.querySelector('form'));
  dom.window.close();
});

test('embedded practice preserves saved course answers and keeps tutorial navigation separate', async () => {
  const { tutorialPractice, practiceDestination } = await import('../src/marathon-course.js');
  const ids = tutorialPractice.flatMap((t) => t.ids);
  assert.equal(new Set(ids).size, 11);
  for (const l of lessons) assert.equal(ids.filter((id) => id === l.id).length, 1);
  assert.equal(practiceDestination('heat'), '/tutorial-03.html#practice-heat');
  assert.equal(practiceDestination('review'), '/tutorial-06.html#practice-review');
  const dom = new JSDOM('<main></main>', { url: 'https://example.org/guide.html#rotation' });
  const state = emptyState();
  state.answers.systems = { choice: 0, value: '300' };
  dom.window.localStorage.setItem(COURSE_KEY, JSON.stringify(state));
  const host = dom.window.document.querySelector('main')!;
  setupMarathonCourse(host, { ids: ['rotation', 'drive'], embedded: true });
  assert.equal(host.querySelector('h1'), null);
  assert.match(host.textContent!, /1 of 10 tutorial checks passed/);
  const next = [...host.querySelectorAll('a')].find(
    (a) => a.textContent === 'Next: Explain the drive and its losses',
  )!;
  next.click();
  assert.equal(dom.window.location.hash, '#rotation');
  assert.match(host.querySelector('article')!.textContent!, /Collisions transfer angular momentum/);
  assert.equal(host.querySelector('a[href="#practice-review"]'), null);
  dom.window.close();
});

test('saved course records validate unknown fields without accepting stale completion', () => {
  for (const raw of [
    'null',
    '42',
    '[]',
    JSON.stringify({ edition: 'old', answers: { systems: { choice: 0, value: '300' } } }),
  ]) {
    const restored = restoreState(raw);
    assert.deepEqual(restored.state, emptyState());
    assert.match(restored.message, /unreadable/);
  }
  for (const answers of [
    null,
    42,
    [],
    { systems: true },
    { systems: 'bad' },
    { systems: { choice: '0', value: 300 } },
  ]) {
    const restored = restoreState(
      JSON.stringify({ edition: COURSE_EDITION, answers, notes: { claim: 42 } }),
    ).state;
    assert.equal(lessonPass(lessons[0], restored), false);
    assert.deepEqual(restored.notes, {});
  }
  const restored = restoreState(
    JSON.stringify({
      edition: COURSE_EDITION,
      answers: { systems: { choice: 0, value: '300' } },
      notes: { claim: 'x'.repeat(11000) },
    }),
  ).state;
  assert.equal(lessonPass(lessons[0], restored), true);
  assert.equal(restored.notes.claim.length, 10000);
});
