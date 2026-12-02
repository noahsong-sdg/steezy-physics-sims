import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { workerIdentityPlugin } from './scripts/worker-identity-plugin.mjs';
import {
  rustParticlePlugin,
  particleSourceFiles,
  particleBinaryFile,
} from './scripts/rust-particle-plugin.mjs';
import { equilibriumIdentityPlugin } from './scripts/equilibrium-identity-plugin.mjs';
const require = createRequire(import.meta.url);
const three = resolve(dirname(require.resolve('three')), '..');
export default {
  plugins: [
    equilibriumIdentityPlugin(process.cwd()),
    {
      name: 'antares-subpages',
      /** @param {import('vite').ViteDevServer} server */
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (/^\/antares-(reactor|materials|accelerator)(\.html)?(?:\?|$)/.test(req.url ?? ''))
            req.url = '/antares.html';
          next();
        });
      },
    },
  ],
  publicDir: 'web-assets',
  resolve: {
    alias: [
      { find: 'three/webgpu', replacement: resolve(three, 'build/three.webgpu.js') },
      { find: 'three/tsl', replacement: resolve(three, 'build/three.tsl.js') },
      { find: 'three/addons', replacement: resolve(three, 'examples/jsm') },
      { find: /^three$/, replacement: resolve(three, 'build/three.module.js') },
    ],
  },
  build: {
    outDir: 'release',
    emptyOutDir: true,
    target: 'es2022',
    rolldownOptions: {
      input: {
        course: resolve('marathon-course.html'),
        main: resolve('index.html'),
        antares: resolve('antares.html'),
        laurelin: resolve('laurelin.html'),
        smes: resolve('smes.html'),
      },
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /node_modules\/three\/build\/three\.core\.js$/ },
            { name: 'three-webgpu', test: /node_modules\/three\/build\/three\.webgpu\.js$/ },
            { name: 'three-tsl', test: /node_modules\/three\/build\/three\.tsl\.js$/ },
            { name: 'katex', test: /node_modules\/katex\// },
            {
              name: 'marathon-reference-data',
              test: /web-assets\/(?:marathon-reference\/(?:implantation-v35|finite-film-v38|h1-endfb81-v35|neutrons-v35|model-scope)|neutron-response\/h1-v38)\.json$/,
            },
            {
              name: 'shared-core',
              test: /\/src\/(?:array-shape|main-elements|worker-client|producing-code|component-decisions|component-catalog|component-actions|surface-state|reactor-motion|scenario-state|experience-state|baseline-state|baseline-ui|precise-controls|fuel-centrifuge|fuel-component-controls|fuel-operation|fuel-thermal|fuel-gas-thermal|fuel-gas|fuel-transport|fuel-field|fuel-equilibrium|fuel-benchmark|fuel-spatial-operation)\.ts$/,
            },
            {
              name: 'fuel-centrifuge',
              test: /\/src\/(?:fuel-(?:centrifuge-ui|comparison-ui|equilibrium-ui|spatial-experiment-ui|view-ui|learning-ui|failure-ui|qualification-ui|export|experiments|history|learning|failure|reference-update|spatial-experiment)|argon-reference(?:-(?:ui|identity))?|public-sensitivity(?:-ui)?|floating-playback)\.ts$/,
            },
            {
              name: 'marathon-source',
              test: /\/src\/(?:marathon-ui|coupled-target(?:-ui)?|deuteron-stopping|fusion-(?:ui|playground|reactor)|neutron-(?:transport(?:-ui)?|geometry(?:-ui)?|data|response(?:-ui)?)|decay-network(?:-ui)?|target-(?:exposure|loading|conduction|material)(?:-ui)?|finite-film-ui|model-scope-ui|material-realism(?:-ui)?|lithium-coating|blanket-(?:ui|reference)|rendered-run|run-playback|stopping)\.ts$/,
            },
            {
              name: 'separator-models',
              test: /\/src\/(?:laboratory|methods|doublewell-(?:ui|dynamics|orbits)|study-(?:ui|presentation)|limitations-ui|failure-(?:catalog|budgets)|hydrogen-(?:tracer(?:-ui)?|charge-exchange)|focused-diagnostics|centrifuge-diagnostics|rotating-diagnostics|equilibrium-(?:controls|model|identity)|radial-refinement|ensemble|experiments|random-stream|geometries|transport|physics|collector-acceptance(?:-ui)?|observable-evidence|tutorial-insights(?:-ui)?)\.ts$/,
            },
          ],
        },
      },
    },
  },
  worker: {
    format: 'es',
    plugins: () => [
      rustParticlePlugin(process.cwd()),
      workerIdentityPlugin(process.cwd(), [
        'src/fuel-reference-update.ts',
        ...particleSourceFiles,
        particleBinaryFile,
        'scientific/rust-particles/Cargo.lock',
        'scripts/rust-particle-plugin.mjs',
      ]),
    ],
  },
};
