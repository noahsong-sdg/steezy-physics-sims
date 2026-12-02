import {test,expect} from '@playwright/test';

test('rare-score lesson connects prediction, plot, derivation and evidence',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-07.html');
 await expect(page.getByRole('heading',{name:'Why does a detector score not establish precision?'})).toBeVisible();
 const trigger=page.locator('[data-equation-plot="batch-precision"]');
 await trigger.click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await expect(dialog.locator('[data-equation-reading]')).toContainText('100');
 const slider=dialog.getByRole('slider');await slider.press('Home');
 await expect(dialog.locator('[data-equation-reading]')).toContainText('undefined');
 await slider.press('End');
 await expect(dialog.locator('[data-equation-reading]')).toContainText('SE / mean: 0');
 expect(await dialog.locator('[data-equation-chart]').innerHTML()).not.toMatch(/NaN|Infinity/);
 await dialog.getByRole('tab',{name:'Derivation',exact:true}).click();
 await expect(dialog.getByRole('heading',{name:'Estimate uncertainty from independent batches'})).toBeVisible();
 await expect(dialog.locator('li math')).toHaveCount(4);
 expect(await dialog.getByRole('tabpanel',{name:'Derivation',exact:true}).evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
 await info.attach('rare-score-derivation',{body:await dialog.screenshot(),contentType:'image/png'});
 await dialog.getByRole('button',{name:'Close equation'}).click();
 await expect(trigger).toBeFocused();
 await page.getByText('Check your reasoning',{exact:true}).last().click();
 await expect(page.getByText('The mean and estimated standard error both equal 0.2.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'steel sampling study',exact:true})).toHaveAttribute('href',/graduate-steel-splits-20261129/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('product investigation exposes the power account and experimental limits',async({page})=>{
 await page.goto('/tutorial-04.html#product-and-discharge');
 await expect(page.getByRole('heading',{name:'Connect product to discharge power',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the power-tradeoff answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('not a selected operating point');
 await expect(page.locator('.equation-static .katex').last()).toBeAttached();
 await page.getByText('Check the experimental-comparison answer',{exact:true}).click();
 await expect(page.getByText('Its production-machine power and feed rates on printed page 40 are projections.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'independent study submission',exact:true})).toHaveAttribute('href',/MARATHON-SUBMISSION\.md$/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('target investigation keeps changed-capacity and physical limits visible',async({page})=>{
 await page.goto('/tutorial-07.html#film-capacity-investigation');
 await expect(page.getByRole('heading',{name:'Test the film capacity before selecting a backing',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the film-capacity investigation',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('A larger upper bound does not prove greater actual heating.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


test('matched nuclear response explains superposition and source limits',async({page})=>{
 await page.goto('/tutorial-07.html#matched-nuclear-response');
 await expect(page.getByRole('heading',{name:'Use the same thermal model for added nuclear heat',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the matched-response answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('It is not a physical power account or a proved statistical confidence interval.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


test('current activation lesson separates flux, reaction precision, and deposited heat',async({page})=>{
 await page.goto('/tutorial-07.html#current-activation-spectra');
 await expect(page.getByRole('heading',{name:'Connect the current neutron spectrum to delayed heat',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the current-spectrum answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');
 await answer.locator('summary').click();
 await expect(answer).toContainText('A precise sum over energy does not guarantee a precise reaction-weighted integral.');
 await expect(page.getByText('The deposited mean energy is not automatically the emitted decay energy.',{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('radiation prediction exercise fits and opens on each viewport',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-03.html');
 const heading=page.getByRole('heading',{name:'Does emitted light equal cooling?',exact:true});
 await heading.scrollIntoViewIfNeeded();await expect(heading).toBeVisible();
 await page.getByText('Check the radiation answers',{exact:true}).click();
 await expect(page.getByText('The volume mean is 0.1 × 0.2 + 0.9 × 0.6 = 0.56.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'surface-grid assessment',exact:true})).toHaveAttribute('href',/graduate-two-level-mesh-20261130/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('occupation prediction reveals reasoning and evidence on each viewport',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-03.html');
 const heading=page.getByRole('heading',{name:'Can prescribed light change the populations?',exact:true});
 await heading.scrollIntoViewIfNeeded();await expect(heading).toBeVisible();
 const summary=page.getByText('Check the occupation answers',{exact:true});
 await expect(summary.locator('..')).toHaveJSProperty('open',false);
 await summary.click();
 await expect(page.getByText('The upper fraction is 3/(1+4) = 0.6.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'prescribed-radiation study',exact:true})).toHaveAttribute('href',/graduate-prescribed-radiation-20261130/);
 await expect(page.getByRole('link',{name:'Einstein-rate derivation',exact:true})).toHaveAttribute('href','https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('solver balance exercise reveals answers without overflow',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-03.html');
 const heading=page.getByRole('heading',{name:'Does solver success prove population balance?',exact:true});
 await heading.scrollIntoViewIfNeeded();await expect(heading).toBeVisible();
 const summary=page.getByText('Check the solver answers',{exact:true});
 await expect(summary.locator('..')).toHaveJSProperty('open',false);
 await summary.click();
 await expect(page.getByText('At R=0.943, I/O is about 34.1.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'bounded three-level reference',exact:true})).toHaveAttribute('href',/graduate-three-level-reference-20261130/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('agreement exercise keeps answers closed and evidence visible',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-03.html');
 const heading=page.getByRole('heading',{name:'Can two agreeing solvers share a mesh error?',exact:true});
 await heading.scrollIntoViewIfNeeded();await expect(heading).toBeVisible();
 const summary=page.getByText('Check the agreement answers',{exact:true});
 await expect(summary.locator('..')).toHaveJSProperty('open',false);
 await summary.click();
 await expect(page.getByText('The solvers can share the same discretization error.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'coupled multilevel mesh study',exact:true})).toHaveAttribute('href',/graduate-three-level-native-20261130/);
 await expect(page.getByText('The local population change is 1.40e−4, above its 1e−4 limit.',{exact:false})).toBeVisible();
 await expect(page.getByRole('link',{name:'64/128-cell follow-up',exact:true})).toHaveAttribute('href',/FINE-RESULT.md/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});
