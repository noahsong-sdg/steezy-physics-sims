import {openMaterialsChapter} from './antares-course.js';
import {test,expect,type Page} from '@playwright/test';

async function decisionChecks(page:Page){
 await page.evaluate(()=>{
  Reflect.set(window,'engineeringDecisionChecks',[]);
  document.addEventListener('antares-learning-check',event=>{
   const detail=(event as CustomEvent<{id:string;passed:boolean}>).detail;
   if(detail.id==='engineering-decision')(Reflect.get(window,'engineeringDecisionChecks') as boolean[]).push(detail.passed);
  });
 });
 return ()=>page.evaluate(()=>Reflect.get(window,'engineeringDecisionChecks') as boolean[]);
}

test('material snapshots retain record identity and engineering candidates update the real controls',async({page})=>{
 await page.goto('/antares-materials.html#material-heat-flow');
 await expect(page.locator('#transport-select')).toBeEnabled({timeout:30000});
 const checks=await decisionChecks(page);
 await page.locator('[data-material-question="defects"]').click();
 await page.locator('[data-material-record="l12vacancy1920"]').click();
 await expect(page.locator('#transport-select')).toBeEnabled({timeout:30000});
 await expect(page.locator('#material-process-reading')).toContainText('selected 1920 ps carbon-vacancy record');
 await page.locator('#material-process-inspect').click();
 await expect(page.locator('[data-atomic-record="vacancy"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#atomic-context')).toContainText('431 carbon atoms');
 await openMaterialsChapter(page,'Derive and measure heat flow');
 await page.locator('[data-material-record="l12final"]').click();
 await expect(page.locator('#transport-select')).toBeEnabled({timeout:30000});
 await expect(page.locator('#material-process-reading')).toContainText('No atom trajectory is shipped for this record');
 await expect(page.locator('#material-process-inspect')).toHaveText('No trajectory for this record');
 await expect(page.locator('#material-process-inspect')).toBeDisabled();
 await expect(page.locator('#open-atoms')).toBeDisabled();
 for(const [index,target] of [[1,'transport-energy'],[2,'transport-profile'],[3,'transport-diagnostic'],[4,'transport-verdict']] as const){
  await page.getByRole('tab',{name:'Learn',exact:true}).click();
  await page.locator(`[data-material-step="${index}"]`).click();
  await page.locator('#material-process-inspect').click();
  await expect(page.locator(`#${target}`)).toBeFocused();
  await expect(page.locator(`#${target}`)).toBeInViewport();
 }
 await page.getByRole('tab',{name:'Learn',exact:true}).click();
 await expect(page.locator('#material-engineering-boundary')).toContainText('does not use the selected MD estimate');
 await openMaterialsChapter(page,'Choose which resistance to improve');
 await page.locator('[data-thermal-candidate="a"]').click();
 await expect(page.locator('#thermal-hot')).toHaveValue('850');
 await expect(page.locator('#thermal-k')).toHaveValue('40');
 await expect(page.locator('#thermal-spread')).toHaveValue('25');
 await expect(page.locator('#thermal-candidate-status')).toContainText('Minimum margin 83.3 K');
 await page.locator('#thermal-keep').click();
 await page.locator('[data-thermal-candidate="b"]').click();
 await expect(page.locator('#thermal-candidate-status')).toContainText('Minimum margin 133.3 K');
 await expect(page.locator('#thermal-case-comparison')).toContainText('The minimum margin increases');
 await page.getByRole('slider',{name:'Assumed conductivity spread'}).fill('20');
 await expect(page.getByRole('button',{name:'Set B: 800 K',exact:true})).toHaveAttribute('aria-pressed','false');
 await page.getByRole('button',{name:'Clear kept case',exact:true}).click();
 await expect(page.locator('#thermal-kept')).toHaveText('No engineering case kept.');
 await page.getByRole('slider',{name:'Engine hot-side temperature'}).fill('1100');
 await expect(page.locator('#thermal-result')).toContainText('illustrative limit exceeded');
 await page.getByRole('combobox',{name:'At fixed conductivity, increasing hot-side temperature will…',exact:true}).click();
 await page.getByRole('option',{name:'Increase the work bound and reduce temperature margin',exact:true}).click();
 await expect(page.locator('#thermal-feedback')).toContainText('Correct');
 await page.getByRole('combobox',{name:'Transfer question: only conductivity doubles. Which result changes?',exact:true}).click();
 await page.getByRole('option',{name:'The slab temperature drop halves. The ideal work bound stays fixed',exact:true}).click();
 await expect(page.locator('#thermal-transfer-feedback')).toContainText('Correct');
 expect(await checks()).toEqual([]);
});


test('material qualification and altered engineering cases require the stated evidence and mandatory constraints',async({page})=>{
 await page.goto('/antares-materials.html#material-heat-flow');
 await expect(page.locator('#transport-select')).toBeEnabled({timeout:30000});
 const checks=await decisionChecks(page);
 await page.locator('#material-workshop > summary').click();
 await page.getByRole('slider',{name:'Illustrative pair displacement from equilibrium / normalized units'}).fill('-0.5');
 await expect(page.locator('#material-force-reading')).toContainText('Force 0.5');
 await page.locator('#material-qualified-record').selectOption('coupon');
 await page.locator('#material-qualified-reason').selectOption('conditions');
 await page.locator('#material-qualify').click();
 await expect(page.locator('#material-qualification-feedback')).toContainText('choice is consistent');
 await page.locator('#material-use-temperature').selectOption('1200');
 await page.locator('#material-qualify').click();
 await expect(page.locator('#material-qualification-feedback')).toContainText('No supplied record qualifies a 1200 K bulk input');
 await page.locator('#material-qualified-record').selectOption('none');
 await page.locator('#material-qualified-reason').selectOption('outside');
 await page.locator('#material-qualify').click();
 await expect(page.locator('#material-qualification-feedback')).toContainText('choice is consistent');
 await page.locator('#material-refinement-change').fill('0.593');
 await page.locator('#material-refinement-verdict').selectOption('pass');
 await page.locator('#material-sampling-unit').selectOption('one');
 await page.locator('#material-check-numerics').click();
 await expect(page.locator('#material-numerical-feedback')).toContainText('Numerical reasoning is consistent');
 await page.getByRole('spinbutton',{name:'Absolute change / K',exact:true}).fill('0');
 await expect(page.locator('#material-numerical-feedback')).toContainText('Answer changed');
 const recipe=await page.request.get('/data/antares-sic-run-recipe.txt');expect(recipe.ok()).toBe(true);expect(await recipe.text()).toContain('400000-step measurement lasts 30 ps');
 await openMaterialsChapter(page,'Choose which resistance to improve');
 await page.locator('#thermal-transfer-task > summary').click();
 await page.getByRole('combobox',{name:'Which candidate meets all three screens?',exact:true}).click();
 await page.getByRole('option',{name:'B',exact:true}).click();
 await page.getByRole('combobox',{name:'Which requirement excludes the other candidate?',exact:true}).click();
 await page.getByRole('option',{name:'Minimum thermal margin',exact:true}).click();
 await page.getByRole('button',{name:'Check the calculated decision',exact:true}).click();
 await expect(page.locator('#thermal-practice-feedback')).toContainText('Recheck');
 expect((await checks()).at(-1)).toBe(false);
 await page.getByRole('spinbutton',{name:'Candidate A: minimum margin / K',exact:true}).fill('83.3');
 await page.getByRole('spinbutton',{name:'Candidate A: ideal work bound / kW',exact:true}).fill('32.35');
 await page.getByRole('button',{name:'Check the calculated decision',exact:true}).click();
 await expect(page.locator('#thermal-practice-feedback')).toContainText('Calculated decision check passed.');
 expect((await checks()).at(-1)).toBe(true);
 await page.getByRole('spinbutton',{name:'Candidate A: ideal work bound / kW',exact:true}).fill('32.3');
 await expect(page.locator('#thermal-practice-feedback')).toContainText('Calculate the endpoints');
 expect((await checks()).at(-1)).toBe(false);
 await page.locator('#thermal-practice-case').selectOption('1');
 await expect(page.getByRole('spinbutton',{name:'Candidate A: minimum margin / K',exact:true})).toHaveValue('');
 expect((await checks()).at(-1)).toBe(false);
 await page.locator('#thermal-practice-margin').fill('133.3');
 await page.locator('#thermal-practice-work').fill('31.25');
 await page.locator('#thermal-practice-choice').selectOption('b');
 await page.locator('#thermal-practice-reason').selectOption('margin');
 await page.locator('#thermal-practice-check').click();
 expect((await checks()).at(-1)).toBe(false);
 await page.locator('#thermal-practice-choice').selectOption('a');
 await page.locator('#thermal-practice-reason').selectOption('containment');
 await page.locator('#thermal-practice-check').click();
 await expect(page.locator('#thermal-practice-feedback')).toContainText('Calculated decision check passed.');
 expect((await checks()).at(-1)).toBe(true);

 await page.locator('#thermal-practice-margin').fill('0');
 await expect(page.locator('#thermal-practice-feedback')).toContainText('Calculate the endpoints');
 expect((await checks()).at(-1)).toBe(false);

});
