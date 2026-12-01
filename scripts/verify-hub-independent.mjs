import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyHubIndependent(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog'),button=name=>hub.getByRole('button',{name,exact:true});
 await page.setViewportSize({width:1192,height:1000});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await button('新建方案').first().click();await button('保存并同步').click();
 const snapshot=wide=>page.evaluate(wide=>{const d=window.__hubLibrary.plans[0].document;return d.pages.map(p=>p[wide?'landscape':'portrait'].map(position=>({...p.widgets.find(w=>w.id===position.id),...position})));},wide);
 const originalPortrait=await snapshot(false),originalLandscape=await snapshot(true);
 assert(!originalPortrait[0].some(p=>originalLandscape[0].some(l=>l.id===p.id)));
 const selectMedia=async()=>{const select=props.getByLabel('选择组件',{exact:true});const value=await select.locator('option').evaluateAll(options=>options.find(o=>o.textContent.includes('媒体控制')).value);await select.selectOption(value);};
 await selectMedia();await props.getByLabel('基础样式',{exact:true}).selectOption('media-focus');await props.getByLabel('名称',{exact:true}).fill('Portrait player');await button('横屏 8×4').click();await button('保存并同步').click();
 assert.deepEqual(await snapshot(true),originalLandscape);const changedPortrait=await snapshot(false);assert(changedPortrait[0].some(w=>w.title==='Portrait player'&&w.options.variant==='media-focus'));
 await selectMedia();await props.getByLabel('基础样式',{exact:true}).selectOption('media-transport');await props.getByLabel('名称',{exact:true}).fill('Landscape player');await props.getByLabel('组件尺寸',{exact:true}).selectOption('2x2');await button('保存并同步').click();
 assert.deepEqual(await snapshot(false),changedPortrait);const changedLandscape=await snapshot(true);assert(changedLandscape[0].some(w=>w.title==='Landscape player'&&w.options.variant==='media-transport'&&w.size==='2x2'));
 await button('竖屏 4×8').click();await hub.locator('.hub-preview-widget').filter({has:page.getByText('Portrait player',{exact:true})}).click();
 await button('管理组件').click();await expect(dialog.locator('.hub-managed-widget')).toHaveCount(8);await dialog.locator('.hub-managed-widget').filter({hasText:'Portrait player'}).locator('.hub-remove').click();await dialog.getByRole('button',{name:'关闭',exact:true}).click();await button('保存并同步').click();assert.deepEqual(await snapshot(true),changedLandscape);await button('撤销修改').click();await button('保存并同步').click();
 assert.deepEqual(await snapshot(false),changedPortrait);
 await hub.getByLabel('方案操作',{exact:true}).click();await button('导出方案').click();const text=await dialog.getByRole('textbox').inputValue();const exported=JSON.parse(text);assert.equal(exported.mode,'separate');await dialog.getByRole('button',{name:'关闭',exact:true}).click();await hub.getByLabel('方案操作',{exact:true}).click();await button('导入方案').click();await dialog.getByRole('textbox').fill(text);await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await button('保存并同步').click();
 const latest=await page.evaluate(()=>window.__hubLibrary.plans.at(-1).document);assert.deepEqual(latest,exported);await writeFile(join(output,'independent-layout.json'),JSON.stringify(latest));await page.screenshot({path:join(output,'independent-editor.png'),fullPage:true});
 checks.push('portrait-and-landscape-have-distinct-widget-identities','portrait-style-and-name-edits-preserve-the-entire-landscape-configuration','landscape-style-name-and-resize-preserve-the-entire-portrait-configuration','orientation-scoped-manager-removal-undo-and-save','independent-component-settings-survive-export-and-import');return checks;
}
