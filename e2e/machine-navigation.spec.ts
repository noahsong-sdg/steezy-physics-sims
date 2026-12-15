import {test,expect} from '@playwright/test';
import {STUDY_CATALOG} from '../src/platform/shell/catalog.js';

test('the collection opens each study and the header returns to it',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/');const nav=page.getByRole('navigation',{name:'Primary navigation',exact:true});
 await expect(nav.getByRole('link')).toHaveText(['Collection','Docs']);
 await expect(page.getByRole('list',{name:'Studies'}).getByRole('link')).toHaveCount(STUDY_CATALOG.length);
 await page.locator('.gallery-panel[data-study="centrifuge"] a').click();await expect(page).toHaveURL(/\/marathon(?:\.html)?$/);
 await expect(page.locator('#fuel-render canvas')).toBeVisible({timeout:30_000});
 await expect(page.locator('.ap-shell-siblings a[aria-current]')).toHaveText('Plasma Centrifuge');
 await page.locator('.ap-shell-brand').click();await expect(page).toHaveURL(/\/$/);
 await page.locator('.gallery-panel[data-study="source"] a').click();await expect(page).toHaveURL(/\/beam-fusion(?:\.html)?$/);
 await expect(page.locator('#bf-stage-host canvas')).toBeVisible({timeout:30_000});
 await page.getByRole('navigation',{name:'Primary navigation',exact:true}).getByRole('link',{name:'Collection',exact:true}).click();await expect(page).toHaveURL(/\/$/);
 await page.locator('.gallery-panel[data-study="smes"] a').click();await expect(page).toHaveURL(/\/smes(?:\.html)?(?:#explorer)?$/);
 await expect(page.locator('.smes-stage canvas')).toBeVisible();
 await expect(page.getByRole('slider',{name:'Smoothing corner',exact:true})).toBeVisible();
 await page.goto('/');await page.getByRole('link',{name:'xLight EUV FEL',exact:true}).click();
 await expect(page.getByRole('heading',{name:'xLight SRF-ERL EUV Free-Electron Laser',exact:true})).toBeVisible();
 await page.goto('/');await page.locator('.gallery-panel[data-study="antares"] a').click();await expect(page.locator('.antares-subjects article')).toHaveCount(3);
 await page.getByRole('link',{name:'Reactor',exact:true}).click();
 await expect(page.getByLabel('Illustrative 3D reactor. Drag to orbit. Use arrow keys to turn and plus or minus to zoom.',{exact:true})).toBeVisible({timeout:30_000});
 await page.getByRole('navigation',{name:'Primary navigation',exact:true}).getByRole('link',{name:'Docs',exact:true}).click();await expect(page).toHaveURL(/\/learn(?:\.html)?$/);
 const header=await page.locator('.ap-shell-header').boundingBox();expect(header?.height).toBeLessThan(100);expect(header?.x).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
 await info.attach('collection-navigation',{body:await page.screenshot(),contentType:'image/png'});
});

test('legacy simulator links reach the active machine',async({page})=>{
 await page.goto('/?level=2&machine=source');await expect(page).toHaveURL(/\/beam-fusion(?:\.html)?/);
 await expect(page.locator('#bf-stage-host canvas')).toBeVisible({timeout:30_000});
 await page.goto('/antares.html#thermal-tradeoff');await expect(page).toHaveURL(/antares-materials(?:\.html)?#thermal-tradeoff$/);
 await expect(page.locator('.study-reading #thermal-tradeoff')).toBeVisible();
 await page.goto('/antares.html#accelerator-foundations');await expect(page.getByRole('img',{name:'Schematic: charged particles bend; neutral particles continue straight',exact:true})).toBeVisible();
});
