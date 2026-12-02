import {test,expect} from '@playwright/test';

test('docs route to four active instruments and exercises use supported machine URLs',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/learn.html');
 for(const [name,href] of [['Centrifuge','/marathon.html'],['Beam Target','/marathon.html?machine=source'],['SMES','/smes.html'],['Antares','/antares.html']]){
  await expect(page.getByRole('navigation',{name:'Primary'}).getByRole('link',{name,exact:true})).toHaveAttribute('href',href);
 }
 for(const label of ['Marathon Centrifuge','Marathon Beam Target','SMES Storage','Antares']){
  await expect(page.locator('li',{hasText:label}).first()).toBeVisible();
 }
 await page.getByRole('link',{name:'Supporting studies and research',exact:true}).click();
 for(const link of await page.getByRole('link').all()){
  const href=await link.getAttribute('href');if(!href)continue;
  const url=new URL(href,page.url());expect(url.searchParams.has('level')).toBe(false);expect(url.searchParams.get('machine')).not.toBe('blanket');
 }
 await page.goto('/start.html');
 await expect(page.getByRole('link',{name:'The centrifuge exercises below show the controls.',exact:true})).toHaveAttribute('href','#exercises');
 for(const link of await page.getByRole('link').all()){
  const href=await link.getAttribute('href');if(!href)continue;
  const url=new URL(href,page.url());expect(url.searchParams.has('try')).toBe(false);expect(url.searchParams.has('lesson')).toBe(false);
 }
 await expect(page.getByRole('link',{name:'Open Beam Target.',exact:true})).toHaveAttribute('href','/marathon.html?machine=source');
 expect(errors).toEqual([]);
});
