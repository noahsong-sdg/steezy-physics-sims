import {test,expect} from '@playwright/test';

test('project route exposes all objects and checks a model boundary without a competence award',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/studies.html');
 await expect(page.locator('#project-route tbody tr')).toHaveCount(5);
 await expect(page.locator('#project-route a[href="/antares-reactor.html"]').first()).toBeVisible();
 await expect(page.locator('#project-route a[href="/smes.html"]').first()).toBeVisible();
 const form=page.locator('#project-practice');
 await form.locator('[name=model]').selectOption('gyro');await form.locator('[name=claim]').selectOption('orbit');
 await form.getByRole('button',{name:'Check the model choice'}).click();
 await expect(form.locator('[data-model-feedback]')).toContainText('agree with the declared conditions');
 await form.locator('[name=claim]').selectOption('missing');await expect(form.locator('[data-model-feedback]')).toBeEmpty();
 await form.locator('[data-model-case]').selectOption('unsupported');
 await expect(form.locator('[name=model]')).toHaveValue('');await expect(form.locator('[data-model-feedback]')).toBeEmpty();
 await form.locator('[data-model-case]').selectOption('unsupported');
 await form.locator('[name=model]').selectOption('gyro');await form.locator('[name=claim]').selectOption('orbit');
 await form.getByRole('button',{name:'Check the model choice'}).click();
 await expect(form.locator('[data-model-feedback]')).toContainText('Review the required output');
 await form.locator('[name=model]').selectOption('none');await expect(form.locator('[data-model-feedback]')).toBeEmpty();
 await form.locator('[name=claim]').selectOption('missing');await form.getByRole('button',{name:'Check the model choice'}).click();
 await expect(form.locator('[data-model-feedback]')).toContainText('practice, not a competence assessment');
 await form.locator('summary').click();await form.locator('[data-decision=object]').fill('Beam target');
 const download=page.waitForEvent('download');await form.getByRole('button',{name:'Download this decision record'}).click();
 expect((await download).suggestedFilename()).toBe('engineering-decision.txt');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('first-task links open active beam physics and start materials before engineering',async({page})=>{
 await page.goto('/studies.html');
 await page.locator('#project-route tr').filter({hasText:'Marathon beam target'}).getByRole('link',{name:'Open the model'}).click();
 await expect(page).toHaveURL(/marathon(?:\.html)?\?machine=source$/);
 await expect(page.locator('#fusion-apparatus canvas')).toBeVisible({timeout:30_000});
 await page.goto('/studies.html');
 await page.locator('#project-route tr').filter({hasText:'Materials to engineering'}).getByRole('link',{name:'Open the model'}).click();
 await expect(page).toHaveURL(/#material-investigation$/);
 await expect(page.locator('#material-investigation')).toBeVisible();
 await expect(page.getByRole('button',{name:'Examine 480 ps',exact:true})).toBeVisible();
 await expect(page.locator('#material-engineering-boundary')).toContainText('does not use the selected MD estimate');
 await page.getByRole('link',{name:'Continue to the engineering choice',exact:true}).click();
 await expect(page).toHaveURL(/#thermal-tradeoff$/);
 await expect(page.locator('#thermal-k')).toBeVisible();
});
