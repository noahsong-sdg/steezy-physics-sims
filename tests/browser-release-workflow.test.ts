import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {dirname,relative,resolve} from 'node:path';
import ts from 'typescript';

const workflow=readFileSync('.github/workflows/verify.yml','utf8');
const jobs=Object.fromEntries([...workflow.matchAll(/^  ([\w-]+):\n([\s\S]*?)(?=^  [\w-]+:\n|$(?![\s\S]))/gm)]
 .map(([,name,body])=>[name,body]));

test('browser checkout includes its runtime imports without copying research results',()=>{
 const checkout=jobs.browser.split('      - uses: actions/download-artifact@')[0];
 const sparse=/          sparse-checkout: \|\n((?:            [^\n]+\n)+)/.exec(checkout)?.[1].trim().split(/\n\s*/);
 assert.deepEqual(sparse,['ci','e2e','scripts','scientific/rust-particles','src']);
 assert.doesNotMatch(checkout,/sparse-checkout-cone-mode: false/,'cone mode retains root package and configuration files');
 const included=(path:string)=>!path.includes('/')||sparse!.some(directory=>path===directory||path.startsWith(`${directory}/`));
 assert.equal(included('scientific/results.json'),false);
 assert.ok(included('scientific/rust-particles/browser/mass_particles.wasm'));
 assert.ok(included('scientific/rust-particles/src/random.rs'));
 assert.equal(included('scientific/reactor-engineering/results.json'),false);assert.equal(included('web-assets/models/centrifuge-assembly.glb'),false);
 const visited=new Set<string>();
 function inspect(path:string){
  if(visited.has(path))return;visited.add(path);
  assert.ok(included(path),`Browser checkout must include ${path}`);
  const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true);
  for(const statement of source.statements){
   if(!ts.isImportDeclaration(statement)||statement.importClause?.isTypeOnly||!ts.isStringLiteral(statement.moduleSpecifier))continue;
   const specifier=statement.moduleSpecifier.text;if(!specifier.startsWith('.'))continue;
   const imported=relative(process.cwd(),resolve(dirname(path),specifier));
   const resolved=[imported,imported.replace(/\.js$/,'.ts')].find(candidate=>existsSync(candidate));
   assert.ok(resolved,`Missing imported file ${imported}`);inspect(resolved);
  }
 }
 for(const path of ['vite.config.mjs','scripts/release-manifest.ts',...readdirSync('e2e').filter(name=>name.endsWith('.spec.ts')).map(name=>`e2e/${name}`)])inspect(path);
 for(const path of ['package.json','package-lock.json','playwright.config.ts','ci/Dockerfile.browser'])assert.ok(included(path),path);
 assert.ok(visited.has('src/apps/marathon/course/equation-derivations.ts'));assert.ok(visited.has('scripts/worker-identity-plugin.mjs'));
});

test('isolated browser projects retain all tests and independent evidence within existing limits',()=>{
 const browser=jobs.browser;
 const config=readFileSync('playwright.config.ts','utf8');
 assert.match(config,/workers:2,fullyParallel:true,retries:0/,'use measured bounded concurrency without retries');
 assert.ok(browser);
 assert.match(browser,/key: \$\{\{ runner.os \}\}-\$\{\{ runner.arch \}\}-browser-tools-\$\{\{ hashFiles\('ci\/Dockerfile.browser', 'package.json', 'package-lock.json'\) \}\}/);
 assert.doesNotMatch(browser,/restore-keys:/,'browser images must match the complete locked toolchain');
 assert.match(browser,/docker image load -i \.tools\/ci\/browser-image\.tar/);
 assert.match(browser,/docker image save mass-spinner-browser -o \.tools\/ci\/browser-image\.tar/);
 assert.doesNotMatch(browser,/^    needs:/m,'bootstrap must overlap the candidate build');
 assert.match(browser,/run: node scripts\/wait-for-candidate\.mjs/);
 assert.ok(browser.indexOf('Prepare the locked headless browser')<browser.indexOf('Wait for this run'));
 assert.ok(browser.indexOf('Wait for this run')<browser.indexOf('artifact-ids:'));
 assert.match(browser,/GH_TOKEN: \$\{\{ github.token \}\}/);
 assert.match(browser,/^    timeout-minutes: 25$/m);
 assert.match(browser,/^      fail-fast: false$/m,'one failed layout must not cancel the other layout');
 const configured=[...config.matchAll(/\{name:'([^']+)',(?:testIgnore:\[[^\]]+\],)?use:/g)].map(match=>match[1]);
 assert.deepEqual(configured,['desktop','phone']);
 const shards=/^        shard: \[([^\]]+)\]$/m.exec(browser)?.[1].split(',').map(Number);
 assert.deepEqual(shards,Array.from({length:12},(_,i)=>i+1));
 assert.match(browser,/PLAYWRIGHT_SHARD: \$\{\{ matrix.shard \}\}/);
 assert.match(browser,/-e PLAYWRIGHT_SHARD mass-spinner-browser/);
 assert.match(browser,/node scripts\/browser-partitions\.mjs 12 "\$PLAYWRIGHT_SHARD"/);
 assert.match(browser,/--network none --memory 4g --cpus 4/);
 const commands=browser.split('mass-spinner-browser sh -eu -c')[1].split("\n          '")[0];
 const before=commands.indexOf('npm run release:verify'),tests=commands.indexOf('npm run test:browser -- --test-list=browser-plan/selected-tests.txt || status=$?');
 const gate=commands.indexOf('test "$status" -eq 0'),after=commands.lastIndexOf('npm run release:verify');
 assert.ok(before>=0&&before<tests&&tests<gate&&gate<after,'digest verification must surround successful browser tests');
 assert.doesNotMatch(commands,/--(?:grep|retries|timeout|pass-with-no-tests|workers)\b|--project=(?:desktop|phone)\b/);
 assert.doesNotMatch(commands,/--shard=|--project=/,'the complete inventory planner owns assignment');
 assert.match(commands,/node scripts\/browser-partitions\.mjs 12/);
 assert.doesNotMatch(browser,/continue-on-error:/);
 assert.match(browser,/if: always\(\)/);
 assert.match(browser,/name: browser-evidence-\$\{\{ matrix.shard \}\}/);
 assert.match(browser,/playwright-report\/[\s\S]*test-results\//);
 assert.doesNotMatch(browser,/name: verified-site/);
});

test('deployment artifact is admitted only after both browser projects and source checks pass',()=>{
 const qualify=jobs.qualify;
 assert.ok(qualify);
 assert.match(qualify,/^    needs: \[verify, unit, browser\]$/m);
 assert.doesNotMatch(qualify,/^    if:|continue-on-error:|if: always\(\)/m,'artifact admission must retain the default all-needs-success gate');
 const candidate=qualify.indexOf('artifact-ids: ${{ needs.verify.outputs.candidate_artifact_id }}'),download=qualify.indexOf('actions/download-artifact@');
 const upload=qualify.indexOf('actions/upload-artifact@'),verified=qualify.indexOf('name: verified-site');
 assert.ok(download>=0&&download<candidate&&candidate<upload&&upload<verified);
 assert.equal([...qualify.matchAll(/path: release\//g)].length,2,'publish the original immutable candidate without a rebuild');
 assert.doesNotMatch(qualify,/\brun:|overwrite:|merge-multiple:/);
 assert.match(qualify,/if-no-files-found: error/);
 assert.deepEqual(Object.keys(jobs).filter(name=>/name: verified-site/.test(jobs[name])),['qualify']);
 const deploy=readFileSync('.github/workflows/deploy.yml','utf8');
 assert.match(deploy,/\.path == "\.github\/workflows\/verify.yml" and \.conclusion == "success"/);
 assert.match(deploy,/name: verified-site\n          path: release\/\n          run-id: \$\{\{ inputs.verify_run_id \}\}/);
});

test('unit partitions overlap the build but remain required for artifact admission',()=>{
 const unit=jobs.unit;
 assert.ok(unit);assert.doesNotMatch(unit,/^    needs:/m);
 assert.match(unit,/shard: \[1, 2, 3, 4\]/);
 assert.match(unit,/UNIT_SHARD: \$\{\{ matrix.shard \}\}/);
 assert.match(unit,/node scripts\/unit-partitions\.mjs 4 "\$UNIT_SHARD"/);
 assert.match(unit,/--network none --memory 2g --cpus 4/);
 assert.match(unit,/fail-fast: false/);
 assert.match(unit,/--env NODE_COMPILE_CACHE=\/tmp\/node-compile-cache/);
 assert.doesNotMatch(unit,/--test-isolation=none|--experimental-test-isolation=none/);
 assert.doesNotMatch(unit,/continue-on-error:|--test-name-pattern|--test-skip-pattern|sparse-checkout:/);
 assert.doesNotMatch(jobs.verify,/tests\/\*\.test\.ts/,'the candidate build must not wait for the full unit suite');
 assert.match(jobs.verify,/node --import tsx --test tests\/fuel-equilibrium\.test\.ts[\s\S]*npm run build[\s\S]*cp output\/equilibrium-qualification\.json/,'regenerate the numerical receipt before sealing the candidate');
 for(const check of ['npm run typecheck','npm run lint','python3 -m unittest','npm run build'])assert.ok(jobs.verify.includes(check),check);
 assert.doesNotMatch(jobs.verify,/typecheck:(?:infrastructure|tests)|scientific\/electron-applicability|test_argon_reference_export|test_dev_snapshot/,'the gate must use maintained commands and Python sources');
 assert.match(jobs.qualify,/^    needs: \[verify, unit, browser\]$/m);
});


test('browser runners build only the pinned headless runtime and locked dependencies',()=>{
 assert.equal(jobs['browser-tools'],undefined,'large image artifacts must not precede browser execution');
 assert.match(jobs.browser,/docker build -t mass-spinner-browser -f ci\/Dockerfile.browser/);
 assert.doesNotMatch(jobs.browser,/zstd|npm ci|npm install|run-id:/);
 assert.match(jobs.browser,/ln -s \/opt\/browser-deps\/node_modules node_modules/);
 const image=readFileSync('ci/Dockerfile.browser','utf8');
 assert.match(image,/bookworm-slim@sha256:[a-f0-9]{64}/);
 assert.match(image,/playwright install --with-deps --only-shell chromium/);
 assert.match(image,/COPY package.json package-lock.json \.\//);
 assert.match(image,/RUN npm ci --ignore-scripts --no-audit --no-fund/);
 assert.doesNotMatch(image,/npm exec|--package=/,'use only the lockfile Playwright installation');
 assert.equal([...image.matchAll(/npm ci/g)].length,1);
 const install=image.indexOf('RUN npm ci'),browser=image.indexOf('./node_modules/.bin/playwright install');
 assert.ok(install>=0&&browser>install,'install the locked browser tool before downloading its matching browser');
});

test('candidate checkout retains the full scientific source required by the current Rust build',()=>{
 assert.doesNotMatch(jobs.verify,/sparse-checkout:/);
 assert.match(jobs.browser,/scientific\/rust-particles/);
});

test('source dependency cache matches the pinned runtime and exact lock without archiving the base image',()=>{
 const image=readFileSync('ci/Dockerfile','utf8');
 assert.match(image,/^FROM node:26\.13\.1-bookworm@sha256:[a-f0-9]{64}\n$/);
 assert.match(jobs.verify,/python3 -m unittest/);
 for(const job of [jobs.verify,jobs.unit]){
  assert.match(job,/source-dependencies-\$\{\{ hashFiles\('ci\/Dockerfile', 'package.json', 'package-lock.json'\) \}\}/);
  assert.doesNotMatch(job.split('Prepare isolated tools')[0],/restore-keys:/);
  assert.match(job,/tar -xf \.tools\/ci\/source-dependencies.tar/);
  assert.match(job,/tar -cf \.tools\/ci\/source-dependencies.tar node_modules/);
  assert.match(job,/docker pull "\$image"/);
  assert.match(job,/mass-spinner-check npm ci --ignore-scripts --no-audit --no-fund/);
  assert.doesNotMatch(job,/docker (?:build|image load|image save)/);
 }
});


test('PR branches verify once while main retains post-merge qualification',()=>{
 for(const path of ['.github/workflows/verify.yml','.github/workflows/kernels.yml']){
  const source=readFileSync(path,'utf8');
  assert.match(source,/^  push:\n    branches: \[main\]/m);
  assert.match(source,/^  pull_request:/m);
  const pullRequest=source.split('  pull_request:')[1].split('permissions:')[0];
  assert.doesNotMatch(pullRequest,/branches:/,'all PR targets retain verification');
 }
});

test('viewport-independent worker, release, URL and reference checks run once',()=>{
 const config=readFileSync('playwright.config.ts','utf8');
 const exclusions=[...config.matchAll(/testIgnore:\[([^\]]+)\]/g)];
 assert.equal(exclusions.length,1);
 assert.equal(exclusions[0][1],"'**/rust-particles.spec.ts','**/release-lifecycle.spec.ts','**/documentation-library.spec.ts','**/salamander-reference.spec.ts'");
 assert.match(config,/name:'phone',testIgnore:/);
 assert.match(config,/name:'desktop',use:/);
});


test('optional camera diagnostics retain the pinned tools without qualifying releases',()=>{
 const camera=jobs.camera;
 assert.ok(camera);
 assert.match(workflow,/workflow_dispatch:/);
 assert.match(camera,/inputs\.candidate_run_id != ''/);
 assert.match(camera,/npm run test:browser -- e2e\/reactor-camera\.spec\.ts/);
 assert.match(camera,/ln -s \/opt\/browser-deps\/node_modules node_modules/);
 assert.doesNotMatch(camera,/npm ci|npm install|name: verified-site/);
});

test('compiler graph reuse is lockfile scoped and both parallel source checks remain required',()=>{
 const candidate=jobs.verify;
 assert.match(candidate,/path: \.tools\/typecheck/);
 assert.match(candidate,/hashFiles\('package-lock\.json', 'tsconfig\*\.json'\)/);
 assert.match(candidate,/npm run typecheck & typecheck_pid=\$![\s\S]*npm run lint[\s\S]*wait "\$typecheck_pid"/);
 const scripts=JSON.parse(readFileSync('package.json','utf8')).scripts;
 for(const name of ['app','tooling','boundaries'])assert.ok(Object.values(scripts).some(command=>String(command).includes(`--incremental --tsBuildInfoFile .tools/typecheck/${name}.tsbuildinfo`)));
 assert.doesNotMatch(candidate,/--cache|continue-on-error:/,'typed lint must still examine unchanged callers after type dependencies change');
 assert.ok(candidate.indexOf('name: candidate-site')<candidate.indexOf('Check source offline'),'browser checks may overlap required source checks');
 assert.ok(candidate.indexOf('npm run release:verify')<candidate.indexOf('name: candidate-site'),'only sealed and verified bytes may start browser tests');
});


test('phone layout tests avoid overdraw while both renderers retain high-DPI coverage',()=>{
 const config=readFileSync('playwright.config.ts','utf8');
 assert.match(config,/devices\['iPhone 13'\],deviceScaleFactor:1/);
 for(const path of ['e2e/antares-rendering.spec.ts','e2e/reactor-camera.spec.ts']){
  const source=readFileSync(path,'utf8');
  assert.match(source,/deviceScaleFactor:async\(\{\},use,info\)=>\{await use\(info.project.name==='phone'\?2:1\)/);
  assert.match(source,/deviceScaleFactor!\)/,'verify the actual drawing buffer at the selected resolution');
 }
});


test('bootstrap and qualification consume the admitted immutable artifact IDs',()=>{
 assert.match(jobs.verify,/candidate_artifact_id: \$\{\{ steps.candidate.outputs.artifact-id \}\}/);
 assert.match(jobs.browser,/artifact-ids: \$\{\{ steps.candidate.outputs.artifact_id \}\}/);
 assert.match(jobs.qualify,/artifact-ids: \$\{\{ needs.verify.outputs.candidate_artifact_id \}\}/);
});

test('dependency audit overlaps browsers but remains required before source admission',()=>{
 const source=jobs.verify;
 const upload=source.indexOf('Save candidate site'),audit=source.indexOf('npm audit --json'),check=source.indexOf('scripts/check-dependencies.ts');
 assert.ok(upload>=0&&upload<audit&&audit<check);
 assert.doesNotMatch(source,/continue-on-error:/);
});

test('optional playback measurements retain their original CPU and memory contract',()=>{
 assert.match(jobs.profile,/--network none --memory 1g --cpus 1/);
});
