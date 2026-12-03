import {execFileSync} from 'node:child_process';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

/** @typedef {{id:number, name:string, run_attempt?:number, started_at?:string|null, status:string, conclusion?:string|null}} Job */
/** @typedef {{id:number, name:string, expired:boolean, created_at:string}} Artifact */

// Rerunning only failed jobs may reuse an earlier successful verify job.
/** @param {{jobs?:Job[]}[]} pages */
export function latestVerify(pages) {
  return pages.flatMap(page => page.jobs ?? []).filter(job => job.name === 'verify')
    .sort((a, b) => (b.run_attempt ?? 0) - (a.run_attempt ?? 0) || b.id - a.id)[0];
}

/** @param {{artifacts?:Artifact[]}[]} pages @param {Job|undefined} producer */
export function candidateArtifact(pages, producer) {
  const started = producer?.started_at;
  if (!started) return undefined;
  return pages.flatMap(page => page.artifacts ?? []).filter(artifact =>
    artifact.name === 'candidate-site' && artifact.expired === false &&
    artifact.created_at >= started)
    .sort((a, b) => b.id - a.id)[0];
}

// Twelve shards share a 1,000-request repository quota. At most thirty-five
// two-endpoint polls use 840 requests; pagination after many reruns costs more.
// Poll promptly during normal builds, then back off for unusually long waits.
export const candidatePollLimit = 35;
/** @param {number} attempt */
export const candidatePollDelay = attempt => Math.min(4000 * 2 ** Math.max(0, attempt - 7), 60000);

/** @param {{repository:string|undefined, runId:string|undefined, output:string|undefined, readPages:(endpoint:string)=>Array<{jobs?:Job[],artifacts?:Artifact[]}>, pause:(attempt:number)=>Promise<void>, attempts?:number}} options */
export async function waitForCandidate({repository, runId, output, readPages, pause, attempts = candidatePollLimit}) {
  if (!repository || !runId || !output) throw new Error('GITHUB_REPOSITORY, GITHUB_RUN_ID and GITHUB_OUTPUT are required.');
  const base = `repos/${repository}/actions/runs/${runId}`;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const producer = latestVerify(readPages(`${base}/jobs?filter=all&per_page=100`));
    if (producer?.status === 'completed' && producer.conclusion !== 'success') {
      throw new Error(`Candidate build ended without an artifact: ${producer.conclusion}`);
    }
    if (producer?.started_at) {
      const artifact = candidateArtifact(readPages(`${base}/artifacts?per_page=100`), producer);
      if (artifact) {
        appendFileSync(output, `artifact_id=${artifact.id}\n`);
        return artifact.id;
      }
    }
    await pause(attempt);
  }
  throw new Error('Timed out waiting for this run’s candidate artifact.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await waitForCandidate({
      repository: process.env.GITHUB_REPOSITORY, runId: process.env.GITHUB_RUN_ID, output: process.env.GITHUB_OUTPUT,
      readPages: endpoint => JSON.parse(execFileSync('gh', ['api', endpoint, '--paginate', '--slurp'], {encoding: 'utf8'})),
      pause: attempt => new Promise(resolve => setTimeout(resolve, candidatePollDelay(attempt))),
    });
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
