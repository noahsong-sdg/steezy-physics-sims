import {test,expect} from '@playwright/test';

test('docs route to four active instruments and exercises use supported machine URLs',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/learn.html');
 await expect(page.getByRole('navigation',{name:'Primary navigation',exact:true}).getByRole('link',{name:'Docs',exact:true})).toHaveAttribute('aria-current','page');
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

test('plasma modeling opens from the library and the embedded Learn reader',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/learn.html');
 await expect(page.getByRole('listitem').filter({hasText:'Marathon Centrifuge'}).getByRole('link',{name:'Plasma modeling',exact:true})).toHaveAttribute('href','/plasma-modeling.html');
 const general=page.getByRole('region',{name:'General documentation',exact:true});
 await general.getByRole('link',{name:'Plasma modeling',exact:false}).click();
 await expect(page).toHaveURL('/plasma-modeling.html');
 await expect(page.getByRole('heading',{name:'Plasma modeling',level:1,exact:true})).toBeVisible();
 await expect(page.getByRole('group',{name:'Explanatory equation',exact:true}).first()).toBeVisible();
 await expect(page.locator('.katex-error')).toHaveCount(0);
 const chapter=page.getByRole('navigation',{name:'Contents',exact:true}).getByRole('link',{name:'Read before the interview',exact:false});
 const anchor=await chapter.getAttribute('href');expect(anchor).toMatch(/^#[a-z0-9-]+$/);
 for(const href of ['https://arxiv.org/abs/2611.37058','https://arxiv.org/abs/2410.05238']){
  await expect(page.locator(`a[href="${href}"]`)).toBeVisible();
 }
 await chapter.click();
 await expect(page).toHaveURL(`/plasma-modeling.html${anchor}`);
 await expect(page.locator(anchor!)).toBeInViewport();
 await page.goto('/marathon.html');
 await expect(page.locator('#fuel-export')).toBeEnabled({timeout:30_000});
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await page.getByRole('navigation',{name:'Reading navigation',exact:true}).getByRole('button',{name:'Contents',exact:true}).click();
 const reader=page.frameLocator('iframe[title="Docs and tutorials"]');
 await reader.getByRole('region',{name:'General documentation',exact:true}).getByRole('link',{name:'Plasma modeling',exact:false}).click();
 await expect(reader.getByRole('heading',{name:'Plasma modeling',level:1,exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Open separately ↗',exact:true})).toHaveAttribute('href','/plasma-modeling.html');
 await expect(reader.getByRole('group',{name:'Explanatory equation',exact:true}).first()).toBeVisible();
 await expect(reader.locator('.katex-error')).toHaveCount(0);
 expect(await reader.locator('html').evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
 expect(await page.locator('html').evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
 expect(errors).toEqual([]);
});
