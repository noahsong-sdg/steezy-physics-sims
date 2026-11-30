import {test,expect} from '@playwright/test';

test('thermal tutorial exposes wall prediction and readable boundary equations',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/tutorial-03.html');
 const heading=page.getByRole('heading',{name:'Which atoms reach the wall?'});
 await heading.scrollIntoViewIfNeeded();await expect(heading).toBeVisible();
 for(const label of ['Incident particle flux from a local Maxwellian','Laboratory energy flux and wall mechanical power per area','Wall heat is thermal exchange plus tangential slip dissipation']){
  const equation=page.locator(`math[aria-label="${label}"]`);
  await equation.scrollIntoViewIfNeeded();await expect(equation).toBeVisible();
  expect(await equation.evaluate(element=>element.getBoundingClientRect().width)).toBeGreaterThan(20);
 }
 const answer=page.locator('details').filter({has:page.getByText('Check the wall-energy prediction',{exact:true})});
 await expect(answer).not.toHaveAttribute('open','');
 await answer.locator('summary').click();
 await expect(answer.getByRole('cell',{name:'0.14530 W/m²',exact:true})).toBeVisible();
 await expect(answer).toContainText('not measured lithium wall properties');
 await expect(page.getByRole('link',{name:'local wall moment reference',exact:true})).toHaveAttribute('href',/graduate-wall-moments-20261130/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await answer.scrollIntoViewIfNeeded();
 await info.attach('wall-energy-prediction',{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});
