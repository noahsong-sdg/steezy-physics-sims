import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

test('guided course supports prediction, persistence, evidence and review',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/learn.html');await page.getByRole('link',{name:'Understand Marathon’s work'}).click();
 await expect(page.getByRole('heading',{name:'Understand Marathon’s work',exact:true})).toBeVisible();
 await page.getByLabel('Processing inventory doubles.').check();
 await page.getByLabel(/Assume B = 0.2/).fill('30');
 await page.getByRole('button',{name:'Check prediction and calculation'}).click();
 await expect(page.getByText('Review the units and calculation.',{exact:true})).toBeVisible();
 await page.getByLabel(/Assume B = 0.2/).fill('300');await page.getByRole('button',{name:'Check prediction and calculation'}).click();
 await page.reload();await expect(page.getByLabel(/Assume B = 0.2/)).toHaveValue('300');
 await expect(page.getByText(/1 of 10 lesson checks passed/)).toBeVisible();
 await page.getByRole('link',{name:'2. Derive the separation bias',exact:true}).click();
 await expect(page.getByRole('heading',{name:'2. Derive the separation bias',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:/Zweben, Gueroult and Fisch/})).toHaveAttribute('href',/Zweben_PMF_POP18.pdf/);
 await page.getByRole('link',{name:'11. Design review and evidence notebook'}).click();
 await page.getByLabel(/Trace one lithium atom/).fill('Enrichment changes composition. Breeding changes nuclei.');
 await page.reload();await expect(page.getByLabel(/Trace one lithium atom/)).toHaveValue(/Enrichment changes composition/);
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Export answers and review notes'}).click();
 const download=await downloadPromise;expect(download.suggestedFilename()).toBe('marathon-course-notes.json');
 const exported=JSON.parse(readFileSync((await download.path())!,'utf8'));
 expect(exported.lessonChecks[0].passed).toBe(true);expect(exported.notes.architecture).toContain('Breeding changes nuclei.');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 expect(errors).toEqual([]);
});

test('course opens inside the app reader',async({page})=>{
 await page.goto('/?level=2');await page.getByRole('button',{name:'Docs & tutorials',exact:true}).click();
 const reader=page.frameLocator('iframe').first();
 await reader.getByRole('link',{name:'Understand Marathon’s work'}).click();
 await expect(reader.getByRole('heading',{name:'Understand Marathon’s work',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Reactor',exact:true})).toBeVisible();
});
