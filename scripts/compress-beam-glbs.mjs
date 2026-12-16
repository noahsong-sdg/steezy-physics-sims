import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {brotliCompressSync, constants as zlibConstants} from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {EXTMeshoptCompression, KHRMeshQuantization} from '@gltf-transform/extensions';
import {dedup, meshopt, prune, quantize, weld} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder} from 'meshoptimizer';

/**
 * Compress ONLY the 7 beam-fusion GLBs (IPR baseline + 6 SOTA alternatives)
 * using dedup + weld + quantize + meshopt (level: high) + prune.
 * NEVER touches centrifuge-assembly.glb.
 */
const BEAM_GLB_FILES = [
  'web-assets/models/beam-target.glb',
  'web-assets/models/sota-gas-target.glb',
  'web-assets/models/sota-liquid-lit.glb',
  'web-assets/models/sota-rfq-linac.glb',
  'web-assets/models/sota-sic-hvps.glb',
  'web-assets/models/sota-halbach-pm.glb',
  'web-assets/models/sota-spin-polarized.glb',
];

const MANIFEST_PATH = 'web-assets/renders/manifest.json';

/**
 * @param {Uint8Array} bytes
 * @returns {number}
 */
function brotliSize(bytes) {
  return brotliCompressSync(bytes, {
    params: {[zlibConstants.BROTLI_PARAM_QUALITY]: 11},
  }).byteLength;
}

/**
 * @param {import('@gltf-transform/core').Document} doc
 */
function snapshotMetadata(doc) {
  const root = doc.getRoot();
  const nodes = root
    .listNodes()
    .map(node => ({
      name: node.getName(),
      meshName: node.getMesh()?.getName() ?? null,
      extras: structuredClone(node.getExtras()),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const meshNames = root
    .listMeshes()
    .map(mesh => mesh.getName())
    .sort();
  return {nodes, meshNames};
}

/**
 * @param {number} before
 * @param {number} after
 * @returns {string}
 */
function pctDelta(before, after) {
  const pct = ((1 - after / before) * 100).toFixed(1);
  return `-${pct}%`;
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);

const io = new NodeIO()
  .registerExtensions([KHRMeshQuantization, EXTMeshoptCompression])
  .registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });

let totalRawBefore = 0;
let totalRawAfter = 0;
let totalBrBefore = 0;
let totalBrAfter = 0;
let beamTargetSha256 = '';

/** @type {{file: string; rawBefore: number; rawAfter: number; brBefore: number; brAfter: number; nodes: number; animRoles: number}[]} */
const summary = [];

for (const relPath of BEAM_GLB_FILES) {
  assert.ok(!relPath.includes('centrifuge-assembly'), `Refusing to touch ${relPath}`);
  const absPath = resolve(relPath);
  const rawBeforeBuf = await readFile(absPath);
  const rawBefore = rawBeforeBuf.byteLength;
  const brBefore = brotliSize(rawBeforeBuf);

  const doc = await io.read(absPath);
  const beforeMeta = snapshotMetadata(doc);

  await doc.transform(
    dedup(),
    weld(),
    quantize(),
    meshopt({encoder: MeshoptEncoder, level: 'high'}),
    prune({keepExtras: true, keepLeaves: true}),
  );

  const afterMeta = snapshotMetadata(doc);
  assert.deepStrictEqual(
    afterMeta.nodes,
    beforeMeta.nodes,
    `${relPath}: node names, mesh bindings, or extras changed during compression`,
  );
  assert.deepStrictEqual(
    afterMeta.meshNames,
    beforeMeta.meshNames,
    `${relPath}: mesh names changed during compression`,
  );

  const outBytes = await io.writeBinary(doc);
  await writeFile(absPath, outBytes);

  // Re-read the written GLB to prove round-trip decoding preserves every node name & extra
  const roundTripDoc = await io.read(absPath);
  assert.deepStrictEqual(
    snapshotMetadata(roundTripDoc).nodes,
    beforeMeta.nodes,
    `${relPath}: round-trip readback metadata mismatch`,
  );

  const rawAfter = outBytes.byteLength;
  const brAfter = brotliSize(outBytes);
  totalRawBefore += rawBefore;
  totalRawAfter += rawAfter;
  totalBrBefore += brBefore;
  totalBrAfter += brAfter;

  if (relPath === 'web-assets/models/beam-target.glb') {
    beamTargetSha256 = createHash('sha256').update(outBytes).digest('hex');
  }

  const animRoles = afterMeta.nodes.filter(n => typeof n.extras?.animRole === 'string' && n.extras.animRole.length > 0).length;
  summary.push({file: relPath, rawBefore, rawAfter, brBefore, brAfter, nodes: afterMeta.nodes.length, animRoles});
}

assert.ok(beamTargetSha256.length === 64, 'Failed to compute SHA-256 for beam-target.glb');

const manifestAbs = resolve(MANIFEST_PATH);
const manifest = JSON.parse(await readFile(manifestAbs, 'utf8'));
assert.ok(manifest?.assets?.['beam-target'], `Missing assets["beam-target"] in ${MANIFEST_PATH}`);
manifest.assets['beam-target'].modelSHA256 = beamTargetSha256;
await writeFile(manifestAbs, `${JSON.stringify(manifest, null, 2)}\n`);

for (const row of summary) {
  console.log(
    `${row.file}: raw ${row.rawBefore} -> ${row.rawAfter} (${pctDelta(row.rawBefore, row.rawAfter)}), ` +
      `brotli ${row.brBefore} -> ${row.brAfter} (${pctDelta(row.brBefore, row.brAfter)}), ` +
      `nodes=${row.nodes}, animRoles=${row.animRoles}`,
  );
}
console.log(
  `TOTAL (7 GLBs): raw ${totalRawBefore} -> ${totalRawAfter} (${pctDelta(totalRawBefore, totalRawAfter)}), ` +
    `brotli ${totalBrBefore} -> ${totalBrAfter} (${pctDelta(totalBrBefore, totalBrAfter)})`,
);
console.log(`Updated ${MANIFEST_PATH} assets["beam-target"].modelSHA256 = ${beamTargetSha256}`);
