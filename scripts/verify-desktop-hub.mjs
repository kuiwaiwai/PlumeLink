import assert from 'node:assert/strict';
import {expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyDesktopHub(page,output){
 const checks=[];
 await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();
 const hub=page.locator('.hub-workspace'),props=hub.locator('.hub-properties'),dialog=page.getByRole('dialog');
 const button=name=>hub.getByRole('button',{name,exact:true});
 async function tools(name){await hub.locator('.hub-tools summary').click();await button(name).click();}
 await button('新建方案').first().click();
 await expect(hub.locator('.hub-preview-widget')).toHaveCount(8);
 await expect(hub.getByText('已用 32 / 32 格',{exact:true})).toBeVisible();
 await expect(hub.locator('.hub-library')).toHaveCount(0);await expect(button('应用到预览')).toHaveCount(0);
 checks.push('canvas-centered-editor-no-permanent-library-or-apply-step');
 for(const profile of ['tall','tablet','phone']){await hub.getByLabel('预览尺寸',{exact:true}).selectOption(profile);await expect.poll(()=>hub.locator('.hub-canvas').evaluate(el=>parseFloat(el.style.width))).toBe(profile==='tablet'?800:profile==='tall'?412:360);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}checks.push('device-shaped-previews-reflow-components');
 const direct=hub.locator('.hub-preview-widget').first();
 const tile=await direct.boundingBox();
 const grip={x:tile.x+tile.width/2,y:tile.y+tile.height/2};
 await page.mouse.move(grip.x,grip.y);await page.mouse.down();await page.mouse.move(grip.x+10,grip.y);
 await expect(hub.locator('.hub-drop-target')).toBeVisible();
 const distant=await hub.locator('.hub-preview-widget').nth(6).boundingBox();
 await page.mouse.move(distant.x+distant.width/2,distant.y+distant.height/2,{steps:12});
 await page.mouse.up();
 await expect(direct).toHaveCSS('grid-row-start','7');await button('撤销修改').click();
 await expect(direct).toHaveCSS('grid-row-start','1');
 checks.push('direct-drag-across-occupied-rows-from-compact-preview');
 const meter=hub.locator('.hub-preview-widget').nth(3);
 await meter.click();
 const sizeControl=props.getByLabel('组件尺寸',{exact:true});
 await expect(sizeControl).toHaveValue('2x2');
 await expect(sizeControl.locator('option[value="4x4"]')).toHaveJSProperty('disabled',true);
 const handle=await meter.locator('.hub-resize').boundingBox(),meterBox=await meter.boundingBox();
 const hx=handle.x+handle.width/2,hy=handle.y+handle.height/2;
 await page.mouse.move(hx,hy);await page.mouse.down();await page.mouse.move(hx-meterBox.width/2,hy,{steps:10});
 await expect(hub.locator('.hub-drop-target b')).toHaveText('1 × 2');await page.mouse.up();
 await expect(sizeControl).toHaveValue('1x2');
 await button('撤销修改').click();await expect(sizeControl).toHaveValue('2x2');
 checks.push('direct-corner-resize-and-single-step-undo');
 const nameSwitch=props.getByRole('checkbox',{name:'显示组件名称'});
 await nameSwitch.uncheck();await expect(meter.getByText('CPU',{exact:true})).toHaveCount(0);
 await nameSwitch.check();await expect(meter.getByText('CPU',{exact:true})).toBeVisible();
 checks.push('widget-name-toggle-in-main-inspector');
 await button('编辑格位').click();
 const tiles=hub.locator('.hub-preview-widget'),clockTile=tiles.nth(0),neighbor=tiles.nth(1);
 const origin=await clockTile.boundingBox(),destination=await neighbor.boundingBox();
 const center=box=>({x:box.x+box.width/2,y:box.y+box.height/2});
 const from=center(origin),to=center(destination);
 await page.mouse.move(from.x,from.y);await page.mouse.down();
 await page.mouse.move(to.x,to.y,{steps:12});await page.mouse.move(to.x+1,to.y);
 await expect(hub.locator('.hub-drop-target')).toHaveCSS('grid-column-start','3');
 await expect(neighbor).toHaveCSS('grid-column-start','1');
 const outline=await hub.locator('.hub-drop-target').boundingBox();
 await page.mouse.up();
 await expect(hub.locator('.hub-drop-target')).toHaveCount(0);
 await expect(clockTile).toHaveCSS('grid-column-start','3');
 const landed=await clockTile.boundingBox();
 assert(outline&&landed&&['x','y','width','height'].every(k=>Math.abs(outline[k]-landed[k])<=1),'drop outline must match the landed card');

 await expect(neighbor).toHaveCSS('grid-column-start','1');
 await button('撤销修改').click();
 await expect(clockTile).toHaveCSS('grid-column-start','1');
 await expect(neighbor).toHaveCSS('grid-column-start','3');
 await button('预览排布').click();checks.push('pointer-drop-previews-displaced-card-and-undo-restores-both');
 await hub.locator('.hub-preview-widget').first().click();
 await props.getByLabel('名称',{exact:true}).fill('Custom clock');await page.keyboard.press('Control+s');await expect(hub.getByRole('status')).toBeVisible();
 await props.getByLabel('名称',{exact:true}).fill('Pending');await hub.locator('.hub-preview-widget').first().click();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Pending');
 await button('撤销修改').click();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Custom clock');await button('重做修改').click();await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Pending');await button('撤销修改').click();checks.push('direct-draft-selection-undo-redo');
 await expect(props.getByRole('button',{name:'复制组件',exact:true})).toBeDisabled();await props.locator('.hub-position summary').click();await button('复制到新页面').click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(1);await button('撤销修改').click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(8);checks.push('full-board-duplicate-undo');
 const original=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document.pages[0].landscape));
 await hub.locator('.hub-preview-widget').first().click();await props.getByLabel('组件尺寸',{exact:true}).selectOption('1x2');await button('横屏 8×4').click();await button('保存并同步').click();assert.deepEqual(await page.evaluate(()=>window.__hubLibrary.plans[0].document.pages[0].landscape),original);checks.push('independent-orientations-without-apply');
 await button('管理组件').click();await expect(dialog.locator('.hub-managed-widget')).toHaveCount(8);await dialog.locator('.hub-managed-widget>.hub-remove').first().click();await expect(dialog.locator('.hub-managed-widget')).toHaveCount(7);await expect(dialog.getByTitle('添加到当前布局',{exact:true})).toHaveCount(0);await dialog.getByRole('button',{name:'关闭',exact:true}).click();await button('撤销修改').click();await expect(button('保存并同步')).toBeDisabled();const restored=await page.evaluate(()=>window.__hubLibrary.plans[0].document.pages[0].landscape);assert.deepEqual(restored,original);checks.push('orientation-scoped-manager-removal-and-undo-preserve-the-other-layout');
 await button('管理组件').click();assert(await page.locator('#app').evaluate(el=>el.inert));await dialog.locator('.hub-managed-widget>.hub-remove').first().click();await dialog.getByRole('button',{name:'关闭',exact:true}).click();assert(!await page.locator('#app').evaluate(el=>el.inert));await button('添加组件').click();await dialog.locator('.hub-style-list>button').first().click();await button('管理组件').click();await expect(dialog.locator('.hub-managed-widget')).toHaveCount(8);await dialog.getByRole('button',{name:'关闭',exact:true}).click();await tools('导出方案');await expect(dialog.getByRole('alert')).toHaveCount(0);await dialog.getByRole('button',{name:'关闭',exact:true}).click();await button('撤销修改').click();await button('撤销修改').click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(8);checks.push('modal-background-isolation-with-independent-components');
 await hub.locator('.hub-preview-widget').filter({has:page.locator('.structured.clock')}).click();const appearance=props.locator('.hub-appearance');if(!await appearance.evaluate(el=>el.open))await appearance.locator('summary').click();await props.getByLabel('主文字大小',{exact:true}).fill('999');await props.getByLabel('主文字大小',{exact:true}).blur();await expect(props.getByLabel('主文字大小',{exact:true})).toHaveValue('96');await props.getByLabel('主文字大小',{exact:true}).fill('');await props.getByLabel('主文字大小',{exact:true}).blur();await hub.locator('.hub-preview-widget').nth(1).click();checks.push('numeric-fields-clamp-without-trapping-selection');

 await tools('重命名方案');await expect(dialog.getByLabel('方案名称',{exact:true})).toBeFocused();await dialog.getByLabel('方案名称',{exact:true}).fill('Unsaved safe draft');await dialog.getByRole('button',{name:'保存',exact:true}).click();await page.evaluate(()=>window.__failHubSave=true);await button('保存并同步').click();await expect(hub.getByRole('alert')).toBeVisible();await expect(hub.getByLabel('方案',{exact:true}).locator('option:checked')).toHaveText('Unsaved safe draft');await page.evaluate(()=>window.__failHubSave=false);await button('保存并同步').click();checks.push('failed-save-retains-draft');
 await tools('导出方案');const exported=await dialog.getByRole('textbox').inputValue();assert.equal(JSON.parse(exported).version,8);await dialog.getByRole('button',{name:'复制',exact:true}).click();assert.equal(await page.evaluate(()=>window.__clipboard),exported);await dialog.getByRole('button',{name:'关闭',exact:true}).click();
 await tools('导入方案');await dialog.getByRole('textbox').fill(exported);await dialog.getByRole('button',{name:'导入方案',exact:true}).click();await button('保存并同步').click();checks.push('layout-tools-import-export');
 await button('添加组件').click();await expect(dialog.getByLabel('添加到新页面',{exact:true})).toBeChecked();await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'关闭',exact:true})).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'取消',exact:true})).toBeFocused();await page.keyboard.press('Escape');await expect(button('添加组件')).toBeFocused();checks.push('library-focus-trap-and-return');
 await tools('新建空白方案');await expect(hub.locator('.hub-preview-widget')).toHaveCount(0);await hub.locator('.hub-cell').first().click();await dialog.locator('.hub-style-list>button').first().click();await expect(dialog).toHaveCount(0);await expect(hub.locator('.hub-preview-widget')).toHaveCount(1);await expect(props.getByLabel('名称',{exact:true})).toBeFocused();checks.push('empty-cell-one-click-add-and-focus');
 await button('编辑格位').click();await expect(hub.locator('.hub-canvas.flow')).toHaveCount(0);
 const dragTarget=hub.locator('.hub-preview-widget').first(),dragRect=await dragTarget.boundingBox(),transfer=await page.evaluateHandle(()=>new DataTransfer()),point={clientX:dragRect.x+dragRect.width*.9,clientY:dragRect.y+dragRect.height*.9,dataTransfer:transfer};await dragTarget.dispatchEvent('dragstart',point);await hub.locator('.hub-canvas').dispatchEvent('drop',point);await expect(dragTarget).toHaveCSS('grid-column-start','1');await expect(dragTarget).toHaveCSS('grid-row-start','1');await transfer.dispose();checks.push('drag-retains-the-pointer-anchor');


 await props.getByLabel('名称',{exact:true}).fill('Findable source');await button('保存并同步').click();const originalPage=await hub.getByLabel('页面',{exact:true}).inputValue();
 await button('新建页面').click();const targetPage=await hub.getByLabel('页面',{exact:true}).inputValue();await button('管理组件').click();await dialog.getByLabel('搜索组件',{exact:true}).fill('Findable');await expect(dialog.locator('.hub-managed-widget')).toHaveCount(1);await dialog.locator('.hub-managed-open').click();await expect(hub.getByLabel('页面',{exact:true})).toHaveValue(originalPage);await expect(props.getByLabel('名称',{exact:true})).toHaveValue('Findable source');checks.push('search-and-locate-across-pages');
 await props.locator('.hub-position summary').click();await props.getByLabel('目标页面',{exact:true}).selectOption(targetPage);await button('复制到页面').click();await expect(hub.getByLabel('页面',{exact:true})).toHaveValue(targetPage);await expect(hub.locator('.hub-preview-widget')).toHaveCount(1);checks.push('copy-widget-to-a-chosen-page');
 await button('管理组件').click();await dialog.getByLabel('页面',{exact:true}).selectOption(targetPage);await expect(dialog.locator('.hub-managed-widget')).toHaveCount(1);await dialog.locator('.hub-managed-widget>.hub-remove').click();await expect(dialog.locator('.hub-managed-widget')).toHaveCount(0);await dialog.getByRole('button',{name:'关闭',exact:true}).click();await button('撤销修改').click();await expect(hub.locator('.hub-preview-widget')).toHaveCount(1);checks.push('manager-remove-is-undoable');
 await button('添加组件').click();await dialog.getByLabel('搜索样式',{exact:true}).fill('圆环');await expect(dialog.locator('.hub-style-list>button')).toHaveCount(1);await page.screenshot({path:join(output,'filtered-component-library.png')});await dialog.getByRole('button',{name:'取消',exact:true}).click();
 for(const language of ['zh-CN','zh-TW','en']){await page.locator('.desktop-sidebar nav button').last().click();await page.locator('#desktop-language').selectOption(language);await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();for(const width of [1120,760,480]){await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await expect(hub.locator('.hub-cell')).toHaveCount(32);await page.screenshot({path:join(output,`hub-${language}-${width}.png`),fullPage:true});checks.push(`${language}-${width}`);const labels=language==='en'?['Manage widgets','Search widgets']:language==='zh-TW'?['管理元件','搜尋元件']:['管理组件','搜索组件'];await hub.getByRole('button',{name:labels[0],exact:true}).click();await dialog.getByLabel(labels[1],{exact:true}).fill('Findable');await expect(dialog.locator('.hub-managed-widget')).toHaveCount(2);assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+2));await page.screenshot({path:join(output,`hub-manager-${language}-${width}.png`),fullPage:true});await page.keyboard.press('Escape');checks.push(`manager-${language}-${width}`);}}
 await writeFile(join(output,'hub-library.json'),JSON.stringify(await page.evaluate(()=>window.__hubLibrary),null,2));return checks;
}

export async function verifyHubPicker(page,output){
 const navigation=page.locator('.desktop-sidebar'),hub=page.locator('.hub-workspace'),dialog=page.locator('.hub-picker-modal');
 await page.setViewportSize({width:1400,height:1024});
 await navigation.getByRole('button',{name:'HuB',exact:true}).click();
 await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();
 await hub.locator('.hub-save-local').click();
 for(const language of ['zh-CN','zh-TW','en']){
  await navigation.locator('nav button').last().click();await page.locator('#desktop-language').selectOption(language);
  await navigation.getByRole('button',{name:'HuB',exact:true}).click();
  await hub.locator('.hub-component-actions>button').last().click();
  const categories=dialog.locator('.hub-kind-list>button:has(svg)'),styles=dialog.locator('.hub-style-list'),search=dialog.locator('.hub-style-search');
  const count=await categories.count();assert.equal(count,15);
  for(const [width,height] of [[1400,1024],[1120,760],[760,600],[480,800]]){
   await page.setViewportSize({width,height});
   for(let index=0;index<count;index++){
    await categories.nth(index).click();await expect(styles.locator('>button').first()).toBeVisible();
    const geometry=await dialog.evaluate(el=>{
     const rect=selector=>{const r=el.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const list=el.querySelector('.hub-style-list'),box=el.getBoundingClientRect();
     return {box:{left:box.left,right:box.right,top:box.top,bottom:box.bottom},search:rect('.hub-style-search'),first:rect('.hub-style-list>button'),thumb:rect('.hub-style-list>button .hub-style-thumb'),title:rect('.hub-style-list>button .hub-style-title'),plus:rect('.hub-style-list>button .hub-style-plus'),list:rect('.hub-style-list'),footer:rect('.hub-picker-footer'),horizontalOverflow:list.scrollWidth>list.clientWidth+1,scroll:list.scrollTop};
    });
    assert(geometry.first.top-geometry.search.bottom>=12&&geometry.first.top-geometry.search.bottom<=20,language+' '+width+' category '+index+' search spacing');
    assert(!geometry.horizontalOverflow&&geometry.scroll===0,language+' '+width+' category '+index+' list overflow or stale scroll');
    assert(geometry.box.left>=0&&geometry.box.right<=width+1&&geometry.box.top>=0&&geometry.box.bottom<=height+1,language+' '+width+' dialog bounds');
    assert(geometry.list.bottom<=geometry.footer.top-8,language+' '+width+' footer overlap');
    assert(geometry.thumb.height>=100,language+' '+width+' preview thumbnail collapsed');
    assert(geometry.plus.top>=geometry.title.top-1&&geometry.plus.bottom<=geometry.title.bottom+1,language+' '+width+' add icon escaped the title');
    assert(geometry.footer.height<=64,language+' '+width+' footer should remain compact');
    if(index===0){
     const before=await search.boundingBox();
     await styles.evaluate(el=>el.scrollTop=el.scrollHeight);
     const after=await search.boundingBox();assert(Math.abs(before.y-after.y)<1,'search moved with the cards');
     await styles.evaluate(el=>el.scrollTop=0);
     await page.screenshot({path:join(output,`picker-${language}-${width}.png`)});
    }
   }
   await search.fill('no-style-matches');await expect(dialog.locator('.hub-style-empty')).toBeVisible();
   await dialog.locator('.hub-style-empty>button').click();await expect(search).toHaveValue('');await expect(search).toBeFocused();
   await expect(styles.locator('>button').first()).toBeVisible();
  }
  await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
 }
 return ['picker-search-spacing-at-four-sizes-in-three-languages','all-fifteen-widget-categories-have-contained-previews','fixed-search-and-footer-with-independently-scrolling-cards','category-change-resets-card-scroll','no-results-clear-restores-results-and-search-focus'];
}
