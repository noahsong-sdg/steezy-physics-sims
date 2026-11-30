import {test,expect} from '@playwright/test';

test('project route exposes all objects and checks a model boundary without a competence award',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/learn.html');
 await expect(page.locator('#project-route tbody tr')).toHaveCount(8);
 await expect(page.locator('#project-route a[href="/antares-reactor.html"]').first()).toBeVisible();
 await expect(page.locator('#project-route a[href="/laurelin.html"]').first()).toBeVisible();
 const form=page.locator('#project-practice');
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

test('the mechanism route opens its directory inside the model-info window',async({page})=>{
 await page.goto('/?level=3#method-guide');
 await expect(page.locator('#window-info')).toBeVisible();
 await expect(page.locator('#method-guide')).toBeVisible();
 await expect(page.locator('.method-guide-panel')).toHaveAttribute('open','');
});


test('first-task links expose the fuel account and start materials before engineering',async({page})=>{
 await page.goto('/learn.html');
 const recommended=page.getByRole('navigation',{name:'Recommended first route'});
 await expect(recommended.getByRole('link')).toHaveCount(3);
 await expect(recommended.getByRole('link').first()).toHaveAttribute('href','/antares-reactor.html');
 await page.locator('#project-route tr').filter({hasText:'Fusion plant and fuel'}).getByRole('link',{name:'Open the model'}).click();
 await expect(page.locator('[data-plant-cycle]')).toBeVisible();
 const fuel=page.locator('[data-practice-topic="fuel"]');
 await fuel.locator(':scope > summary').click();
 await expect(fuel.locator('[data-fuel="delayDays"]')).toBeVisible();
 await page.goto('/learn.html');
 await page.locator('#project-route tr').filter({hasText:'Materials to engineering'}).getByRole('link',{name:'Open the model'}).click();
 await expect(page).toHaveURL(/#material-investigation$/);
 await expect(page.locator('#material-investigation')).toBeVisible();
 await expect(page.getByRole('button',{name:'Examine 30 ps',exact:true})).toBeVisible();
 await expect(page.locator('#material-engineering-boundary')).toContainText('does not use the selected MD estimate');
 await page.getByRole('link',{name:'Continue to the engineering choice',exact:true}).click();
 await expect(page).toHaveURL(/#thermal-tradeoff$/);
 await expect(page.locator('#thermal-k')).toBeVisible();
});
