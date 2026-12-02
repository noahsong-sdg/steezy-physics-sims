import {test,expect} from '@playwright/test';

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


test('startup account distinguishes inventory recovery and independent power ports',async({page})=>{
 await page.goto('/tutorial-04.html#separator-control-volume');
 await expect(page.getByRole('heading',{name:'Close the startup energy account',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the startup-account investigation',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');await answer.locator('summary').click();
 await expect(answer).toContainText('Neither calculation identifies which atoms came from the feed.');
 await expect(page.getByText('Independent electron heating is not an inferred electrode voltage.',{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


test('joint target uncertainty lesson keeps source and operating limits explicit',async({page})=>{
 await page.goto('/tutorial-07.html#joint-target-uncertainty');
 await expect(page.getByRole('heading',{name:'Test uncertain inputs together',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the joint-target investigation',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');await answer.locator('summary').click();
 await expect(answer).toContainText('Separate sensitivity passes do not test their intersection.');
 await expect(page.getByText('The source envelope overcounts physical secondary power.',{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});


test('separator necessary-regime answer rejects double counting without admitting a discharge',async({page})=>{
 await page.goto('/tutorial-04.html#separator-control-volume');
 await expect(page.getByRole('heading',{name:'Test whether the necessary charge ranges overlap',exact:true})).toBeVisible();
 const answer=page.locator('details').filter({has:page.getByText('Check the necessary-regime answer',{exact:true})});
 await expect(answer).not.toHaveAttribute('open');await answer.locator('summary').click();
 await expect(answer).toContainText('An overlap of necessary ranges would still not prove physical sufficiency.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
