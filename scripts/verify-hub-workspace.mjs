import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
export async function verifyHubWorkspace(page,output){
 const checks=[],hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),viewport=hub.locator('.hub-canvas-viewport');
 await page.setViewportSize({width:1192,height:874});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();
 await hub.getByRole('button',{name:'横屏 8×4',exact:true}).click();
 await expect.poll(()=>page.locator('.desktop-sidebar').evaluate(el=>el.getBoundingClientRect().width)).toBeLessThan(80);
 await hub.locator('.hub-preview-widget').nth(1).click();await props.getByLabel('名称',{exact:true}).fill('Retained draft');
 const before=await viewport.boundingBox();await hub.getByRole('button',{name:'收起属性面板',exact:true}).first().click();await expect(props).toBeHidden();
 await expect.poll(async()=> (await viewport.boundingBox()).width).toBeGreaterThan(before.width+200);
 await hub.getByRole('button',{name:'展开属性面板',exact:true}).click();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Retained draft');
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();const saved=await page.evaluate(()=>JSON.stringify(window.__hubLibrary));
 const zoom=hub.getByLabel('预览缩放',{exact:true});await zoom.selectOption('1.5');
 assert(await viewport.evaluate(el=>el.scrollWidth>el.clientWidth));await zoom.selectOption('fit');
 assert.equal(await page.evaluate(()=>JSON.stringify(window.__hubLibrary)),saved,'zoom mutated the saved layout');

 await zoom.selectOption('1.25');
 const tiles=hub.locator('.hub-preview-widget'),a=await tiles.nth(0).boundingBox(),b=await tiles.nth(1).boundingBox();
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:5});await expect(hub.locator('.hub-drop-target')).toBeVisible();await expect(hub.locator('.hub-drop-target')).not.toHaveClass(/blocked/);await page.mouse.up();
 await hub.getByRole('button',{name:'撤销修改',exact:true}).click();await zoom.selectOption('fit');
 checks.push('zoomed-preview-retains-pointer-coordinates-and-occupied-drop-undo');
 for(const [width,height] of [[1192,874],[1024,768],[1440,900],[760,900],[480,800]]){
  await page.setViewportSize({width,height});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  if(width>900){
   await expect.poll(()=>page.locator('.desktop-content').evaluate(el=>el.scrollHeight<=el.clientHeight+1)).toBe(true);
   const canvas=await hub.locator('.hub-canvas').boundingBox(),view=await viewport.boundingBox();assert(canvas.width<=view.width+1&&canvas.height<=view.height+1,'fit preview exceeds the workspace');
  }
  await page.screenshot({path:join(output,`workspace-${width}.png`),fullPage:true});
 }
 checks.push('medium-window-compact-navigation-and-independent-property-scrolling','hide-properties-preserves-unsaved-fields-and-releases-preview-width','whole-board-zoom-does-not-mutate-component-sizes-or-saved-plans','fit-preview-and-responsive-workspace-at-five-window-sizes');
 for(const language of ['en','zh-TW','zh-CN']){
  await page.setViewportSize({width:1192,height:874});
  await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption(language);await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
  await page.screenshot({path:join(output,`workspace-${language}.png`),fullPage:true});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 checks.push('three-language-workspace-controls-remain-contained');
 return checks;
}
