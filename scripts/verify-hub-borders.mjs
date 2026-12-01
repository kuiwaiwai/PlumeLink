import {expect} from '@playwright/test';
export async function verifyHubBorders(page){
 const hub=page.locator('.hub-workspace'),dialog=page.getByRole('dialog'),props=hub.locator('.hub-properties');
 await page.setViewportSize({width:1192,height:900});await page.locator('.desktop-sidebar').getByRole('button',{name:'HuB',exact:true}).click();await hub.getByRole('button',{name:'新建方案',exact:true}).first().click();await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const doc=await page.evaluate(()=>structuredClone(window.__hubLibrary.plans[0].document)),p=doc.pages[0],w=p.widgets[0];
 w.options={...w.options,surface:'outline',accentColor:'#cc33aa'};p.widgets=[w];p.portrait=p.portrait.filter(item=>item.id===w.id);p.landscape=p.landscape.filter(item=>item.id===w.id);delete doc.backup;
 await hub.getByLabel('方案操作',{exact:true}).click();await hub.getByRole('button',{name:'导入方案',exact:true}).click();await dialog.getByRole('button',{name:'粘贴配置文本',exact:true}).click();await dialog.getByRole('textbox').fill(JSON.stringify(doc));await dialog.getByRole('button',{name:'导入方案',exact:true}).click();
 const tile=hub.locator('.hub-preview-widget');await expect(tile).toHaveCSS('border-top-color','rgb(204, 51, 170)');await tile.click();
 await props.locator('.hub-appearance>summary').click();
 await props.getByLabel('强调颜色',{exact:true}).evaluate(el=>{el.value='#2266dd';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await expect(tile).toHaveCSS('border-top-color','rgb(34, 102, 221)');
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();await expect(tile).toHaveCSS('border-top-color','rgb(34, 102, 221)');
 const picker=props.getByRole('button',{name:'从屏幕取色 · 强调颜色',exact:true});
 await page.evaluate(()=>window.__screenColor='#44bb88');await picker.click();await expect(tile).toHaveCSS('border-top-color','rgb(68, 187, 136)');
 await page.evaluate(()=>window.__screenColor=null);await picker.click();await expect(tile).toHaveCSS('border-top-color','rgb(68, 187, 136)');
 await page.evaluate(()=>window.__colorMode='error');await picker.click();await expect(props.getByRole('alert')).toHaveText('屏幕取色失败，请重试。');await expect(picker).toBeEnabled();
 await page.evaluate(()=>window.__colorMode='wait');await picker.click();await expect(picker).toBeDisabled();
 await page.evaluate(()=>window.__finishColor('#ee7755'));await expect(picker).toBeEnabled();await expect(tile).toHaveCSS('border-top-color','rgb(238, 119, 85)');
 await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 await hub.getByRole('button',{name:'方案设计',exact:true}).click();
 await page.evaluate(()=>{window.__colorMode='';window.__screenColor='#8899aa';});await props.getByRole('button',{name:'从屏幕取色 · 画布颜色',exact:true}).click();await expect(hub.locator('.hub-canvas')).toHaveCSS('background-color','rgb(136, 153, 170)');
 await props.getByLabel('文字颜色',{exact:true}).evaluate(el=>{el.value='#123456';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await props.getByLabel('辅助文字颜色',{exact:true}).evaluate(el=>{el.value='#789abc';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await expect(tile.locator('.widget-content')).toHaveCSS('color','rgb(18, 52, 86)');await expect(tile.locator('.widget-content')).toHaveCSS('--custom-muted','#789abc');
 await props.getByRole('button',{name:'统一当前方向配色',exact:true}).click();await hub.getByRole('button',{name:'保存并同步',exact:true}).click();
 const appearance=await page.evaluate(()=>window.__hubLibrary.plans.at(-1).document.appearances.portrait);expect(appearance).toMatchObject({textColor:'#123456',mutedColor:'#789abc'});
 await props.getByLabel('文字颜色',{exact:true}).locator('xpath=ancestor::label[1]').getByRole('button',{name:'重置',exact:true}).click();
 await expect(props.getByLabel('文字颜色',{exact:true})).not.toHaveValue('#123456');await expect(props.getByLabel('辅助文字颜色',{exact:true})).toHaveValue('#789abc');
 await tile.click();const appearanceDetails=props.locator('.hub-appearance');if(!await appearanceDetails.evaluate(el=>el.open))await appearanceDetails.locator('summary').click();
 const geometry=()=>tile.evaluate(el=>{const stage=el.querySelector('.hub-widget-design'),r=el.getBoundingClientRect(),s=stage.getBoundingClientRect();return {width:r.width,height:r.height,stageX:s.left-r.left,stageY:s.top-r.top,stageWidth:s.width,stageHeight:s.height,scale:stage.style.transform};});
 const border=props.getByLabel('显示边框',{exact:true}),surface=props.getByLabel('卡片背景',{exact:true});
 for(const value of ['filled','outline','bare']){
  await surface.selectOption(value);await border.check();const before=await geometry();expect(before.stageX).toBeCloseTo(0,3);expect(before.stageY).toBeCloseTo(0,3);expect(before.stageWidth).toBeCloseTo(before.width,2);expect(before.stageHeight).toBeCloseTo(before.height,2);await expect.poll(()=>tile.evaluate(el=>getComputedStyle(el,'::after').borderTopWidth)).toBe('1px');await expect(tile).not.toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
  await border.uncheck();expect(await geometry()).toEqual(before);await expect.poll(()=>tile.evaluate(el=>getComputedStyle(el,'::after').borderTopWidth)).toBe('0px');await expect(surface).toHaveValue(value);
 }
 await border.check();await hub.getByRole('button',{name:'保存并同步',exact:true}).click();await expect(border).toBeChecked();await expect.poll(()=>tile.evaluate(el=>getComputedStyle(el,'::after').borderTopWidth)).toBe('1px');
 expect(await page.evaluate(()=>window.__hubLibrary.plans.at(-1).document.pages[0].widgets.some(w=>w.options?.showBorder===true))).toBe(true);
 await props.getByRole('button',{name:'重置边框设置',exact:true}).click();await expect(border).not.toBeChecked();await expect.poll(()=>tile.evaluate(el=>getComputedStyle(el,'::after').borderTopWidth)).toBe('0px');
 return ['outline-border-follows-component-accent-on-import-live-edit-and-save','native-screen-color-result-cancel-error-retry-and-in-flight-disable','screen-sampling-updates-component-and-board-color-controls','board-primary-and-secondary-text-colors-preview-unify-save-and-reset-independently','per-widget-border-toggle-for-filled-outline-and-transparent-surfaces','border-toggle-saves-and-reset-restores-original-surface-policy','border-is-drawn-inside-the-card-without-shifting-resizing-or-clipping-content'];
}
