import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
export async function verifyHubDesign(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),button=name=>hub.getByRole('button',{name,exact:true}),navigation=page.locator('.desktop-sidebar');
 await page.setViewportSize({width:1192,height:900});await navigation.getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const planId=await hub.getByLabel('方案',{exact:true}).inputValue();
 const document=()=>page.evaluate(id=>structuredClone(window.__hubLibrary.plans.find(p=>p.id===id).document),planId);
 async function save(){const b=hub.getByRole('button',{name:/^(保存并同步|儲存並同步|Save and sync)$/});if(await b.isEnabled())await b.click();}
 async function color(label,value){await props.getByLabel(label,{exact:true}).evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
 await page.addInitScript(()=>{const saved=sessionStorage.getItem('hub-design-reload');if(saved)window.__hubLibrary=JSON.parse(saved);});
 const original=await document();await button('方案设计').click();const preset=props.getByLabel('外观预设',{exact:true});
 await expect(preset.locator('option')).toHaveCount(8);await preset.selectOption('paper');await expect(preset).toHaveValue('paper');
 await props.getByLabel('布局密度',{exact:true}).selectOption('compact');await expect(preset).toHaveValue('custom');
 await props.getByLabel('组件间距',{exact:true}).fill('12');await props.getByLabel('默认圆角',{exact:true}).fill('32');await props.getByLabel('默认字体',{exact:true}).selectOption('mono');
 for(const [label,value] of [['画布颜色','#fefefe'],['组件背景色','#223344'],['方案强调色','#bb2255'],['文字颜色','#fafafa'],['辅助文字颜色','#cccccc']])await color(label,value);
 await props.getByRole('button',{name:'统一当前方向配色',exact:true}).click();await save();const portrait=await document();assert.equal(portrait.appearances.portrait.custom,true);assert.equal(portrait.appearances.portrait.surfaceColor,'#223344');assert.deepEqual(portrait.appearances.landscape,original.appearances.landscape);
 const backgrounds=await hub.locator('.widget-content').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundImage));assert(backgrounds.some(bg=>bg.includes('34, 51, 68')));
 checks.push('board-surface-color-inherits-across-widgets-and-manual-controls-select-custom-with-other-orientation-preserved');
 await button('横屏 8×4').click();await expect(preset).toHaveValue('night');await preset.selectOption('studio');await save();const landscape=await document();assert.deepEqual(landscape.appearances.portrait,portrait.appearances.portrait);assert.deepEqual(landscape.appearances.landscape,{preset:'studio',density:'standard'});
 await color('组件背景色','#ddeeff');await expect(preset).toHaveValue('custom');await save();await preset.selectOption('graphite');await save();assert.deepEqual((await document()).appearances.landscape,{preset:'graphite',density:'standard'});await button('撤销修改').click();await save();assert.equal((await document()).appearances.landscape.surfaceColor,'#ddeeff');
 checks.push('choosing-a-preset-clears-stale-board-overrides-and-undo-restores-custom-colors');
 for(const [language,designLabel,presetLabel,surfaceLabel] of [['zh-CN','方案设计','外观预设','组件背景色'],['zh-TW','方案設計','外觀預設','元件背景色'],['en','Layout design','Appearance preset','Widget background']]){
  await navigation.locator('nav button').last().click();await page.locator('#desktop-language').selectOption(language);await navigation.getByRole('button',{name:'HuB',exact:true}).click();await button(designLabel).click();
  const choice=props.getByLabel(presetLabel,{exact:true});await expect(choice.locator('option')).toHaveCount(8);await expect(choice.locator('option[value=custom]')).toHaveAttribute('disabled','');
  const labels=await choice.locator('option').allTextContents();assert(!labels.some(label=>/夜航|工作室|跟随/.test(label)));if(language==='en')assert(!labels.some(label=>/[\u3400-\u9fff]/.test(label)));
  await choice.selectOption('pastel');await expect(choice).toHaveValue('pastel');await color(surfaceLabel,'#ffffff');await expect(choice).toHaveValue('custom');await save();await page.evaluate(()=>sessionStorage.setItem('hub-design-reload',JSON.stringify(window.__hubLibrary)));await page.reload();await navigation.getByRole('button',{name:'HuB',exact:true}).click();await expect(hub).toBeVisible();await hub.getByRole('button',{name:/8×4$/}).click();await button(designLabel).click();await expect(props.getByLabel(presetLabel,{exact:true})).toHaveValue('custom');await expect(props.getByLabel(surfaceLabel,{exact:true})).toHaveValue('#ffffff');
  await page.screenshot({path:join(output,`appearance-${language}.png`),fullPage:true});
 }
 checks.push('seven-clear-translated-presets-plus-custom-retain-base-palette-and-surface-after-reload-in-three-languages');
 const paletteSnapshot=()=>hub.locator('.hub-canvas').evaluate(canvas=>[canvas,...canvas.querySelectorAll('.hub-preview-widget,.widget-content,.widget-content *')].map(element=>{const css=getComputedStyle(element);return [css.color,css.backgroundColor,css.backgroundImage,css.borderColor,css.borderRadius,css.fill,css.stroke];}));
 const signatures=new Set();
 for(const id of ['system','night','paper','studio','mono','graphite','pastel']){
  await props.getByLabel('Appearance preset',{exact:true}).selectOption(id);await save();let expected;
  for(const theme of ['light','dark','system']){
   await navigation.locator('nav button').last().click();await page.locator('#desktop-theme').selectOption(theme);await page.emulateMedia({colorScheme:theme==='light'?'light':'dark'});await navigation.getByRole('button',{name:'HuB',exact:true}).click();await page.waitForTimeout(100);
   const actual=await paletteSnapshot();if(expected)assert.deepEqual(actual,expected,`${id}: board changed with ${theme}`);else expected=actual;
  }
  signatures.add(JSON.stringify(expected));await page.screenshot({path:join(output,'preset-'+id+'.png'),fullPage:true});
 }
 assert.equal(signatures.size,7);checks.push('seven-distinct-palettes-remain-independent-of-app-theme-including-widget-shapes-and-surfaces');return checks;
}
