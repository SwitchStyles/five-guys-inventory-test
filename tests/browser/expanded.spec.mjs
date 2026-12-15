import {test,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('fg-test-inventory-v1')));
const accept=page=>page.once('dialog',d=>d.accept());
const dismiss=page=>page.once('dialog',d=>d.dismiss());
const upload=(locator,obj)=>locator.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
async function exported(page,button){const [d]=await Promise.all([page.waitForEvent('download'),button.click()]);return fs.readFile(await d.path(),'utf8')}
test.beforeEach(async({page})=>{await page.goto('/')});
test('missing navigation, invalid input and complete session',async({page})=>{
 await page.locator('#weight').fill('1');await expect(page.locator('#error')).not.toBeEmpty();await expect(page.locator('#progress')).toHaveJSProperty('value',0);
 await page.locator('#reviewMissing').click();await expect(page.locator('#missingList button')).toHaveCount(39);await expect(page.locator('#missingList button').first()).toContainText('Check input');
 await page.locator('#zero').click();await expect(page.locator('#progress')).toHaveJSProperty('value',1);await page.locator('#nextMissing').click();await expect(page.locator('#item')).toHaveValue('1');
 for(const i of [1,2,3,4,5,37,...Array.from({length:10},(_,j)=>j+6),38,...Array.from({length:21},(_,j)=>j+16)]){await expect(page.locator('#item')).toHaveValue(String(i));await page.locator('#zero').click();if(i!==36)await page.locator('#nextMissing').click()}
 await expect(page.locator('#progress')).toHaveJSProperty('value',39);await expect(page.locator('#nextMissing')).toBeDisabled();await expect(page.locator('#progressText')).toContainText('Complete');
 await page.locator('#archive').click();await expect(page.locator('#notice')).toHaveText('Session saved to history.');
});
test('incomplete report and archive confirmation',async({page})=>{
 await page.locator('#zero').click();dismiss(page);await page.locator('#archive').click();await expect(page.locator('#missingPanel')).toBeVisible();expect((await saved(page)).history).toHaveLength(0);
 await page.locator('#resultsTab').click();accept(page);const report=await exported(page,page.getByRole('button',{name:'Export report',exact:true}));expect(report).toContain('21 oz Lids: 0 EA');expect(report).toContain('32 oz Lids: Pending');expect(report).toContain('COMBINED TOTALS');
 accept(page);await page.locator('#archive').click();expect((await saved(page)).history).toHaveLength(1);
});
test('history snapshot survives recalibration and new inventory',async({page})=>{
 await page.locator('#weight').fill('14.8');accept(page);await page.locator('#archive').click();const original=(await saved(page)).history[0].report;
 await page.locator('#calShortcut').click();await page.getByLabel('Weight per item (oz)',{exact:true}).fill('0.063');dismiss(page);await page.getByRole('button',{name:'Save calibration',exact:true}).click();expect(Number((await saved(page)).entries[0].factor)).toBe(.06);
 accept(page);await page.getByRole('button',{name:'Save calibration',exact:true}).click();expect(Number((await saved(page)).entries[0].factor)).toBe(.063);
 await page.getByRole('button',{name:'Back to calculator for this item'}).click();await expect(page.locator('#result')).toHaveText('95 EA');
 accept(page);await page.locator('#reset').click();const s=await saved(page);expect(s.entries[0].weight).toBe('');expect(Number(s.entries[0].factor)).toBe(.063);expect(s.history[0].report).toBe(original);
 await page.locator('#historyTab').click();await page.locator('#history details').filter({has:page.locator('summary').filter({hasText:/counted/})}).first().locator(':scope > summary').click();expect(await exported(page,page.locator('#history').getByRole('button',{name:'Export',exact:true}))).toBe(original);
});
test('full backup round trip and invalid file rejection',async({page})=>{
 await page.locator('#weight').fill('14.8');await page.locator('#extra').fill('5');accept(page);await page.locator('#archive').click();const backup=JSON.parse(await exported(page,page.locator('#backup')));
 await page.locator('#clear').click();await upload(page.locator('#file'),{version:99});await expect(page.locator('#notice')).toHaveText('Invalid backup file.');expect((await saved(page)).entries[0].weight).toBe('');
 dismiss(page);await upload(page.locator('#file'),backup);await expect.poll(async()=>await page.locator('#file').evaluate(e=>e.value)).toBe('');expect((await saved(page)).entries[0].weight).toBe('');
 accept(page);await upload(page.locator('#file'),backup);await expect(page.locator('#notice')).toHaveText('Backup restored.');expect(await saved(page)).toEqual(backup);await expect(page.locator('#result')).toHaveText('105 EA');
});
test('calibration backup validation, restore and bulk reset',async({page})=>{
 await page.locator('#calShortcut').click();await page.getByLabel('Weight per item (oz)',{exact:true}).fill('0.063');await page.getByRole('button',{name:'Save calibration',exact:true}).click();
 const backup=JSON.parse(await exported(page,page.getByRole('button',{name:'Export calibration backup'})));expect(backup.entries).toHaveLength(39);expect(backup.entries[0].factor).toBe(.063);
 dismiss(page);await page.getByRole('button',{name:'Restore all verified calibrations'}).click();expect(Number((await saved(page)).entries[0].factor)).toBe(.063);
 accept(page);await page.getByRole('button',{name:'Restore all verified calibrations'}).click();expect(Number((await saved(page)).entries[0].factor)).toBe(.06);
 const bad=structuredClone(backup);bad.entries[36].factor=2;await upload(page.locator('#manager input[type=file]'),bad);await expect(page.locator('#notice')).toHaveText('Invalid calibration backup. No changes applied.');expect(Number((await saved(page)).entries[0].factor)).toBe(.06);
 accept(page);await upload(page.locator('#manager input[type=file]'),backup);await expect(page.locator('#notice')).toContainText('Complete.');expect(Number((await saved(page)).entries[0].factor)).toBe(.063);
});
test('sample validation and independent sample tare',async({page})=>{
 await page.locator('#calShortcut').click();const use=page.getByRole('button',{name:'Use calculated weight'});await expect(use).toBeDisabled();
 await page.getByLabel('Sample quantity').fill('2.5');await page.getByLabel('Sample gross weight (oz)').fill('10');await expect(use).toBeDisabled();
 await page.getByLabel('Sample quantity').fill('100');await page.getByLabel('Sample container tare (oz)').fill('10');await expect(use).toBeDisabled();
 await page.getByLabel('Sample gross weight (oz)').fill('16');await use.click();expect(Number(await page.getByLabel('Weight per item (oz)',{exact:true}).inputValue())).toBeCloseTo(.06,12);await expect(page.getByLabel('Container tare (oz)',{exact:true})).toHaveValue('8.8');
 await page.getByLabel('Weight per item (oz)',{exact:true}).fill('0');await expect(page.getByRole('button',{name:'Save calibration',exact:true})).toBeDisabled();
});
test('duplicate locations stay independent and weight-only calibration',async({page})=>{
 await page.locator('#managerTab').click();await page.getByRole('searchbox').fill('Peanut Butter');await page.getByRole('button',{name:'Dry storage — Peanut Butter · Original',exact:true}).click();await expect(page.getByLabel('Weight per item (oz)',{exact:true})).toHaveCount(0);
 await page.getByLabel('Container tare (oz)',{exact:true}).fill('3.5');await page.getByRole('button',{name:'Save calibration',exact:true}).click();const s=await saved(page);expect(Number(s.entries[17].tare)).toBe(3.5);expect(Number(s.entries[28].tare)).toBe(36.32);
 await page.getByRole('button',{name:'Back to calculator for this item'}).click();await expect(page.locator('#item')).toHaveValue('17');
});

test('malformed nested backups are rejected atomically',async({page})=>{await page.locator('#weight').fill('14.8');const before=await saved(page);for(const patch of [{tare:-1},{factor:0},{factor:'bad'},{factor:'Infinity'}]){const bad=structuredClone(before);Object.assign(bad.entries[0],patch);await upload(page.locator('#file'),bad);await expect.poll(()=>page.locator('#file').evaluate(e=>e.value)).toBe('');await expect(page.locator('#notice')).toHaveText('Invalid backup file.');expect(await saved(page)).toEqual(before)}const bad=structuredClone(before);bad.date='2026-02-30';await upload(page.locator('#file'),bad);await expect.poll(()=>page.locator('#file').evaluate(e=>e.value)).toBe('');await expect(page.locator('#notice')).toHaveText('Invalid backup file.');expect(await saved(page)).toEqual(before)});
test('calibration manager fits narrow mobile screens',async({page})=>{for(const width of [320,390,430]){await page.setViewportSize({width,height:844});await page.locator('#managerTab').click();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);await expect(page.getByRole('button',{name:'Save calibration',exact:true})).toBeEnabled();await expect(page.getByLabel('Container tare (oz)',{exact:true})).toBeVisible()}});
