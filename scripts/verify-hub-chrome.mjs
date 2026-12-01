import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
export async function verifyHubChrome(page,output){
 const consoleErrors=[];page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
 const checks=[],navigation=page.locator('.desktop-sidebar'),hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog');
 await page.setViewportSize({width:1120,height:1000});await navigation.getByRole('button',{name:'HuB',exact:true}).click();await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();
 await hub.locator('.hub-preview-widget').first().click();
 const fields=()=>props.locator('input:not([type=checkbox]):not([type=range]):not([type=color]):not([type=file]),select');
 async function consistent(){
  const results=await fields().evaluateAll(elements=>elements.filter(el=>el.getClientRects().length).map(el=>{const s=getComputedStyle(el);return {label:el.getAttribute('aria-label')||el.closest('label')?.textContent?.slice(0,30),height:el.getBoundingClientRect().height,radius:s.borderRadius,margin:s.margin,font:s.fontSize};}));
  for(const item of results){assert.equal(item.radius,'8px',JSON.stringify(item));assert.equal(item.height,36,JSON.stringify(item));assert.equal(item.margin,'0px',JSON.stringify(item));assert.equal(item.font,'14px',JSON.stringify(item));}
 }
 await consistent();await expect(props.locator('.hub-property-heading button')).toHaveCSS('width','32px');
 await expect(hub.getByLabel('预览尺寸',{exact:true})).toHaveCSS('border-top-style','solid');
 assert(await hub.locator('.hub-preview-toolbar select').evaluate(el=>{const s=getComputedStyle(el);return s.margin==='0px'&&s.borderTopColor!=='rgba(0, 0, 0, 0)';}));
 checks.push('toolbar-and-inspector-fields-share-desktop-control-height-radius-font-and-zero-extra-margins');
 await hub.getByRole('button',{name:'方案设计',exact:true}).click();await consistent();
 for(const color of await props.locator('input[type=color]').all())await expect(color).toHaveCSS('height','36px');
 await page.screenshot({path:join(output,'board-settings-unified.png'),fullPage:true});
 checks.push('board-appearance-and-color-pickers-use-the-same-control-system');
 await hub.getByRole('button',{name:'添加组件',exact:true}).click();await dialog.getByRole('button',{name:'桌面伙伴',exact:true}).click();await dialog.getByRole('button',{name:'添加 自由伙伴',exact:true}).click();await consistent();
 const range=props.locator('input[type=range]').first();await expect(range).toHaveCSS('height','22px');await expect(range).toHaveCSS('border-top-width','0px');
 await expect(props.locator('.pet-import')).toHaveCSS('border-radius','8px');await expect(props.locator('.pet-import input[type=file]')).toHaveCSS('opacity','0');
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();checks.push('pet-import-is-a-keyboard-accessible-action-and-ranges-use-the-desktop-slider-style');
 for(const theme of ['light','dark'])for(const language of ['zh-CN','zh-TW','en']){
  await navigation.locator('nav button').last().click();await page.locator('#desktop-theme').selectOption(theme);await page.locator('#desktop-language').selectOption(language);await navigation.getByRole('button',{name:'HuB',exact:true}).click();
  for(const width of [1120,760,480]){
   await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await hub.locator('.hub-manager-button').click();await expect(dialog).toBeVisible();assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await expect(dialog.locator('header>button')).toHaveCSS('width','32px');await expect(dialog.locator('input[type=search]')).toHaveCSS('border-radius','8px');
   await dialog.locator('header>button').click();
  }
  await page.setViewportSize({width:1120,height:1000});await page.screenshot({path:join(output,'chrome-'+theme+'-'+language+'.png'),fullPage:true});
  await expect(props.locator('.pet-options')).toBeVisible();
 }
 assert.deepEqual(consoleErrors.filter(message=>!message.startsWith('Failed to load resource:')),[]);
 checks.push('three-language-light-dark-editor-and-management-dialog-fit-three-window-widths-without-render-errors');
 return checks;
}
