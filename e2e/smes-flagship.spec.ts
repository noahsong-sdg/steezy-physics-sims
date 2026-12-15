import {test, expect, type Page} from '@playwright/test';

async function waitForCourseReady(page:Page) {
  // Lazy course mounting follows initial trace/graphics setup on a fresh page.
  await expect(page.getByRole('textbox',{name:'Your prediction',exact:true})).toBeVisible({timeout:30_000});
}
test('SMES fresh navigation ignores saved document routes and preserves the design', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  // A saved document route must never hijack a fresh machine navigation.
  await page.goto('/smes.html#course');
  await waitForCourseReady(page);
  await expect(page.getByRole('heading',{name:'Where does the missing power go?',exact:true})).toBeVisible();
  await page.goto('/smes.html');
  const canvas = page.locator('.smes-stage canvas');
  await expect(canvas).toBeVisible();
  await expect(page.getByRole('navigation', {name:'SMES views'})).toBeHidden();
  const corner = page.getByRole('slider', {name:'Smoothing corner',exact:true});
  await expect(corner).toBeVisible();
  await corner.press('Home');
  await page.goto('/smes.html#gallery');
  await page.goto('/smes.html');
  await expect(corner).toBeVisible();
  expect(Number(await corner.inputValue())).toBeCloseTo(Math.log(.01), 10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('SMES workbench, live design handoffs and responsive layout', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/smes.html');
  const corner = page.getByRole('slider', {name:'Smoothing corner',exact:true});
  await expect(corner).toBeVisible({timeout:30_000});
  const savedBeforeFrame=await corner.evaluate(el=>{
    for(const value of [.137,.183,.271]){(el as HTMLInputElement).value=String(Math.log(value));el.dispatchEvent(new Event('input',{bubbles:true}));}
    return JSON.parse(localStorage.getItem('atom-planetarium.smes.v1')!).scenario.fcHz as number;
  });
  const acceptedCorner=Math.exp(Number(await corner.inputValue()));
  expect(savedBeforeFrame).toBeCloseTo(acceptedCorner,10);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('atom-planetarium.smes.v1')!).scenario.fcHz)).toBeCloseTo(acceptedCorner,10);
  await corner.press('Home');
  const canvas = page.locator('.smes-stage canvas');
  await expect(canvas).toBeVisible();
  const telemetry = page.locator('.smes-transport .smes-telemetry');
  await expect(telemetry).toBeVisible();
  const separator = page.getByRole('separator',{name:'Resize inspector',exact:true});
  if ((page.viewportSize()?.width ?? 0) > 800) {
    await expect(separator).toHaveAttribute('aria-valuenow','410');
    await separator.press('ArrowLeft');
    await expect(separator).toHaveAttribute('aria-valuenow','434');
    await separator.press('End');
    await expect(separator).toHaveAttribute('aria-valuenow','640');
    await separator.press('ArrowLeft');
    await expect(separator).toHaveAttribute('aria-valuenow','640');
    await separator.press('Home');
    await expect(separator).toHaveAttribute('aria-valuenow','300');
    await separator.press('ArrowRight');
    await expect(separator).toHaveAttribute('aria-valuenow','300');
  } else {
    await expect(separator).toBeHidden();
  }
  const initial = await telemetry.innerText();
  await page.getByRole('combobox',{name:'Magnet architecture',exact:true}).selectOption('nbti-solenoid');
  await expect(telemetry).not.toHaveText(initial);
  await page.getByRole('combobox',{name:'Magnet architecture',exact:true}).selectOption('rebco-toroid');
  await expect(page.getByRole('button',{name:'Cutaway',exact:true})).toHaveCount(0);
  await expect(page.getByRole('tab',{name:'Plots',exact:true})).toHaveCount(0);
  for (const name of ['Central','ERCOT study duty','NbTi median','800 V bus','Bottom-up','Built-magnet median']) {
    await expect(page.getByRole('button',{name,exact:true})).toHaveCount(0);
  }
  await expect(page.locator('.smes-stage')).toHaveText('');
  expect(await page.getByRole('slider',{name:'Inspect time',exact:true}).evaluate(el=>el.getBoundingClientRect().width)).toBeLessThanOrEqual(150);
  // Playback can be explicitly toggled even when the browser prefers reduced motion.
  const play = page.locator('[data-play]');
  const label = await play.innerText(); await play.click();
  await expect(play).not.toHaveText(label);
  await page.getByRole('slider',{name:'Inspect time',exact:true}).fill('500');
  await expect(page.getByRole('button',{name:'Play',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:'Controls',exact:true}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab',{name:'Designs',exact:true})).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByText('Hardware & cryogenics',{exact:true}).click();
  const designTelemetry = await telemetry.innerText();
  await page.getByRole('button',{name:'NbTi solenoid, 4.2 K',exact:true}).click();
  await expect(telemetry).not.toHaveText(designTelemetry);
  await expect(page.locator('[data-hardware-design]')).toContainText('NbTi solenoid');
  await expect(canvas).toBeVisible();
  await page.getByRole('tab',{name:'Goal',exact:true}).click();
  const goal = page.getByRole('tabpanel',{name:'Goal',exact:true});
  await expect(goal.getByRole('heading',{name:'SMES energy storage',exact:true})).toBeVisible();
  await goal.getByText('Scope & Trust',{exact:true}).click();
  for(const name of ['What this solves','Numerical verification','What is omitted','What measurements would calibrate it'])await expect(goal.getByRole('heading',{name,exact:true})).toBeVisible();
  await expect(goal.getByRole('link',{name:'Magnet designs gallery',exact:false})).toHaveAttribute('href','#gallery');
  await expect(goal.getByRole('link',{name:'Economic possibilities presentation',exact:false})).toHaveAttribute('href','#win-1');
  await expect(goal.getByRole('link',{name:'SMES course',exact:false})).toHaveAttribute('href','#course');
  await canvas.evaluate(el=>{el.setAttribute('data-retained','true');});
  await goal.getByRole('link',{name:'SMES course',exact:false}).click();
  await expect(page.getByRole('tabpanel',{name:'Course',exact:true})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Course lessons'}).getByRole('button')).toHaveCount(8);
  await expect(canvas).toHaveAttribute('data-retained','true');
  await page.evaluate(()=>{location.hash='explorer';});
  await expect(page.getByRole('tab',{name:'Controls',exact:true})).toHaveAttribute('aria-selected','true');
  await expect(canvas).toHaveAttribute('data-retained','true');
  await page.getByRole('tab',{name:'Goal',exact:true}).click();
  await goal.getByRole('link',{name:'Magnet designs gallery',exact:false}).click();
  await expect(page).toHaveURL(/#gallery$/);
  await page.getByRole('button',{name:'Solenoid',exact:true}).click();
  await page.getByRole('button',{name:'MgB₂ solenoid, 10 K',exact:true}).click();
  await page.getByRole('button',{name:'NbTi solenoid, 4.2 K',exact:true}).click();
  await page.getByRole('combobox',{name:'Gallery magnet cost basis'}).selectOption('built-median');
  await page.getByRole('button',{name:'Explore this design',exact:true}).click();
  await expect(canvas).toBeVisible();
  await expect(page.getByRole('slider',{name:'Peak field',exact:true})).toHaveValue('5.5');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('atom-planetarium.smes.v1')!).scenario.costBasis)).toBe('built-median');
  await page.getByRole('tab',{name:'Goal',exact:true}).click();
  await page.getByRole('link',{name:'Economic possibilities presentation',exact:false}).click();
  await expect(page).toHaveURL(/#win-1$/);
  await expect(page.getByRole('navigation',{name:'Presentation progress'}).getByRole('button')).toHaveCount(7);
  await page.getByRole('navigation',{name:'SMES views'}).getByRole('link',{name:'← 3D Workbench',exact:true}).click();
  await page.getByRole('tab',{name:'Goal',exact:true}).click();
  await page.getByRole('link',{name:'SMES course',exact:false}).click();
  await expect(page.getByRole('heading',{name:'Where does the missing power go?',exact:true})).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Course lessons'}).getByRole('button')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('SMES presentation rail, keyboard, NI limit and frontier', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/smes.html#win-1');
  const rail = page.getByRole('navigation',{name:'Presentation progress'});
  await expect(rail).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#win-2$/);
  await page.keyboard.press('4');
  await expect(page).toHaveURL(/#win-4$/);
  const tau = page.getByRole('slider',{name:'Contact time constant',exact:true}).last();
  await tau.press('End');
  await tau.press('ArrowLeft');
  await expect(page).toHaveURL(/#win-4$/);
  await tau.press('End');
  await expect(page.getByRole('meter')).toHaveAttribute('value','92');
  await page.keyboard.press('PageDown');
  await expect(page).toHaveURL(/#win-5$/);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button',{name:'5 % quantile',exact:true}).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  await page.getByRole('button',{name:'Median',exact:true}).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  for (const key of ['1','2','3','4','5','6','7']) {
    await page.keyboard.press(key);
    await expect(page).toHaveURL(new RegExp(`#win-${key}$`));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.keyboard.press('1');
  await page.getByRole('slider',{name:'Corner frequency',exact:true}).press('Home');
  await page.getByRole('button',{name:'Explore this case →',exact:true}).click();
  expect(Number(await page.getByRole('slider',{name:'Smoothing corner',exact:true}).inputValue())).toBeCloseTo(Math.log(.01),10);
  await expect(page.locator('.smes-stage canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('SMES course predicts before formula and restores answers and notes', async ({page}) => {
  await page.goto('/smes.html#course');
  await waitForCourseReady(page);
  await expect(page.getByRole('heading',{name:'Where does the missing power go?',exact:true})).toBeVisible();
  await expect(page.locator('.smes-stage canvas')).toBeVisible();
  await page.getByRole('textbox',{name:'Your prediction',exact:true}).fill('Twice as long needs twice the energy.');
  await page.getByRole('button',{name:'Reveal the relation',exact:true}).click();
  await page.getByRole('spinbutton',{name:'Numerical answer',exact:true}).fill('24');
  await page.getByRole('tabpanel',{name:'Course',exact:true}).getByRole('combobox').selectOption('second');
  await page.getByRole('button',{name:'Check changed case',exact:true}).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('atom-planetarium.smes.v1')!).lessons[0].passed)).toBe(true);
  await page.getByRole('textbox',{name:'Reflection notes',exact:true}).fill('Energy is the area under power.');
  await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new DOMException('quota','QuotaExceededError');};});
  await page.getByRole('textbox',{name:'Reflection notes',exact:true}).fill('Unsaved session measurement');
  await page.evaluate(()=>{location.hash='gallery';});
  await expect(page.getByRole('combobox',{name:'Gallery magnet cost basis'})).toBeVisible();
  await page.evaluate(()=>{location.hash='course';});
  await waitForCourseReady(page);
  await expect(page.getByRole('textbox',{name:'Reflection notes',exact:true})).toHaveValue('Unsaved session measurement');

  await page.reload();
  await waitForCourseReady(page);
  await expect(page.getByRole('textbox',{name:'Your prediction',exact:true})).toHaveValue('Twice as long needs twice the energy.');
  await expect(page.getByRole('textbox',{name:'Reflection notes',exact:true})).toHaveValue('Energy is the area under power.');
});
