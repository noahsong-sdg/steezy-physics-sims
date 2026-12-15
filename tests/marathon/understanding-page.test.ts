import test from 'node:test';
import assert from 'node:assert/strict';
import {understandingPage} from '../../src/studies/marathon/course/readers/understanding-page.mjs';
const revision='8cab091a3458a050142049f9227238d18e51b53d';

test('malformed mathematics fails the reader build',()=>{
 assert.throws(()=>understandingPage('<!-- equation:speed -->\n\n```math\n\\notARealCommand{1}\n```',revision),/Undefined control sequence/);
});

test('unknown actions cannot be published as simulator links',()=>{
 for(const href of ['/?level=2&try=notAnAction','/?level=3&try=spin','/?level=2'])
  assert.throws(()=>understandingPage(`[Go](${href})`,revision),/Unknown guide action/);
});

test('unknown and repeated diagram markers fail the reader build',()=>{
 for(const source of ['<!-- diagram:unknown -->','<!-- diagram:drive -->\n\n<!-- diagram:drive -->'])
  assert.throws(()=>understandingPage(source,revision),/Invalid or repeated guide diagram/);
});
