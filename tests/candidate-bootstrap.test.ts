import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {latestVerify, candidateArtifact, waitForCandidate, candidatePollLimit, candidatePollDelay} from '../scripts/wait-for-candidate.mjs';

const old = {id: 10, name: 'verify', run_attempt: 1, started_at: '2026-12-01T00:00:00Z', status: 'completed', conclusion: 'success'};
const current = {...old, id: 20, run_attempt: 2, started_at: '2026-12-02T00:00:00Z', status: 'in_progress', conclusion: null};
const stale = {id: 100, name: 'candidate-site', expired: false, created_at: '2026-12-01T00:00:01Z'};
const fresh = {...stale, id: 200, created_at: '2026-12-02T00:00:01Z'};

test('raw paginated jobs select the newest verify attempt, then job ID', () => {
  assert.equal(latestVerify([{jobs: [current, {...current, id: 25, run_attempt: 1}]}, {jobs: [old, {...current, id: 21}]}])?.id, 21);
  assert.equal(latestVerify([{jobs: [{...current, name: 'browser'}]}]), undefined);
});

test('raw paginated artifacts reject stale, expired and noncanonical entries', () => {
  assert.equal(candidateArtifact([{artifacts: [stale, {...fresh, id: 201, expired: true}]}, {artifacts: [fresh, {...fresh, id: 202, name: 'other'}]}], current)?.id, 200);
  assert.equal(candidateArtifact([{artifacts: [stale]}], current), undefined);
  assert.equal(candidateArtifact([{artifacts: [fresh]}], {...current, started_at: null}), undefined);
});

test('failed-jobs reruns reuse the latest successful producer across raw pages', () => {
  const producer = latestVerify([{jobs: [old]}, {jobs: [{...current, name: 'browser'}]}]);
  assert.equal(candidateArtifact([{artifacts: [stale]}], producer)?.id, 100);
});

test('bootstrap waits for publication and emits the exact admitted ID', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'candidate-bootstrap-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const output = join(dir, 'output'), requests:string[] = [];
  let polls = 0;
  const id = await waitForCandidate({repository: 'owner/repo', runId: '123', output, attempts: 3,
    readPages: endpoint => {
      requests.push(endpoint);
      return endpoint.includes('/jobs?') ? [{jobs: [old]}, {jobs: [current]}] : [{artifacts: [stale]}, {artifacts: polls ? [fresh] : []}];
    }, pause: async () => {polls++;},
  });
  assert.equal(id, 200); assert.equal(polls, 1);
  assert.equal(readFileSync(output, 'utf8'), 'artifact_id=200\n');
  assert.ok(requests.every(endpoint => endpoint.startsWith('repos/owner/repo/actions/runs/123/')));
  assert.ok(requests.some(endpoint => endpoint.includes('filter=all&per_page=100')));
});

for (const conclusion of ['failure', 'cancelled', 'timed_out', 'skipped']) test(`failed producer ${conclusion} rejects even an existing artifact`, async () => {
  let requests = 0;
  await assert.rejects(waitForCandidate({repository: 'owner/repo', runId: '123', output: '/unused', attempts: 1,
    readPages: () => {requests++; return [{jobs: [old]}, {jobs: [{...current, status: 'completed', conclusion}]}];},
    pause: async () => {throw new Error('must fail promptly');},
  }), /Candidate build ended without an artifact/);
  assert.equal(requests, 1);
});

test('queued verify blocks stale artifacts and waiting remains bounded', async () => {
  let requests = 0, pauses = 0;
  await assert.rejects(waitForCandidate({repository: 'owner/repo', runId: '123', output: '/unused', attempts: 2,
    readPages: () => {requests++; return [{jobs: [old, {...current, started_at: null, status: 'queued'}]}];},
    pause: async () => {pauses++;},
  }), /Timed out/);
  assert.equal(requests, 2); assert.equal(pauses, 2);
});

test('CLI uses raw paginated JSON without gh query filtering', () => {
  const source = readFileSync('scripts/wait-for-candidate.mjs', 'utf8');
  assert.match(source, /'--paginate', '--slurp'/); assert.doesNotMatch(source, /--jq/);
});

test('candidate backoff budgets normal single-page requests across all shards', () => {
  assert.equal(candidatePollLimit * 12 * 2, 840);
  assert.deepEqual(Array.from({length:8},(_,attempt)=>candidatePollDelay(attempt)),Array(8).fill(4000));
  assert.deepEqual([8,9,10,11,12].map(candidatePollDelay),[8000,16000,32000,60000,60000]);
  assert.ok(Array.from({length:candidatePollLimit},(_,attempt)=>candidatePollDelay(attempt)).reduce((a,b)=>a+b,0) >= 25*60*1000);
});
