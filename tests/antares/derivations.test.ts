import test from 'node:test';
import assert from 'node:assert/strict';
import {ANTARES_DERIVATIONS,derivationMarkup,equationButton} from '../../src/studies/antares/antares-derivations.js';
import {ANTARES_COMPONENTS} from '../../src/studies/antares/antares-lessons.js';
import {ACCELERATOR_CONCEPTS} from '../../src/studies/antares/antares-accelerator.js';

test('every teaching model has renderable mathematical derivations',()=>{
 for(const topic of [...ANTARES_COMPONENTS,...ACCELERATOR_CONCEPTS])assert.ok(ANTARES_DERIVATIONS[topic.id]);
 for(const id of Object.keys(ANTARES_DERIVATIONS))assert.doesNotThrow(()=>derivationMarkup(id));
});

test('equation trigger escapes untrusted label markup',()=>{
 const markup=equationButton('cycle','η < 1 & Th > Tc <script>alert("x")</script>');
 assert.ok(markup.includes('η &lt; 1 &amp; Th &gt; Tc &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'));
 assert.ok(!markup.includes('<script>'));
});
