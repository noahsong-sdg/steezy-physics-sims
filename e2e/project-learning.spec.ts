import {test,expect} from '@playwright/test';

test('project route exposes all objects and checks a model boundary without a competence award',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/learn.html');
 await expect(page.locator('#project-route tbody tr')).toHaveCount(8);
 await expect(page.locator('#project-route a[href="/antares.html"]').first()).toBeVisible();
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
