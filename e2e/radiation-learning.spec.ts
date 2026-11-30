import {test,expect} from '@playwright/test';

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
